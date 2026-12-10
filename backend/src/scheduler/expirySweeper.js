/**
 * @file Min-heap powered 48-hour lock timeout scheduler with bounded Mongo batching and boot catch-up sweep.
 * @description Reconciles expired item locks automatically with jittered intervals and clean teardown.
 * @module @necxchange/backend/scheduler/expirySweeper
 */

import crypto from 'node:crypto';
import { isLockExpired, LOCK_TIMEOUT_MS, MAX_SWEEP_BATCH } from '@necxchange/shared';
import { SWEEP_INTERVAL_MS, SWEEP_JITTER_MAX_MS } from '../config/constants.js';
import { createListingDeltaPatcher } from '../db/incrementalIndexes.js';
import { expireSingleListingLock } from './expiryLockRelease.js';
import { createMinHeap } from './minHeap.js';

function collectDueIdsFromHeap(heap, nowMs) {
  const dueIds = [];
  const seen = new Set();
  while (dueIds.length < MAX_SWEEP_BATCH && heap.peek() && heap.peek().expiresAtMs <= nowMs) {
    const popped = heap.pop();
    if (!seen.has(popped.id)) {
      seen.add(popped.id);
      dueIds.push(popped.id);
    }
  }
  return dueIds;
}

function resolveListingExpiryMs(listing) {
  if (listing?.lockExpiresAt) {
    return new Date(listing.lockExpiresAt).getTime();
  }
  if (listing?.lockedAt) {
    return new Date(listing.lockedAt).getTime() + LOCK_TIMEOUT_MS;
  }
  return null;
}

function pushListingToHeap(heap, listing) {
  const expiresAtMs = resolveListingExpiryMs(listing);
  if (expiresAtMs && !Number.isNaN(expiresAtMs)) {
    heap.push({ id: listing.id, kind: 'lock', expiresAtMs });
  }
}

const LOCK_PATCH_KEYS = Object.freeze([
  'status',
  'lockedRequestId',
  'lockedBuyerId',
  'lockedAt',
  'lockExpiresAt',
  'otpCode',
  'otpExpiresAt',
  'otpAttempts',
  'inspection',
]);

function buildListingPatch(listing) {
  const fields = Object.fromEntries(
    LOCK_PATCH_KEYS.map((key) => [key, Reflect.get(listing, key) ?? null])
  );
  return { id: listing.id, fields };
}

function processExpiredCandidates(ctx, heap) {
  const updates = [];
  for (const listingId of ctx.candidateIds) {
    const listing = ctx.indexes.listingsById.get(listingId);
    const lockedReq = listing ? ctx.indexes.requestsById.get(listing.lockedRequestId) : null;
    if (!isLockExpired(listing, lockedReq, ctx.nowMs)) {
      continue;
    }
    const promoted = expireSingleListingLock(ctx.state, ctx.indexes, listing, ctx.nowIso);
    updates.push(buildListingPatch(listing));
    if (promoted) {
      pushListingToHeap(heap, listing);
    }
  }
  return updates;
}

function hasExpiredEntry(list, nowMs) {
  return (
    Array.isArray(list) && list.some((entry) => new Date(entry.expiresAt || 0).getTime() <= nowMs)
  );
}

function pruneExpiredSecurityEntries(state, nowMs) {
  const keepActive = (entry) => new Date(entry.expiresAt || 0).getTime() > nowMs;
  const revocations = state.tokenRevocations || [];
  const lockouts = state.authLockouts || [];
  const nextRev = revocations.filter(keepActive);
  const nextLocks = lockouts.filter(keepActive);
  const pruned = revocations.length - nextRev.length + (lockouts.length - nextLocks.length);
  if (pruned > 0) {
    Object.assign(state, { tokenRevocations: nextRev, authLockouts: nextLocks });
  }
  return pruned;
}

async function runSweepBatch({ heap, repo, candidateIds, nowMs }) {
  const { state } = repo.snapshot();
  const needsSecurityPrune =
    hasExpiredEntry(state.tokenRevocations, nowMs) || hasExpiredEntry(state.authLockouts, nowMs);
  if (candidateIds.length === 0 && !needsSecurityPrune) {
    return { released: 0, prunedSecurity: 0 };
  }
  const nowIso = new Date(nowMs).toISOString();
  let updates = [];
  let prunedSecurity = 0;
  await repo.mutate(
    ({ state: mutable, indexes }) => {
      updates = processExpiredCandidates(
        { state: mutable, indexes, candidateIds, nowMs, nowIso },
        heap
      );
      prunedSecurity = pruneExpiredSecurityEntries(mutable, nowMs);
      return updates.length;
    },
    ['listings', 'stats'],
    async (atomic, holder) => {
      if (updates.length > 0) {
        await atomic.bulkExpireListings(updates, nowIso);
        await atomic.reconcileCounters(holder.state.users, holder.state.requests);
      }
    },
    createListingDeltaPatcher(candidateIds)
  );
  return { released: updates.length, prunedSecurity };
}

function scheduleNextTick(ctx) {
  if (!ctx.stateRef.active) {
    return;
  }
  const delayMs = ctx.sweepIntervalMs + ctx.jitterFn();
  ctx.stateRef.timer = setTimeout(async () => {
    await ctx.runSweep();
    scheduleNextTick(ctx);
  }, delayMs);
  if (typeof ctx.stateRef.timer.unref === 'function') {
    ctx.stateRef.timer.unref();
  }
}

function rebuildHeapFromRepo(heap, repo) {
  for (const listing of repo.snapshot().state.listings) {
    if (listing.status === 'Fixed/Locked') {
      pushListingToHeap(heap, listing);
    }
  }
}

function collectActiveLockedIds(repo) {
  return repo
    .snapshot()
    .state.listings.filter((item) => item.status === 'Fixed/Locked')
    .map((item) => item.id)
    .slice(0, MAX_SWEEP_BATCH);
}

function buildSweeperController({ heap, repo, clock, stateRef, sweepIntervalMs, jitterFn }) {
  const runSweep = (overrideNowMs = null) => {
    const nowMs = overrideNowMs ?? clock.nowMs();
    return runSweepBatch({ heap, repo, candidateIds: collectDueIdsFromHeap(heap, nowMs), nowMs });
  };
  return {
    scheduleLock: (listing) => pushListingToHeap(heap, listing),
    runSweep,
    runCatchUpSweep: () =>
      runSweepBatch({
        heap,
        repo,
        candidateIds: collectActiveLockedIds(repo),
        nowMs: clock.nowMs(),
      }),
    reconcileExpiredForListings: (listingIds) =>
      runSweepBatch({ heap, repo, candidateIds: listingIds, nowMs: clock.nowMs() }),
    start: () => {
      stateRef.active = true;
      scheduleNextTick({ stateRef, sweepIntervalMs, jitterFn, runSweep });
    },
    stop: () => {
      stateRef.active = false;
      clearTimeout(stateRef.timer);
      stateRef.timer = null;
    },
    heapSize: () => heap.size(),
  };
}

/**
 * Create a min-heap backed background expiry sweeper with boot catch-up, lazy read reconcile, and Mongo batching.
 *
 * @param {{ repo: object, clock: { nowMs: () => number }, sweepIntervalMs?: number, jitterFn?: () => number }} options - Sweeper configuration.
 * @returns {object} Sweeper controller.
 */
export function createExpirySweeper({
  repo,
  clock,
  sweepIntervalMs = SWEEP_INTERVAL_MS,
  jitterFn = () => crypto.randomInt(0, SWEEP_JITTER_MAX_MS),
}) {
  const heap = createMinHeap();
  const stateRef = { timer: null, active: false };
  rebuildHeapFromRepo(heap, repo);
  return buildSweeperController({ heap, repo, clock, stateRef, sweepIntervalMs, jitterFn });
}
