/**
 * @file Local offline-mode 4-digit handover OTP generation and 3-strike verification handlers.
 * @description Split from `queueHandoverLocal.js` cleanly under strict line caps.
 * @module @necxchange/frontend/services/local/queueOtpLocal
 */

import {
  evaluateOtpAttempt,
  OTP_EXPIRY_MS,
  REQUEST_BLOCK_DAYS,
  validateOtpPreconditions,
} from '@necxchange/shared';
import { nowIso as getClockIso, nowMs as getClockMs } from '../../lib/clock';
import { addDaysIso, formatDate } from '../../lib/format';
import { generateFourDigitOtp, generateId } from '../cryptoService';
import { readDb, writeDb } from '../storage';
import {
  advanceQueueOrReopen,
  reconcileExpiredLocks,
  recordAuditEvent,
  sanitizeListingForViewer,
} from './queueHelpers';

function recordSentOtpLocally({ db, listing, otp, expiresAt, nowIso }) {
  const resetAttempts = !listing.otpExpiresAt || Date.parse(listing.otpExpiresAt) <= getClockMs();
  Object.assign(listing, {
    otpCode: otp,
    otpExpiresAt: expiresAt,
    otpAttempts: resetAttempts ? 0 : listing.otpAttempts,
  });
  db.notifications.unshift({
    id: generateId('notif'),
    userId: listing.lockedBuyerId,
    type: 'otp',
    title: 'Handover OTP Sent',
    message: `${listing.sellerName} sent OTP ${otp} for ${listing.itemName}. Valid 10 minutes.`,
    listingId: listing.id,
    otpCode: otp,
    read: false,
    createdAt: nowIso,
  });
  recordAuditEvent(db, {
    eventType: 'OTP_SENT',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: listing.sellerRegId,
    targetRegId: listing.lockedBuyerId,
    note: 'Seller generated 4-digit handover OTP.',
    createdAt: nowIso,
  });
}

/**
 * Generate a 10-minute 4-digit OTP and send it to the locked buyer.
 *
 * @param {string} actorId - Seller ID.
 * @param {object} params - Target listing (`listingId`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} OTP dispatch outcome.
 */
export async function sendOtp(actorId, params) {
  const db = readDb();
  reconcileExpiredLocks(db);
  const listing = db.listings.find((item) => item.id === params.listingId);
  if (!listing || listing.sellerId !== actorId || listing.status !== 'Fixed/Locked') {
    return { ok: false, data: null, error: 'Lock item to buyer #1 before sending handover OTP.' };
  }
  const otp = generateFourDigitOtp();
  const expiresAt = new Date(getClockMs() + OTP_EXPIRY_MS).toISOString();
  recordSentOtpLocally({ db, listing, otp, expiresAt, nowIso: getClockIso() });
  writeDb(db);
  return {
    ok: true,
    data: { sent: true, expiresAt, listing: sanitizeListingForViewer(listing, actorId) },
    error: null,
  };
}

function cancelOtherPendingRequests(db, listingId, nowIso) {
  for (const req of db.requests) {
    if (req.listingId === listingId && req.status === 'pending') {
      Object.assign(req, { status: 'cancelled', updatedAt: nowIso });
    }
  }
}

function pushHandoverNotification(db, { listing, buyer, finalStatus, nowIso }) {
  if (!buyer) {
    return;
  }
  db.notifications.unshift({
    id: generateId('notif'),
    userId: buyer.id,
    type: 'handover',
    title: `Handover Complete (${finalStatus})`,
    message: `You received ${listing.itemName} from ${listing.sellerName}.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });
}

function finalizeLocalHandover(db, { listing, lockedReq, actor, buyer, finalStatus, nowIso }) {
  Object.assign(listing, {
    status: finalStatus,
    completedAt: nowIso,
    lockExpiresAt: null,
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
  });
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'completed', updatedAt: nowIso });
  }
  cancelOtherPendingRequests(db, listing.id, nowIso);
  pushHandoverNotification(db, { listing, buyer, finalStatus, nowIso });
  recordAuditEvent(db, {
    eventType: 'HANDOVER_COMPLETED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer ? buyer.regId : '',
    note: `Handover verified via inspection + OTP (${finalStatus}).`,
    createdAt: nowIso,
  });
}

function recordBuyerBlockFlag(db, { listing, buyer, blockedUntil, nowIso }) {
  Object.assign(buyer, { requestBlockedUntil: blockedUntil });
  db.wrongOtpFlags.unshift({
    id: generateId('flag'),
    listingId: listing.id,
    listingTitle: listing.itemName,
    buyerId: buyer.id,
    buyerRegId: buyer.regId,
    buyerName: buyer.fullName,
    sellerId: listing.sellerId,
    flaggedAt: nowIso,
    blockedUntil,
  });
  db.notifications.unshift({
    id: generateId('notif'),
    userId: buyer.id,
    type: 'system',
    title: '7-Day Request Block Applied',
    message: `3 incorrect OTP attempts on ${listing.itemName}. Requests blocked until ${formatDate(blockedUntil)}.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });
}

function applyLocalThreeStrikes(db, { listing, lockedReq, actor, buyer, nowIso }) {
  const blockedUntil = addDaysIso(nowIso, REQUEST_BLOCK_DAYS);
  if (buyer) {
    recordBuyerBlockFlag(db, { listing, buyer, blockedUntil, nowIso });
  }
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'rejected', updatedAt: nowIso });
  }
  const promoted = advanceQueueOrReopen(db, listing);
  recordAuditEvent(db, {
    eventType: 'OTP_3_STRIKE_BLOCK',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer ? buyer.regId : '',
    note: promoted
      ? `3 wrong OTPs; lock advanced to #2 (${promoted.buyerRegId}).`
      : '3 wrong OTPs; listing reopened.',
    createdAt: nowIso,
  });
  return blockedUntil;
}

function processOtpRetry(db, { listing, actor, buyer, outcome, nowIso }) {
  Object.assign(listing, { otpAttempts: outcome.nextAttempts });
  recordAuditEvent(db, {
    eventType: 'OTP_WRONG_ATTEMPT',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer ? buyer.regId : '',
    note: `Wrong OTP attempt ${outcome.nextAttempts}.`,
    createdAt: nowIso,
  });
  writeDb(db);
  const suffix = outcome.remaining === 1 ? '' : 's';
  return {
    ok: false,
    data: { attemptsRemaining: outcome.remaining, otpAttempts: outcome.nextAttempts },
    error: `Incorrect OTP. ${outcome.remaining} attempt${suffix} remaining before buyer lock and queue advance.`,
  };
}

function completeOtpOutcome(db, { listing, lockedReq, actor, buyer, outcome, nowIso }) {
  finalizeLocalHandover(db, {
    listing,
    lockedReq,
    actor,
    buyer,
    finalStatus: outcome.finalStatus,
    nowIso,
  });
  writeDb(db);
  return {
    ok: true,
    data: { outcome: 'completed', listing: sanitizeListingForViewer(listing, actor.id) },
    error: null,
  };
}

function finalizeStrikeOutBlock(db, { listing, lockedReq, actor, buyer, nowIso }) {
  const blockedUntil = applyLocalThreeStrikes(db, { listing, lockedReq, actor, buyer, nowIso });
  writeDb(db);
  return {
    ok: true,
    data: {
      outcome: 'blocked_and_reassigned',
      blockedUntil,
      listing: sanitizeListingForViewer(listing, actor.id),
    },
    error: null,
  };
}

function executeOtpOutcome(db, { listing, actor, check }) {
  const buyer = db.users.find((usr) => usr.id === listing.lockedBuyerId) || null;
  const lockedReq = db.requests.find((req) => req.id === listing.lockedRequestId) || null;
  const currentIso = getClockIso();
  const outcome = evaluateOtpAttempt({ listing, cleanOtp: check.cleanOtp, nowIso: currentIso });
  if (outcome.outcome === 'completed') {
    return completeOtpOutcome(db, {
      listing,
      lockedReq,
      actor,
      buyer,
      outcome,
      nowIso: currentIso,
    });
  }
  if (outcome.outcome === 'retry') {
    return processOtpRetry(db, { listing, actor, buyer, outcome, nowIso: currentIso });
  }
  return finalizeStrikeOutBlock(db, { listing, lockedReq, actor, buyer, nowIso: currentIso });
}

/**
 * Verify 4-digit OTP after dual inspection, finalizing sale/donation or applying 3-strike rules.
 *
 * @param {string} actorId - Seller ID.
 * @param {object} params - Handover inputs (`listingId`, `otp`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Verification outcome.
 */
export async function verifyOtp(actorId, params) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);
  const actor = db.users.find((usr) => usr.id === actorId);
  const listing = db.listings.find((item) => item.id === params.listingId);
  const check = actor
    ? validateOtpPreconditions({ actor, listing, otp: params.otp })
    : { ok: false, error: 'Sign in required.' };
  if (!check.ok) {
    if (locksChanged) {
      writeDb(db);
    }
    return { ok: false, data: null, error: check.error };
  }
  return executeOtpOutcome(db, { listing, actor, check });
}
