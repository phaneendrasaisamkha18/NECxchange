/**
 * @file Dual inspection checklist, 4-digit OTP dispatch, and 3-strike OTP verification handlers.
 * @description Split cleanly from queueService to maintain shallow nesting and <30-line functions.
 * @module @necxchange/backend/services/handoverService
 */

import {
  emptyInspection,
  evaluateOtpAttempt,
  OTP_EXPIRY_MS,
  validateOtpPreconditions,
} from '@necxchange/shared';
import { OTP_STRIKE_COUNT } from '../config/constants.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { safeCompareSecrets } from '../utils/timingSafe.js';
import {
  appendAuditEvent,
  appendNotification,
  applyHandoverSuccess,
  applyThreeStrikeOtpBlock,
  clearHandoverOtpRecord,
  saveHandoverOtpRecord,
} from './queueMutations.js';
import { sanitizeListingForViewer } from './serializers.js';

function assertLockedBuyerOnly(listing, actor) {
  if (!listing) {
    throw new NotFoundError('Listing not found.');
  }
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    throw new ConflictError('Inspection checklist applies once an item is Fixed/Locked.');
  }
  if (listing.lockedBuyerId !== actor.id) {
    throw new ForbiddenError('Only the locked #1 buyer can confirm the handover inspection.');
  }
}

/**
 * Record 3-point physical inspection confirmation exclusively for the locked buyer.
 * Ignores legacy seller-side payload flags and preserves stored inspection fields.
 *
 * @param {{ state: object, indexes: object, actor: object, listingId: string, nowIso: string }} ctx - Transaction context.
 * @returns {object} Updated listing and readiness status.
 * @throws {NotFoundError|ConflictError|ForbiddenError} When item is missing, unlocked, or caller is not locked buyer.
 */
export function handleInspectionMutation(ctx) {
  const { state, indexes, actor, listingId, nowIso } = ctx;
  const listing = indexes.listingsById.get(listingId);
  assertLockedBuyerOnly(listing, actor);
  const existing = listing.inspection || emptyInspection();
  const buyerSide = { matchesPhoto: true, working: true, noDamage: true, confirmedAt: nowIso };
  const inspection = { ...existing, buyer: buyerSide };
  Object.assign(listing, { inspection });
  appendAuditEvent(state, {
    eventType: 'INSPECTION_CONFIRMED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: listing.sellerRegId,
    note: 'Locked buyer confirmed matches listing, parts complete, and physical condition acceptable.',
    createdAt: nowIso,
  });
  return {
    listing: sanitizeListingForViewer(listing, actor.id),
    bothConfirmed: true,
    buyerConfirmed: true,
  };
}

function assertSellerCanSendOtp(listing, actor) {
  if (!listing) {
    throw new NotFoundError('Listing not found.');
  }
  if (listing.sellerId !== actor.id) {
    throw new ForbiddenError('Only the seller can initiate handover OTP.');
  }
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    throw new ConflictError('Lock the item to buyer #1 before sending an OTP.');
  }
}

function recordSentOtpEvents(state, { listing, actor, buyer, otp, nowIso }) {
  appendNotification(state, {
    userId: listing.lockedBuyerId,
    type: 'otp',
    title: 'Handover OTP Sent',
    message: `${listing.sellerName} sent handover OTP ${otp} for ${listing.itemName}. Valid for 10 minutes.`,
    listingId: listing.id,
    otpCode: otp,
    createdAt: nowIso,
  });
  appendAuditEvent(state, {
    eventType: 'OTP_SENT',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer?.regId || '',
    note: 'Seller generated 4-digit handover OTP (valid 10 minutes).',
    createdAt: nowIso,
  });
}

/**
 * Generate and dispatch a fresh 10-minute 4-digit OTP to the locked buyer.
 *
 * @param {{ state: object, indexes: object, actor: object, listingId: string, otp: string, clock: object }} ctx - Transaction context.
 * @returns {object} OTP expiration details and updated listing.
 */
export function handleSendOtpMutation(ctx) {
  const { state, indexes, actor, listingId, otp, clock } = ctx;
  const listing = indexes.listingsById.get(listingId);
  assertSellerCanSendOtp(listing, actor);
  const expiredOrFresh =
    !listing.otpExpiresAt || new Date(listing.otpExpiresAt).getTime() <= clock.nowMs();
  const nowIso = clock.nowIso();
  const expiresAt = new Date(clock.nowMs() + OTP_EXPIRY_MS).toISOString();
  Object.assign(listing, {
    otpCode: otp,
    otpExpiresAt: expiresAt,
    otpAttempts: expiredOrFresh ? 0 : listing.otpAttempts,
  });
  saveHandoverOtpRecord(state, {
    listingId: listing.id,
    buyerId: listing.lockedBuyerId,
    expiresAt,
  });
  recordSentOtpEvents(state, {
    listing,
    actor,
    buyer: indexes.usersById.get(listing.lockedBuyerId),
    otp,
    nowIso,
  });
  return { sent: true, expiresAt, listing: sanitizeListingForViewer(listing, actor.id) };
}

function buildWrongOtpRetryOutcome(state, listing, outcome, ctx) {
  Object.assign(listing, { otpAttempts: outcome.nextAttempts });
  appendAuditEvent(state, {
    eventType: 'OTP_WRONG_ATTEMPT',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: ctx.actor.regId,
    targetRegId: ctx.buyer?.regId || '',
    note: `Wrong OTP attempt ${outcome.nextAttempts}/${OTP_STRIKE_COUNT}.`,
    createdAt: ctx.nowIso,
  });
  const suffix = outcome.remaining === 1 ? '' : 's';
  return {
    outcome: 'retry_error',
    message: `Incorrect OTP. ${outcome.remaining} attempt${suffix} remaining before buyer lock and queue advance.`,
    details: { attemptsRemaining: outcome.remaining, otpAttempts: outcome.nextAttempts },
  };
}

function finishBlockedVerify(ctx, { listing, lockedReq, buyer, outcome, nowIso }) {
  const { state, actor, sweeper } = ctx;
  const promoted = applyThreeStrikeOtpBlock({
    state,
    listing,
    lockedReq,
    actor,
    buyer,
    blockedUntil: outcome.blockedUntil,
    nowIso,
  });
  if (promoted) {
    sweeper.scheduleLock(listing);
  }
  return {
    outcome: 'blocked_and_reassigned',
    blockedUntil: outcome.blockedUntil,
    listing: sanitizeListingForViewer(listing, actor.id),
  };
}

function finalizeSuccessVerify({ state, listing, lockedReq, actor, buyer, finalStatus, nowIso }) {
  applyHandoverSuccess({ state, listing, lockedReq, actor, buyer, finalStatus, nowIso });
  clearHandoverOtpRecord(state, listing.id);
  return { outcome: 'completed', listing: sanitizeListingForViewer(listing, actor.id) };
}

/**
 * Verify a buyer's OTP code, completing handover or applying 3-strike penalty + inspection reset.
 *
 * @param {{ state: object, indexes: object, actor: object, listingId: string, otp: string, clock: object, sweeper: object }} ctx - Transaction context.
 * @returns {object} Handover outcome (`completed` or `blocked_and_reassigned`).
 */
export function handleVerifyOtpMutation(ctx) {
  const { state, indexes, actor, listingId, otp, clock } = ctx;
  const nowIso = clock.nowIso();
  const listing = indexes.listingsById.get(listingId);
  const precheck = validateOtpPreconditions({ actor, listing, otp, nowMs: clock.nowMs() });
  if (!precheck.ok) {
    if (precheck.code === 'INSPECTION_PENDING') {
      throw new ConflictError(precheck.error, 'INSPECTION_PENDING');
    }
    throw new ValidationError(precheck.error);
  }
  const buyer = indexes.usersById.get(listing.lockedBuyerId) || null;
  const lockedReq = indexes.requestsById.get(listing.lockedRequestId) || null;
  const isOtpMatch = safeCompareSecrets(precheck.cleanOtp, listing.otpCode);
  const cleanOtp = isOtpMatch ? listing.otpCode : precheck.cleanOtp;
  const outcome = evaluateOtpAttempt({ listing, cleanOtp, nowIso });

  if (outcome.outcome === 'completed') {
    return finalizeSuccessVerify({ state, listing, lockedReq, actor, buyer, ...outcome, nowIso });
  }
  if (outcome.outcome === 'retry') {
    return buildWrongOtpRetryOutcome(state, listing, outcome, { actor, buyer, nowIso });
  }
  return finishBlockedVerify(ctx, { listing, lockedReq, buyer, outcome, nowIso });
}
