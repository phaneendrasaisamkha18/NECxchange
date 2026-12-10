/**
 * @file Pure atomic state mutators shared by serialized FIFO queue and OTP handover operations.
 * @description Keeps queue and handover services concise and strictly below line and complexity caps.
 * @module @necxchange/backend/services/queueMutations
 */

import {
  emptyInspection,
  isBothInspectionsComplete,
  LOCK_TIMEOUT_MS,
  sortAndRenumberQueue,
} from '@necxchange/shared';
import { generateEntityId } from '../utils/timingSafe.js';

/**
 * Push an immutable audit trail event into repository state.
 *
 * @param {object} state - Repository state.
 * @param {object} eventFields - Event details.
 * @returns {object} Inserted audit entry.
 */
export function appendAuditEvent(state, eventFields) {
  const entry = {
    id: generateEntityId('aud'),
    listingId: null,
    listingTitle: '',
    actorRegId: '',
    targetRegId: '',
    note: '',
    ...eventFields,
  };
  state.auditEvents.unshift(entry);
  return entry;
}

/**
 * Push a user notification into repository state.
 *
 * @param {object} state - Repository state.
 * @param {object} notifFields - Notification payload.
 * @returns {object} Inserted notification.
 */
export function appendNotification(state, notifFields) {
  const entry = {
    id: generateEntityId('notif'),
    otpCode: null,
    read: false,
    ...notifFields,
  };
  state.notifications.unshift(entry);
  return entry;
}

function lockNextPendingBuyer(state, listing, nextPending, nowIso) {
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
  appendNotification(state, {
    userId: nextPending.buyerId,
    type: 'queue',
    title: 'Item Fixed to You',
    message: `You moved up to #1 for ${listing.itemName}. Meet-up details are now unlocked.`,
    listingId: listing.id,
    createdAt: nowIso,
  });
  return nextPending;
}

/**
 * Promote next pending buyer to #1 lock or reopen listing to Available, resetting inspection checklist & OTP state.
 *
 * @param {object} state - Repository state.
 * @param {object} listing - Listing object to update.
 * @param {string} nowIso - Current ISO timestamp.
 * @returns {object|null} Newly locked request or null when reopened.
 */
export function advanceQueueOrReopenListing(state, listing, nowIso) {
  const nextPending = state.requests
    .filter((req) => req.listingId === listing.id && req.status === 'pending')
    .sort(
      (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
    )[0];

  Object.assign(listing, {
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    inspection: emptyInspection(),
  });
  clearHandoverOtpRecord(state, listing.id);
  if (nextPending) {
    return lockNextPendingBuyer(state, listing, nextPending, nowIso);
  }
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

function markCompletedQueueAndNotify({ state, listing, lockedReq, buyer, finalStatus, nowIso }) {
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'completed', updatedAt: nowIso });
  }
  for (const req of state.requests) {
    if (req.listingId === listing.id && req.status === 'pending') {
      Object.assign(req, { status: 'cancelled', updatedAt: nowIso });
    }
  }
  if (buyer) {
    appendNotification(state, {
      userId: buyer.id,
      type: 'handover',
      title: `Handover Complete (${finalStatus})`,
      message: `You received ${listing.itemName} from ${listing.sellerName}. Recorded in your History.`,
      listingId: listing.id,
      createdAt: nowIso,
    });
  }
}

/**
 * Finalize a verified handover (`Sold` or `Donated`), clearing remaining pending queue entries.
 *
 * @param {{ state: object, listing: object, lockedReq: object|null, actor: object, buyer: object|null, finalStatus: string, nowIso: string }} params - Completion inputs.
 * @returns {void}
 */
export function applyHandoverSuccess(params) {
  const { state, listing, lockedReq, actor, buyer, finalStatus, nowIso } = params;
  Object.assign(listing, {
    status: finalStatus,
    completedAt: nowIso,
    lockExpiresAt: null,
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
  });
  markCompletedQueueAndNotify({ state, listing, lockedReq, buyer, finalStatus, nowIso });
  appendAuditEvent(state, {
    eventType: 'HANDOVER_COMPLETED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer?.regId || '',
    note: `Handover verified via inspection + 4-digit OTP (${finalStatus}).`,
    createdAt: nowIso,
  });
}

function recordWrongOtpBuyerPenalty(state, ctx) {
  const { listing, buyer, blockedUntil, nowIso } = ctx;
  if (!buyer) {
    return;
  }
  Object.assign(buyer, { requestBlockedUntil: blockedUntil });
  state.wrongOtpFlags.unshift({
    id: generateEntityId('flag'),
    listingId: listing.id,
    listingTitle: listing.itemName,
    buyerId: buyer.id,
    buyerRegId: buyer.regId,
    buyerName: buyer.fullName,
    sellerId: listing.sellerId,
    flaggedAt: nowIso,
    blockedUntil,
  });
  appendNotification(state, {
    userId: buyer.id,
    type: 'system',
    title: '7-Day Request Block Applied',
    message: `3 incorrect OTP attempts on ${listing.itemName}. Requests blocked until ${blockedUntil} and flagged for Admin review.`,
    listingId: listing.id,
    createdAt: nowIso,
  });
}

/**
 * Apply 3-strike wrong-OTP 7-day request block, admin flag, inspection reset, and queue advancement.
 *
 * @param {{ state: object, listing: object, lockedReq: object|null, actor: object, buyer: object|null, blockedUntil: string, nowIso: string }} params - Strike inputs.
 * @returns {object|null} Next promoted request or null.
 */
export function applyThreeStrikeOtpBlock(params) {
  const { state, listing, lockedReq, actor, buyer, nowIso } = params;
  recordWrongOtpBuyerPenalty(state, params);
  if (lockedReq) {
    Object.assign(lockedReq, { status: 'rejected', updatedAt: nowIso });
  }
  const promoted = advanceQueueOrReopenListing(state, listing, nowIso);
  appendAuditEvent(state, {
    eventType: 'OTP_3_STRIKE_BLOCK',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer?.regId || '',
    note: promoted
      ? `3 wrong OTPs recorded; 7-day block applied to ${buyer?.regId}. Lock moved to #2 (${promoted.buyerRegId}).`
      : `3 wrong OTPs recorded; 7-day block applied to ${buyer?.regId}. Listing reopened.`,
    createdAt: nowIso,
  });
  return promoted;
}

/**
 * Upsert active OTP expiry record cleanly in `state.handoverOtps` (self-deleted via Mongo TTL).
 *
 * @param {object} state - Repository state.
 * @param {{ listingId: string, buyerId: string, expiresAt: string }} record - OTP metadata without raw OTP code.
 * @returns {void}
 */
export function saveHandoverOtpRecord(state, record) {
  const existing = Array.isArray(state.handoverOtps) ? state.handoverOtps : [];
  const next = existing.filter((item) => item.listingId !== record.listingId);
  next.push({
    listingId: record.listingId,
    buyerId: record.buyerId,
    expiresAt: record.expiresAt,
  });
  Object.assign(state, { handoverOtps: next });
}

/**
 * Remove OTP tracking record on completion, expiry, or queue fallback.
 *
 * @param {object} state - Repository state.
 * @param {string} listingId - Listing ID.
 * @returns {void}
 */
export function clearHandoverOtpRecord(state, listingId) {
  if (!Array.isArray(state.handoverOtps)) {
    return;
  }
  Object.assign(state, {
    handoverOtps: state.handoverOtps.filter((item) => item.listingId !== listingId),
  });
}

export { isBothInspectionsComplete };
