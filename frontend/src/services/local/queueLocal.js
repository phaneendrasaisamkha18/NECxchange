/**
 * @file Local offline-mode FIFO queue, lock-on-#1, and no-show release handlers.
 * @description Delegates inspection and OTP handover cleanly to `queueHandoverLocal.js`.
 * @module @necxchange/frontend/services/local/queueLocal
 */

import { LOCK_TIMEOUT_MS, validateRequestEligibility } from '@necxchange/shared';
import { nowIso as getClockIso } from '../../lib/clock';
import { generateId } from '../cryptoService';
import { readDb, writeDb } from '../storage';
import { reconcileSuspension } from './authLocal';
import { sendOtp, submitInspection, verifyOtp } from './queueHandoverLocal';
import {
  advanceQueueOrReopen,
  emptyInspection,
  reconcileExpiredLocks,
  recordAuditEvent,
  renumberQueue,
  sanitizeListingForViewer,
} from './queueHelpers';

export { sendOtp, submitInspection, verifyOtp };

/**
 * Run 48-hour lock expiration sweep on local fallback database.
 *
 * @param {object} [opts] - Clock override (`nowMs`).
 * @returns {Promise<object>} Sweep result envelope.
 */
export async function runLockTimeoutSweep(opts = {}) {
  const db = readDb();
  const changed = reconcileExpiredLocks(db, opts.nowMs);
  if (changed) {
    writeDb(db);
  }
  return { ok: true, data: { released: changed }, error: null };
}

function buildQueueReqEntity(actor, listing, check, nowIso) {
  return {
    id: generateId('req'),
    listingId: listing.id,
    buyerId: actor.id,
    buyerRegId: actor.regId,
    buyerHallTicket: actor.hallTicketNo || '',
    buyerName: actor.fullName,
    buyerGender: actor.gender,
    buyerYear: actor.year,
    buyerBranch: actor.branch,
    verificationIdUsed: check.cleanVerId,
    position: check.activeQueueCount + 1,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function recordJoinedQueue({ db, actor, listing, newReq, nowIso }) {
  db.requests.push(newReq);
  renumberQueue(db, listing.id);
  db.notifications.unshift({
    id: generateId('notif'),
    userId: listing.sellerId,
    type: 'queue',
    title: `New Queue Request (#${newReq.position})`,
    message: `${actor.fullName} (${actor.year} Yr ${actor.branch}) requested ${listing.itemName}.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });
  recordAuditEvent(db, {
    eventType: 'QUEUE_JOINED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: listing.sellerRegId,
    note: `${actor.fullName} joined queue rank #${newReq.position}.`,
    createdAt: nowIso,
  });
  writeDb(db);
  return {
    ok: true,
    data: { request: newReq, listing: sanitizeListingForViewer(listing, actor.id) },
    error: null,
  };
}

function failIfLocksChanged(db, locksChanged, error) {
  if (locksChanged) {
    writeDb(db);
  }
  return { ok: false, data: null, error };
}

/**
 * Add a verified buyer to a listing's FIFO queue (max 2 active requests enforced).
 *
 * @param {string} actorId - Requesting student ID.
 * @param {object} params - Request inputs (`listingId`, `verificationId`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Created queue entry.
 */
export async function requestItem(actorId, params) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);
  const actor = db.users.find((usr) => usr.id === actorId);
  if (!actor || reconcileSuspension(db, actor)) {
    return failIfLocksChanged(
      db,
      locksChanged,
      actor ? 'Suspended accounts cannot request items.' : 'Please sign in to request an item.'
    );
  }
  const listing = db.listings.find((item) => item.id === params.listingId);
  const check = validateRequestEligibility({
    actor,
    listing,
    requests: db.requests,
    verificationId: params.verificationId,
  });
  if (!check.ok) {
    return failIfLocksChanged(db, locksChanged, check.error);
  }
  const currentIso = getClockIso();
  return recordJoinedQueue({
    db,
    actor,
    listing,
    newReq: buildQueueReqEntity(actor, listing, check, currentIso),
    nowIso: currentIso,
  });
}

function applyCancelUpdate(db, listing, targetReq, nowIso) {
  const wasLocked = listing.lockedRequestId === targetReq.id;
  Object.assign(targetReq, { status: 'cancelled', updatedAt: nowIso });
  const promoted = wasLocked ? advanceQueueOrReopen(db, listing) : null;
  if (!wasLocked) {
    renumberQueue(db, listing.id);
  }
  recordAuditEvent(db, {
    eventType: 'REQUEST_CANCELLED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: targetReq.buyerRegId,
    targetRegId: promoted ? promoted.buyerRegId : listing.sellerRegId,
    note: wasLocked ? 'Locked #1 cancelled; queue advanced.' : 'Buyer cancelled queue request.',
    createdAt: nowIso,
  });
  writeDb(db);
}

/**
 * Cancel an active or locked buyer request, advancing `#2` automatically if locked.
 *
 * @param {string} actorId - Buyer ID.
 * @param {object} params - Target queue IDs (`listingId`, `requestId`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Cancel result.
 */
export async function cancelRequest(actorId, params) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);
  const targetReq = db.requests.find(
    (req) =>
      req.id === params.requestId && req.listingId === params.listingId && req.buyerId === actorId
  );
  const listing = db.listings.find((item) => item.id === params.listingId);
  if (!targetReq || !listing) {
    return failIfLocksChanged(db, locksChanged, 'Queue request not found.');
  }
  applyCancelUpdate(db, listing, targetReq, getClockIso());
  return { ok: true, data: { listing: sanitizeListingForViewer(listing, actorId) }, error: null };
}

function recordLockNotificationAndAudit(db, { listing, targetReq, nowIso }) {
  db.notifications.unshift({
    id: generateId('notif'),
    userId: targetReq.buyerId,
    type: 'queue',
    title: 'Item Fixed to You (#1)',
    message: `${listing.sellerName} locked ${listing.itemName} to you. Confirm 3-point inspection before sharing OTP.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });
  recordAuditEvent(db, {
    eventType: 'QUEUE_LOCKED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: listing.sellerRegId,
    targetRegId: targetReq.buyerRegId,
    note: `Seller accepted #1 (${targetReq.buyerName}) and locked item.`,
    createdAt: nowIso,
  });
}

function lockRequestAndNotify(db, listing, targetReq, nowIso) {
  const lockExpiresAt = new Date(Date.parse(nowIso) + LOCK_TIMEOUT_MS).toISOString();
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
  renumberQueue(db, listing.id);
  recordLockNotificationAndAudit(db, { listing, targetReq, nowIso });
}

/**
 * Accept FIFO buyer `#1` and lock the item for meet-up handover.
 *
 * @param {string} actorId - Seller user ID.
 * @param {object} params - Target IDs (`listingId`, `requestId`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Updated listing lock.
 */
export async function acceptRequest(actorId, params) {
  const db = readDb();
  reconcileExpiredLocks(db);
  const listing = db.listings.find((item) => item.id === params.listingId);
  const targetReq = db.requests.find(
    (req) =>
      req.id === params.requestId && req.listingId === params.listingId && req.status === 'pending'
  );
  if (!listing || listing.sellerId !== actorId || listing.status !== 'Available' || !targetReq) {
    return {
      ok: false,
      data: null,
      error: 'Listing is not available for accepting this queue request.',
    };
  }
  const ordered = renumberQueue(db, listing.id);
  if (!ordered[0] || ordered[0].id !== targetReq.id) {
    return { ok: false, data: null, error: 'Strict FIFO rule: accept buyer #1 first.' };
  }
  lockRequestAndNotify(db, listing, targetReq, getClockIso());
  writeDb(db);
  return { ok: true, data: { listing: sanitizeListingForViewer(listing, actorId) }, error: null };
}

function commitNoShowRelease(db, listing, targetReq, nowIso) {
  Object.assign(targetReq, { status: 'rejected', updatedAt: nowIso });
  const promoted = advanceQueueOrReopen(db, listing);
  recordAuditEvent(db, {
    eventType: 'NO_SHOW_RELEASED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: listing.sellerRegId,
    targetRegId: targetReq.buyerRegId,
    note: promoted
      ? `Released #1 no-show to #2 (${promoted.buyerRegId}).`
      : 'Released #1 no-show; listing reopened.',
    createdAt: nowIso,
  });
  writeDb(db);
  return promoted;
}

/**
 * Release locked `#1` buyer on meet-up no-show and promote `#2`.
 *
 * @param {string} actorId - Seller user ID.
 * @param {object} params - Target IDs (`listingId`, `requestId`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Updated queue result.
 */
export async function rejectNoShow(actorId, params) {
  const db = readDb();
  const listing = db.listings.find((item) => item.id === params.listingId);
  const targetReq = db.requests.find(
    (req) => req.id === params.requestId && req.listingId === params.listingId
  );
  if (
    !listing ||
    !targetReq ||
    listing.sellerId !== actorId ||
    listing.lockedRequestId !== targetReq.id
  ) {
    return { ok: false, data: null, error: 'Only the currently locked #1 buyer can be released.' };
  }
  const promoted = commitNoShowRelease(db, listing, targetReq, getClockIso());
  return {
    ok: true,
    data: { listing: sanitizeListingForViewer(listing, actorId), promoted },
    error: null,
  };
}
