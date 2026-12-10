/**
 * @file Queue join and seller #1 lock transition helpers for serialized queueService mutations.
 * @description Isolates join validation and initial lock recording cleanly under ESLint line limits.
 * @module @necxchange/backend/services/queueJoinAndLock
 */

import {
  emptyInspection,
  LOCK_TIMEOUT_MS,
  sortAndRenumberQueue,
  validateRequestEligibility,
} from '@necxchange/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { generateEntityId } from '../utils/timingSafe.js';
import { appendAuditEvent, appendNotification } from './queueMutations.js';
import { sanitizeListingForViewer } from './serializers.js';

function assertRequestEligibility(ctx) {
  const check = validateRequestEligibility(ctx);
  if (!check.ok) {
    const restricted =
      check.error.includes('Gender portal') ||
      check.error.includes('Suspended') ||
      check.error.includes('blocked');
    throw restricted ? new ForbiddenError(check.error) : new ValidationError(check.error);
  }
  return check;
}

function buildQueueRequestRecord({ freshActor, listing, check, nowIso }) {
  return {
    id: generateEntityId('req'),
    listingId: listing.id,
    buyerId: freshActor.id,
    buyerRegId: freshActor.regId,
    buyerHallTicket: freshActor.hallTicketNo || '',
    buyerName: freshActor.fullName,
    buyerGender: freshActor.gender,
    buyerYear: freshActor.year,
    buyerBranch: freshActor.branch,
    verificationIdUsed: check.cleanVerId,
    position: check.activeQueueCount + 1,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function recordJoinNotices({ state, listing, freshActor, newReq, nowIso }) {
  appendNotification(state, {
    userId: listing.sellerId,
    type: 'queue',
    title: `New Queue Request (#${newReq.position})`,
    message: `${freshActor.fullName} (${freshActor.year} Yr ${freshActor.branch}) requested ${listing.itemName}.`,
    listingId: listing.id,
    createdAt: nowIso,
  });
  appendAuditEvent(state, {
    eventType: 'QUEUE_JOINED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: freshActor.regId,
    targetRegId: listing.sellerRegId,
    note: `${freshActor.fullName} joined queue rank #${newReq.position}.`,
    createdAt: nowIso,
  });
}

/**
 * Append an eligible buyer request to the listing's FIFO queue and emit notifications/audit logs.
 *
 * @param {object} ctx - Repository mutation context and caller inputs.
 * @returns {{ request: object, listing: object }} Created request and viewer-sanitized listing.
 * @throws {ForbiddenError|ValidationError} When buyer eligibility rules reject the request.
 */
export function handleJoinQueueMutation(ctx) {
  const { state, indexes, actor, listingId, verificationId, clock } = ctx;
  const nowIso = clock.nowIso();
  const freshActor = indexes.usersById.get(actor.id);
  const listing = indexes.listingsById.get(listingId);
  const check = assertRequestEligibility({
    actor: freshActor,
    listing,
    requests: state.requests,
    verificationId,
    nowMs: clock.nowMs(),
  });
  const newReq = buildQueueRequestRecord({ freshActor, listing, check, nowIso });
  state.requests.push(newReq);
  sortAndRenumberQueue(state.requests, listing.id);
  recordJoinNotices({ state, listing, freshActor, newReq, nowIso });
  return { request: newReq, listing: sanitizeListingForViewer(listing, freshActor.id) };
}

function assertListingIsLockable(listing, actor) {
  if (!listing) {
    throw new NotFoundError('Listing not found.');
  }
  if (listing.sellerId !== actor.id) {
    throw new ForbiddenError('Only the listing seller can accept requests.');
  }
  if (listing.status !== 'Available') {
    throw new ConflictError(`Listing is already ${listing.status}.`);
  }
}

/**
 * Validate FIFO preconditions before a seller locks buyer `#1`.
 *
 * @param {object} state - Current DB snapshot state.
 * @param {object} indexes - Indexed entity lookup maps.
 * @param {object} actor - Authenticated seller account.
 * @param {{ listingId: string, requestId: string }} params - Target IDs.
 * @returns {{ listing: object, targetReq: object }} Verified entities ready to lock.
 * @throws {NotFoundError|ForbiddenError|ValidationError|ConflictError} When ownership or FIFO order fails.
 */
export function assertAcceptPreconditions(state, indexes, actor, params) {
  const listing = indexes.listingsById.get(params.listingId);
  assertListingIsLockable(listing, actor);
  const targetReq = indexes.requestsById.get(params.requestId);
  if (!targetReq || targetReq.listingId !== listing.id || targetReq.status !== 'pending') {
    throw new ValidationError('Queue request is no longer pending.');
  }
  const ordered = sortAndRenumberQueue(state.requests, listing.id);
  if (!ordered[0] || ordered[0].id !== targetReq.id) {
    throw new ConflictError('Strict FIFO rule: you must accept buyer #1 first.');
  }
  return { listing, targetReq };
}

function recordLockNotices({ state, listing, targetReq, actor, nowIso }) {
  appendNotification(state, {
    userId: targetReq.buyerId,
    type: 'queue',
    title: 'Item Fixed to You (#1)',
    message: `${listing.sellerName} accepted your request for ${listing.itemName}. Confirm inspection before sharing OTP.`,
    listingId: listing.id,
    createdAt: nowIso,
  });
  appendAuditEvent(state, {
    eventType: 'QUEUE_LOCKED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: targetReq.buyerRegId,
    note: `Seller accepted #1 (${targetReq.buyerName}) and locked item (48h handover window started).`,
    createdAt: nowIso,
  });
}

/**
 * Transition a listing and `#1` buyer request cleanly into `Fixed/Locked` handover state.
 *
 * @param {object} ctx - Transaction context containing state, listing, targetReq, actor, nowIso.
 * @returns {void}
 */
export function recordLockedHandoverState(ctx) {
  const { state, listing, targetReq, actor, nowIso } = ctx;
  const lockExpiresAt = new Date(new Date(nowIso).getTime() + LOCK_TIMEOUT_MS).toISOString();
  Object.assign(targetReq, { status: 'locked', updatedAt: nowIso });
  Object.assign(listing, {
    status: 'Fixed/Locked',
    lockedRequestId: targetReq.id,
    lockedBuyerId: targetReq.buyerId,
    lockedAt: nowIso,
    lockExpiresAt,
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    inspection: emptyInspection(),
  });
  sortAndRenumberQueue(state.requests, listing.id);
  recordLockNotices({ state, listing, targetReq, actor, nowIso });
}
