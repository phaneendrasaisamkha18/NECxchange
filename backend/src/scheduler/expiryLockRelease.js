/**
 * @file 48-hour lock timeout release helpers used by `expirySweeper`.
 * @description Releases expired locks to `#2` or `Available` without buyer penalties and writes audit notices.
 * @module @necxchange/backend/scheduler/expiryLockRelease
 */

import { emptyInspection, LOCK_TIMEOUT_MS, sortAndRenumberQueue } from '@necxchange/shared';
import { generateEntityId } from '../utils/timingSafe.js';

function appendTimeoutNotification(state, fields) {
  state.notifications.unshift({
    id: generateEntityId('notif'),
    userId: fields.userId,
    type: 'queue',
    title: fields.title,
    message: fields.message,
    listingId: fields.listingId,
    otpCode: null,
    read: false,
    createdAt: fields.nowIso,
  });
}

function applyReopenedState(state, listing) {
  Object.assign(listing, {
    status: 'Available',
    lockedRequestId: null,
    lockedBuyerId: null,
    lockedAt: null,
    lockExpiresAt: null,
  });
  sortAndRenumberQueue(state.requests, listing.id);
  return null;
}

function lockNextOrReopen(state, listing, nextPending, nowIso) {
  if (!nextPending) {
    return applyReopenedState(state, listing);
  }
  const lockExpiresAt = new Date(new Date(nowIso).getTime() + LOCK_TIMEOUT_MS).toISOString();
  Object.assign(nextPending, { status: 'locked', updatedAt: nowIso });
  Object.assign(listing, {
    status: 'Fixed/Locked',
    lockedRequestId: nextPending.id,
    lockedBuyerId: nextPending.buyerId,
    lockedAt: nowIso,
    lockExpiresAt,
  });
  sortAndRenumberQueue(state.requests, listing.id);
  appendTimeoutNotification(state, {
    userId: nextPending.buyerId,
    title: 'Item Fixed to You',
    message: `You moved up to #1 for ${listing.itemName}. Meet-up details are now unlocked.`,
    listingId: listing.id,
    nowIso,
  });
  return nextPending;
}

function promoteNextQueuedBuyer(state, indexes, listing, nowIso) {
  const queue = (indexes.requestsByListing.get(listing.id) || [])
    .filter((req) => req.status === 'pending')
    .sort(
      (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
    );

  Object.assign(listing, {
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    inspection: emptyInspection(),
  });
  return lockNextOrReopen(state, listing, queue[0] || null, nowIso);
}

function notifySellerAndAuditTimeout({ state, listing, expiredBuyerRegId, promoted, nowIso }) {
  appendTimeoutNotification(state, {
    userId: listing.sellerId,
    title: '48-Hour Lock Auto-Released',
    message: promoted
      ? `No completed handover within 48 hours on ${listing.itemName}. Lock moved automatically to #2 (${promoted.buyerName}).`
      : `No completed handover within 48 hours on ${listing.itemName}. Listing reopened to Available.`,
    listingId: listing.id,
    nowIso,
  });
  state.auditEvents.unshift({
    id: generateEntityId('aud'),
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

/**
 * Expire a single locked listing cleanly, promoting `#2` or reopening to Available without penalty.
 *
 * @param {object} state - Repository state.
 * @param {object} indexes - O(1) secondary indexes.
 * @param {object} listing - Expired locked listing.
 * @param {string} nowIso - Current UTC ISO timestamp.
 * @returns {object|null} Promoted request when queue had `#2`.
 */
export function expireSingleListingLock(state, indexes, listing, nowIso) {
  const lockedReq = indexes.requestsById.get(listing.lockedRequestId);
  const expiredBuyerRegId = lockedReq?.buyerRegId || '';
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'expired', updatedAt: nowIso });
    appendTimeoutNotification(state, {
      userId: lockedReq.buyerId,
      title: '48-Hour Lock Expired (No Penalty)',
      message: `Your 48-hour lock for ${listing.itemName} expired without a completed handover. No penalty was applied.`,
      listingId: listing.id,
      nowIso,
    });
  }
  const promoted = promoteNextQueuedBuyer(state, indexes, listing, nowIso);
  notifySellerAndAuditTimeout({ state, listing, expiredBuyerRegId, promoted, nowIso });
  return promoted;
}
