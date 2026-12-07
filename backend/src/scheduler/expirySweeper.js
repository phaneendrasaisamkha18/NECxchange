/**
 * @file Min-heap powered 48-hour lock timeout scheduler with clean lifecycle teardown.
 * @description Reconciles expired item locks automatically without linear sweeps on every request.
 * @module @necxchange/backend/scheduler/expirySweeper
 */

import {
  emptyInspection,
  isLockExpired,
  LOCK_TIMEOUT_MS,
  sortAndRenumberQueue,
} from '@necxchange/shared';
import { SWEEP_INTERVAL_MS } from '../config/constants.js';
import { generateEntityId } from '../utils/timingSafe.js';
import { createMinHeap } from './minHeap.js';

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

function lockNextOrReopen(state, listing, nextPending, nowIso) {
  if (!nextPending) {
    Object.assign(listing, {
      status: 'Available',
      lockedRequestId: null,
      lockedBuyerId: null,
      lockedAt: null,
    });
    sortAndRenumberQueue(state.requests, listing.id);
    return null;
  }
  Object.assign(nextPending, { status: 'locked', updatedAt: nowIso });
  Object.assign(listing, {
    status: 'Fixed/Locked',
    lockedRequestId: nextPending.id,
    lockedBuyerId: nextPending.buyerId,
    lockedAt: nowIso,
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
 * Expire a single locked listing cleanly, promoting #2 or reopening without buyer penalty.
 *
 * @param {object} state - Repository state.
 * @param {object} indexes - O(1) secondary indexes.
 * @param {object} listing - Listing whose 48h lock expired.
 * @param {string} nowIso - Current timestamp ISO string.
 * @returns {object|null} Next promoted request if any.
 */
function expireSingleListingLock(state, indexes, listing, nowIso) {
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

function collectDueIdsFromHeap(heap, nowMs) {
  const dueIds = new Set();
  while (heap.peek() && heap.peek().expiresAtMs <= nowMs) {
    dueIds.add(heap.pop().id);
  }
  return Array.from(dueIds);
}

function pushListingToHeap(heap, listing) {
  if (listing && listing.lockedAt) {
    heap.push({
      id: listing.id,
      kind: 'lock',
      expiresAtMs: new Date(listing.lockedAt).getTime() + LOCK_TIMEOUT_MS,
    });
  }
}

function processExpiredCandidates(ctx, heap) {
  let releasedCount = 0;
  for (const listingId of ctx.candidateIds) {
    const listing = ctx.indexes.listingsById.get(listingId);
    const lockedReq = listing ? ctx.indexes.requestsById.get(listing.lockedRequestId) : null;
    if (!isLockExpired(listing, lockedReq, ctx.nowMs)) {
      continue;
    }
    const promoted = expireSingleListingLock(ctx.state, ctx.indexes, listing, ctx.nowIso);
    if (promoted) {
      pushListingToHeap(heap, listing);
    }
    releasedCount += 1;
  }
  return releasedCount;
}

function startSweeperTimer(stateRef, runSweep, sweepIntervalMs) {
  if (stateRef.timer) {
    return;
  }
  stateRef.timer = setInterval(() => {
    void runSweep();
  }, sweepIntervalMs);
  if (typeof stateRef.timer.unref === 'function') {
    stateRef.timer.unref();
  }
}

async function runExpirySweepCycle({ heap, repo, clock, overrideNowMs }) {
  const nowMs = overrideNowMs ?? clock.nowMs();
  const candidateIds = collectDueIdsFromHeap(heap, nowMs);
  if (candidateIds.length === 0) {
    return { released: 0 };
  }
  const nowIso = new Date(nowMs).toISOString();
  const released = await repo.mutate(
    ({ state, indexes }) =>
      processExpiredCandidates({ state, indexes, candidateIds, nowMs, nowIso }, heap),
    ['listings', 'stats']
  );
  return { released };
}

/**
 * Create a min-heap backed background expiry sweeper operating on `repository`.
 *
 * @param {{ repo: object, clock: { nowMs: () => number }, sweepIntervalMs?: number }} options - Sweeper configuration.
 * @returns {object} Sweeper controller with `scheduleLock`, `runSweep`, `start`, `stop`, and `heapSize`.
 */
export function createExpirySweeper({ repo, clock, sweepIntervalMs = SWEEP_INTERVAL_MS }) {
  const heap = createMinHeap();
  const stateRef = { timer: null };
  for (const listing of repo.snapshot().state.listings) {
    if (listing.status === 'Fixed/Locked') {
      pushListingToHeap(heap, listing);
    }
  }
  const runSweep = (overrideNowMs = null) =>
    runExpirySweepCycle({ heap, repo, clock, overrideNowMs });

  return {
    scheduleLock: (listing) => pushListingToHeap(heap, listing),
    runSweep,
    start: () => startSweeperTimer(stateRef, runSweep, sweepIntervalMs),
    stop: () => clearInterval(stateRef.timer) || (stateRef.timer = null),
    heapSize: () => heap.size(),
  };
}
