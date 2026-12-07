/**
 * @file Local offline-mode FIFO queue, lock-on-#1, inspection checklist, and OTP handover service.
 * @description Uses `@necxchange/shared` pure validation and 3-strike OTP rules with `storage.js`.
 * @module @necxchange/frontend/services/local/queueLocal
 */

import {
  evaluateOtpAttempt,
  OTP_EXPIRY_MS,
  REQUEST_BLOCK_DAYS,
  validateOtpPreconditions,
  validateRequestEligibility,
} from '@necxchange/shared';
import { addDaysIso, formatDate } from '../../lib/format';
import { generateFourDigitOtp, generateId } from '../cryptoService';
import { readDb, writeDb } from '../storage';
import { reconcileSuspension } from './authLocal';
import {
  advanceQueueOrReopen,
  emptyInspection,
  isBothInspectionsComplete,
  reconcileExpiredLocks,
  recordAuditEvent,
  renumberQueue,
  sanitizeListingForViewer,
} from './queueHelpers';

/**
 * Run 48-hour lock expiration sweep on local fallback database.
 *
 * @param {object} [opts] - Clock override (`nowMs`).
 * @returns {Promise<object>} Sweep result envelope.
 */
export async function runLockTimeoutSweep(opts = {}) {
  const db = readDb();
  const changed = reconcileExpiredLocks(db, opts.nowMs);
  if (changed) { writeDb(db); }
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
    if (locksChanged) {
      writeDb(db);
    }
    return { ok: false, data: null, error: actor ? 'Suspended accounts cannot request items.' : 'Please sign in to request an item.' };
  }
  const listing = db.listings.find((item) => item.id === params.listingId);
  const check = validateRequestEligibility({ actor, listing, requests: db.requests, verificationId: params.verificationId });
  if (!check.ok) {
    if (locksChanged) {
      writeDb(db);
    }
    return { ok: false, data: null, error: check.error };
  }
  const nowIso = new Date().toISOString();
  const newReq = buildQueueReqEntity(actor, listing, check, nowIso);
  db.requests.push(newReq);
  renumberQueue(db, listing.id);
  db.notifications.unshift({ id: generateId('notif'), userId: listing.sellerId, type: 'queue', title: `New Queue Request (#${newReq.position})`, message: `${actor.fullName} (${actor.year} Yr ${actor.branch}) requested ${listing.itemName}.`, listingId: listing.id, otpCode: null, read: false, createdAt: nowIso });
  recordAuditEvent(db, { eventType: 'QUEUE_JOINED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: listing.sellerRegId, note: `${actor.fullName} joined queue rank #${newReq.position}.`, createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { request: newReq, listing: sanitizeListingForViewer(listing, actor.id) }, error: null };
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
  const targetReq = db.requests.find((req) => req.id === params.requestId && req.listingId === params.listingId && req.buyerId === actorId);
  const listing = db.listings.find((item) => item.id === params.listingId);
  if (!targetReq || !listing) {
    if (locksChanged) { writeDb(db); }
    return { ok: false, data: null, error: 'Queue request not found.' };
  }
  const nowIso = new Date().toISOString();
  const wasLocked = listing.lockedRequestId === targetReq.id;
  Object.assign(targetReq, { status: 'cancelled', updatedAt: nowIso });
  const promoted = wasLocked ? advanceQueueOrReopen(db, listing) : null;
  if (!wasLocked) { renumberQueue(db, listing.id); }
  recordAuditEvent(db, { eventType: 'REQUEST_CANCELLED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: targetReq.buyerRegId, targetRegId: promoted ? promoted.buyerRegId : listing.sellerRegId, note: wasLocked ? 'Locked #1 cancelled; queue advanced.' : 'Buyer cancelled queue request.', createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { listing: sanitizeListingForViewer(listing, actorId) }, error: null };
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
  const targetReq = db.requests.find((req) => req.id === params.requestId && req.listingId === params.listingId && req.status === 'pending');
  if (!listing || listing.sellerId !== actorId || listing.status !== 'Available' || !targetReq) {
    return { ok: false, data: null, error: 'Listing is not available for accepting this queue request.' };
  }
  const ordered = renumberQueue(db, listing.id);
  if (!ordered[0] || ordered[0].id !== targetReq.id) {
    return { ok: false, data: null, error: 'Strict FIFO rule: accept buyer #1 first.' };
  }
  const nowIso = new Date().toISOString();
  Object.assign(targetReq, { status: 'locked', updatedAt: nowIso });
  Object.assign(listing, { status: 'Fixed/Locked', lockedRequestId: targetReq.id, lockedBuyerId: targetReq.buyerId, lockedAt: nowIso, otpCode: null, otpExpiresAt: null, otpAttempts: 0, inspection: emptyInspection() });
  renumberQueue(db, listing.id);
  db.notifications.unshift({ id: generateId('notif'), userId: targetReq.buyerId, type: 'queue', title: 'Item Fixed to You (#1)', message: `${listing.sellerName} locked ${listing.itemName} to you. Confirm 3-point inspection before sharing OTP.`, listingId: listing.id, otpCode: null, read: false, createdAt: nowIso });
  recordAuditEvent(db, { eventType: 'QUEUE_LOCKED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: listing.sellerRegId, targetRegId: targetReq.buyerRegId, note: `Seller accepted #1 (${targetReq.buyerName}) and locked item.`, createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { listing: sanitizeListingForViewer(listing, actorId) }, error: null };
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
  const targetReq = db.requests.find((req) => req.id === params.requestId && req.listingId === params.listingId);
  if (!listing || !targetReq || listing.sellerId !== actorId || listing.lockedRequestId !== targetReq.id) {
    return { ok: false, data: null, error: 'Only the currently locked #1 buyer can be released.' };
  }
  const nowIso = new Date().toISOString();
  Object.assign(targetReq, { status: 'rejected', updatedAt: nowIso });
  const promoted = advanceQueueOrReopen(db, listing);
  recordAuditEvent(db, { eventType: 'NO_SHOW_RELEASED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: listing.sellerRegId, targetRegId: targetReq.buyerRegId, note: promoted ? `Released #1 no-show to #2 (${promoted.buyerRegId}).` : 'Released #1 no-show; listing reopened.', createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { listing: sanitizeListingForViewer(listing, actorId), promoted }, error: null };
}

function allInspectionBoxesChecked(params) {
  const source = params.checks || params;
  return Boolean(source.matchesPhoto && source.working && source.noDamage);
}

function validateInspectionEligibility(db, actorId, params) {
  if (!allInspectionBoxesChecked(params)) {
    return { error: 'Tick all three inspection items (matches photo, working, no damage).' };
  }
  const listing = db.listings.find((item) => item.id === params.listingId);
  if (!listing || listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    return { error: 'Inspection checklist applies on active Fixed/Locked items only.' };
  }
  const isSeller = listing.sellerId === actorId;
  if (!isSeller && listing.lockedBuyerId !== actorId) {
    return { error: 'Only seller or locked buyer can confirm inspection.' };
  }
  return { error: null, listing, isSeller };
}

/**
 * Record seller or locked buyer confirmation of all 3 physical inspection checks.
 *
 * @param {string} actorId - Participant user ID.
 * @param {object} params - Checklist ticks (`listingId`, `matchesPhoto`, `working`, `noDamage`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Checklist status.
 */
export async function submitInspection(actorId, params) {
  const db = readDb();
  const check = validateInspectionEligibility(db, actorId, params);
  if (check.error) {
    return { ok: false, data: null, error: check.error };
  }
  const { listing, isSeller } = check;
  const nowIso = new Date().toISOString();
  const inspection = listing.inspection || emptyInspection();
  const entry = { matchesPhoto: true, working: true, noDamage: true, confirmedAt: nowIso };
  if (isSeller) {
    inspection.seller = entry;
  } else {
    inspection.buyer = entry;
  }
  Object.assign(listing, { inspection });
  recordAuditEvent(db, { eventType: 'INSPECTION_CONFIRMED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: isSeller ? listing.sellerRegId : listing.lockedBuyerId, targetRegId: isSeller ? listing.lockedBuyerId : listing.sellerRegId, note: `${isSeller ? 'Seller' : 'Buyer'} confirmed 3-point inspection.`, createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { listing: sanitizeListingForViewer(listing, actorId), bothConfirmed: isBothInspectionsComplete(inspection) }, error: null };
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
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS).toISOString();
  const resetAttempts = !listing.otpExpiresAt || new Date(listing.otpExpiresAt).getTime() <= Date.now();
  Object.assign(listing, { otpCode: otp, otpExpiresAt: expiresAt, otpAttempts: resetAttempts ? 0 : listing.otpAttempts });
  db.notifications.unshift({ id: generateId('notif'), userId: listing.lockedBuyerId, type: 'otp', title: 'Handover OTP Sent', message: `${listing.sellerName} sent OTP ${otp} for ${listing.itemName}. Valid 10 minutes.`, listingId: listing.id, otpCode: otp, read: false, createdAt: nowIso });
  recordAuditEvent(db, { eventType: 'OTP_SENT', listingId: listing.id, listingTitle: listing.itemName, actorRegId: listing.sellerRegId, targetRegId: listing.lockedBuyerId, note: 'Seller generated 4-digit handover OTP.', createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { sent: true, expiresAt, listing: sanitizeListingForViewer(listing, actorId) }, error: null };
}

function finalizeLocalHandover(db, ctx) {
  const { listing, lockedReq, actor, buyer, finalStatus, nowIso } = ctx;
  Object.assign(listing, { status: finalStatus, completedAt: nowIso, otpCode: null, otpExpiresAt: null, otpAttempts: 0 });
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'completed', updatedAt: nowIso });
  }
  for (const req of db.requests) {
    if (req.listingId === listing.id && req.status === 'pending') {
      Object.assign(req, { status: 'cancelled', updatedAt: nowIso });
    }
  }
  if (buyer) {
    db.notifications.unshift({ id: generateId('notif'), userId: buyer.id, type: 'handover', title: `Handover Complete (${finalStatus})`, message: `You received ${listing.itemName} from ${listing.sellerName}.`, listingId: listing.id, otpCode: null, read: false, createdAt: nowIso });
  }
  recordAuditEvent(db, { eventType: 'HANDOVER_COMPLETED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: buyer ? buyer.regId : '', note: `Handover verified via inspection + OTP (${finalStatus}).`, createdAt: nowIso });
}

function applyLocalThreeStrikes(db, ctx) {
  const { listing, lockedReq, actor, buyer, nowIso } = ctx;
  const blockedUntil = addDaysIso(nowIso, REQUEST_BLOCK_DAYS);
  if (buyer) {
    Object.assign(buyer, { requestBlockedUntil: blockedUntil });
    db.wrongOtpFlags.unshift({ id: generateId('flag'), listingId: listing.id, listingTitle: listing.itemName, buyerId: buyer.id, buyerRegId: buyer.regId, buyerName: buyer.fullName, sellerId: listing.sellerId, flaggedAt: nowIso, blockedUntil });
    db.notifications.unshift({ id: generateId('notif'), userId: buyer.id, type: 'system', title: '7-Day Request Block Applied', message: `3 incorrect OTP attempts on ${listing.itemName}. Requests blocked until ${formatDate(blockedUntil)}.`, listingId: listing.id, otpCode: null, read: false, createdAt: nowIso });
  }
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'rejected', updatedAt: nowIso });
  }
  const promoted = advanceQueueOrReopen(db, listing);
  recordAuditEvent(db, { eventType: 'OTP_3_STRIKE_BLOCK', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: buyer ? buyer.regId : '', note: promoted ? `3 wrong OTPs; lock advanced to #2 (${promoted.buyerRegId}).` : '3 wrong OTPs; listing reopened.', createdAt: nowIso });
  return blockedUntil;
}

function processOtpRetry(db, ctx) {
  const { listing, actor, buyer, outcome, nowIso } = ctx;
  Object.assign(listing, { otpAttempts: outcome.nextAttempts });
  recordAuditEvent(db, { eventType: 'OTP_WRONG_ATTEMPT', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: buyer ? buyer.regId : '', note: `Wrong OTP attempt ${outcome.nextAttempts}.`, createdAt: nowIso });
  writeDb(db);
  const suffix = outcome.remaining === 1 ? '' : 's';
  return { ok: false, data: { attemptsRemaining: outcome.remaining, otpAttempts: outcome.nextAttempts }, error: `Incorrect OTP. ${outcome.remaining} attempt${suffix} remaining before buyer lock and queue advance.` };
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
  const check = actor ? validateOtpPreconditions({ actor, listing, otp: params.otp }) : { ok: false, error: 'Sign in required.' };
  if (!check.ok) {
    if (locksChanged) {
      writeDb(db);
    }
    return { ok: false, data: null, error: check.error };
  }
  const buyer = db.users.find((usr) => usr.id === listing.lockedBuyerId) || null;
  const lockedReq = db.requests.find((req) => req.id === listing.lockedRequestId) || null;
  const nowIso = new Date().toISOString();
  const outcome = evaluateOtpAttempt({ listing, cleanOtp: check.cleanOtp, nowIso });

  if (outcome.outcome === 'completed') {
    finalizeLocalHandover(db, { listing, lockedReq, actor, buyer, finalStatus: outcome.finalStatus, nowIso });
    writeDb(db);
    return { ok: true, data: { outcome: 'completed', listing: sanitizeListingForViewer(listing, actor.id) }, error: null };
  }
  if (outcome.outcome === 'retry') {
    return processOtpRetry(db, { listing, actor, buyer, outcome, nowIso });
  }
  const blockedUntil = applyLocalThreeStrikes(db, { listing, lockedReq, actor, buyer, nowIso });
  writeDb(db);
  return { ok: true, data: { outcome: 'blocked_and_reassigned', blockedUntil, listing: sanitizeListingForViewer(listing, actor.id) }, error: null };
}
