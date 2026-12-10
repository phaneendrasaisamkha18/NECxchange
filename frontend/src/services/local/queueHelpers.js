/**
 * @file Local fallback helpers for FIFO queues, view sanitization, audit logging, and 48h lock timeouts.
 * @description Delegates pure rules to `@necxchange/shared` while managing local state objects cleanly.
 * @module @necxchange/frontend/services/local/queueHelpers
 */

import {
  emptyInspection,
  isBothInspectionsComplete,
  isBuyerInspectionComplete,
  isLockExpired,
  LOCK_TIMEOUT_MS,
  sortAndRenumberQueue,
} from '@necxchange/shared';
import { nowIso as getClockIso, nowMs as getClockMs } from '../../lib/clock';
import { generateId } from '../cryptoService';

const LOCKED_OR_COMPLETED = new Set(['Fixed/Locked', 'Sold', 'Donated']);

const HIDDEN_PRIVATE_FIELDS = Object.freeze({
  sellerBlock: null,
  sellerClassNo: null,
  sellerSection: null,
  sellerPhone: null,
  meetUpSpot: null,
  meetUpTime: null,
  lockedAt: null,
  inspection: null,
  otpExpiresAt: null,
});

function projectListingPrivateFields(listing, canSeePrivate) {
  if (!canSeePrivate) {
    return HIDDEN_PRIVATE_FIELDS;
  }
  return {
    sellerBlock: listing.sellerBlock,
    sellerClassNo: listing.sellerClassNo,
    sellerSection: listing.sellerSection,
    sellerPhone: listing.sellerPhone,
    meetUpSpot: listing.meetUpSpot,
    meetUpTime: listing.meetUpTime,
    lockedAt: listing.lockedAt || null,
    inspection: listing.inspection || emptyInspection(),
    otpExpiresAt: listing.otpExpiresAt,
  };
}

function projectViewerOtpMeta(listing, viewerId, isSeller) {
  const isLocked = listing.status === 'Fixed/Locked';
  const showBuyerOtp =
    viewerId === listing.lockedBuyerId && isLocked && isBuyerInspectionComplete(listing.inspection);
  return {
    otpCode: showBuyerOtp ? listing.otpCode : null,
    otpPending: Boolean(listing.otpCode) && isLocked,
    otpAttempts: isSeller ? listing.otpAttempts : undefined,
  };
}

/**
 * Project a listing record safely for `viewerId`, redacting meet-up spot, phone, and OTP when uninvolved.
 *
 * @param {object} listing - Raw local listing record.
 * @param {string|null} viewerId - Active student user ID.
 * @returns {object} Sanitized view projection.
 */
export function sanitizeListingForViewer(listing, viewerId) {
  const isSeller = Boolean(viewerId) && listing.sellerId === viewerId;
  const isLockedBuyer =
    Boolean(viewerId) &&
    listing.lockedBuyerId === viewerId &&
    LOCKED_OR_COMPLETED.has(listing.status);

  return {
    ...listing,
    sellerRegId: isSeller ? listing.sellerRegId : undefined,
    ...projectViewerOtpMeta(listing, viewerId, isSeller),
    ...projectListingPrivateFields(listing, isSeller || isLockedBuyer),
  };
}

/**
 * Append an immutable governance audit trail record into the local DB state.
 *
 * @param {object} db - Mutable local DB snapshot.
 * @param {object} fields - Audit metadata fields.
 * @returns {object} Appended audit record.
 */
export function recordAuditEvent(db, fields) {
  if (!Array.isArray(db.auditEvents)) {
    Object.assign(db, { auditEvents: [] });
  }
  const entry = {
    id: generateId('aud'),
    eventType: fields.eventType,
    listingId: fields.listingId || null,
    listingTitle: fields.listingTitle || '',
    actorRegId: fields.actorRegId || '',
    targetRegId: fields.targetRegId || '',
    note: fields.note || '',
    createdAt: fields.createdAt || getClockIso(),
  };
  db.auditEvents.unshift(entry);
  return entry;
}

/**
 * Sort and assign 1-based FIFO ranks on a listing's active requests.
 *
 * @param {object} db - Local database snapshot.
 * @param {string} listingId - Listing ID.
 * @returns {Array<object>} Ranked active requests.
 */
export function renumberQueue(db, listingId) {
  return sortAndRenumberQueue(db.requests, listingId);
}

function notifyPromotedQueueBuyer({ db, listing, nextPending, nowIso }) {
  const lockExpiresAt = new Date(Date.parse(nowIso) + LOCK_TIMEOUT_MS).toISOString();
  Object.assign(nextPending, { status: 'locked', updatedAt: nowIso });
  Object.assign(listing, {
    status: 'Fixed/Locked',
    lockedRequestId: nextPending.id,
    lockedBuyerId: nextPending.buyerId,
    lockedAt: nowIso,
    lockExpiresAt,
  });
  renumberQueue(db, listing.id);
  db.notifications.unshift({
    id: generateId('notif'),
    userId: nextPending.buyerId,
    type: 'queue',
    title: 'Item Fixed to You',
    message: `You moved up to #1 for ${listing.itemName}. Meet-up details are now unlocked.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });
}

/**
 * Promote next waiting buyer in strict FIFO order or reopen listing to `Available`.
 *
 * @param {object} db - Local database snapshot.
 * @param {object} listing - Listing transitioning lock ownership.
 * @param {string} [currentIso=getClockIso()] - Reference UTC ISO timestamp.
 * @returns {object|null} Next locked request or null.
 */
export function advanceQueueOrReopen(db, listing, currentIso = getClockIso()) {
  const nextPending = db.requests
    .filter((req) => req.listingId === listing.id && req.status === 'pending')
    .sort((first, second) => Date.parse(first.createdAt) - Date.parse(second.createdAt))[0];
  Object.assign(listing, {
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    inspection: emptyInspection(),
  });
  if (!nextPending) {
    Object.assign(listing, {
      status: 'Available',
      lockedRequestId: null,
      lockedBuyerId: null,
      lockedAt: null,
      lockExpiresAt: null,
    });
    renumberQueue(db, listing.id);
    return null;
  }
  notifyPromotedQueueBuyer({ db, listing, nextPending, nowIso: currentIso });
  return nextPending;
}

function recordSellerTimeoutOutcome({ db, listing, expiredBuyerRegId, promoted, nowIso }) {
  db.notifications.unshift({
    id: generateId('notif'),
    userId: listing.sellerId,
    type: 'queue',
    title: '48-Hour Lock Auto-Released',
    message: promoted
      ? `No completed handover within 48 hours on ${listing.itemName}. Lock moved automatically to #2 (${promoted.buyerName}).`
      : `No completed handover within 48 hours on ${listing.itemName}. Listing reopened to Available.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });
  recordAuditEvent(db, {
    eventType: 'LOCK_TIMEOUT_48H',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: 'SYSTEM_TIMEOUT',
    targetRegId: promoted ? `${expiredBuyerRegId} -> ${promoted.buyerRegId}` : expiredBuyerRegId,
    note: promoted
      ? `48-hour lock timeout auto-released ${expiredBuyerRegId} (no penalty) to #2 (${promoted.buyerRegId}).`
      : `48-hour lock timeout auto-released ${expiredBuyerRegId} (no penalty) and reopened listing.`,
    createdAt: nowIso,
  });
}

function expireSingleListing(db, listing, nowIso) {
  const lockedReq = db.requests.find((req) => req.id === listing.lockedRequestId);
  const expiredBuyerRegId = lockedReq ? lockedReq.buyerRegId || '' : '';
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'expired', updatedAt: nowIso });
    db.notifications.unshift({
      id: generateId('notif'),
      userId: lockedReq.buyerId,
      type: 'queue',
      title: '48-Hour Lock Expired (No Penalty)',
      message: `Your 48-hour lock for ${listing.itemName} expired without a completed handover. No penalty was applied.`,
      listingId: listing.id,
      otpCode: null,
      read: false,
      createdAt: nowIso,
    });
  }
  const promoted = advanceQueueOrReopen(db, listing, nowIso);
  recordSellerTimeoutOutcome({ db, listing, expiredBuyerRegId, promoted, nowIso });
}

/**
 * Reconcile any active lock older than 48 hours and return whether any lock expired.
 *
 * @param {object} db - Local database snapshot.
 * @param {number} [referenceNowMs=getClockMs()] - Reference timestamp in epoch ms.
 * @returns {boolean} True when at least one lock expired.
 */
export function reconcileExpiredLocks(db, referenceNowMs = getClockMs()) {
  let changed = false;
  const currentIso = new Date(referenceNowMs).toISOString();
  for (const listing of db.listings) {
    const lockedReq = listing.lockedRequestId
      ? db.requests.find((req) => req.id === listing.lockedRequestId)
      : null;
    if (isLockExpired(listing, lockedReq, referenceNowMs)) {
      expireSingleListing(db, listing, currentIso);
      changed = true;
    }
  }
  return changed;
}

export { emptyInspection, isBothInspectionsComplete };
