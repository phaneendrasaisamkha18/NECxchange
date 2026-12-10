/**
 * @file Serialized FIFO queue, atomic Mongo counter/lock enforcement, lazy expiry check, and OTP handover service.
 * @description Coordinates queue join/cancel/accept/no-show, handover inspection/OTP, and Mongo atomic primitives.
 * @module @necxchange/backend/services/queueService
 */

import { isLockExpired, MAX_ACTIVE_REQUESTS, sortAndRenumberQueue } from '@necxchange/shared';
import { OTP_LOCKOUT_THRESHOLD } from '../config/constants.js';
import { createListingDeltaPatcher, patchRequestJoinIndexes } from '../db/incrementalIndexes.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { generateSecureOtp } from '../utils/timingSafe.js';
import { assertNotLockedOut, clearAuthFailures, recordAuthFailure } from './authLockoutService.js';
import {
  handleInspectionMutation,
  handleSendOtpMutation,
  handleVerifyOtpMutation,
} from './handoverService.js';
import {
  assertAcceptPreconditions,
  handleJoinQueueMutation,
  recordLockedHandoverState,
} from './queueJoinAndLock.js';
import { advanceQueueOrReopenListing, appendAuditEvent } from './queueMutations.js';
import { sanitizeListingForViewer } from './serializers.js';

async function reconcileExpiredIfDue({ repo, clock, sweeper, listingId }) {
  if (!sweeper || !listingId) {
    return;
  }
  const { indexes } = repo.snapshot();
  const listing = indexes.listingsById.get(listingId);
  const lockedReq = listing ? indexes.requestsById.get(listing.lockedRequestId) : null;
  if (isLockExpired(listing, lockedReq, clock.nowMs())) {
    await sweeper.reconcileExpiredForListings([listingId]);
  }
}

function resolveAfterCancel(state, listing, targetReq, ctx) {
  const wasLocked = listing.lockedRequestId === targetReq.id;
  Object.assign(targetReq, { status: 'cancelled', updatedAt: ctx.nowIso });
  const promoted = wasLocked ? advanceQueueOrReopenListing(state, listing, ctx.nowIso) : null;
  if (promoted) {
    ctx.sweeper.scheduleLock(listing);
  } else {
    sortAndRenumberQueue(state.requests, listing.id);
  }
  return { wasLocked, promoted };
}

function handleCancelMutation(ctx) {
  const { state, indexes, actor, listingId, requestId } = ctx;
  const targetReq = indexes.requestsById.get(requestId);
  const listing = indexes.listingsById.get(listingId);
  if (
    !targetReq ||
    targetReq.listingId !== listingId ||
    targetReq.buyerId !== actor.id ||
    !listing
  ) {
    throw new NotFoundError('Queue request or listing not found.');
  }
  const { wasLocked, promoted } = resolveAfterCancel(state, listing, targetReq, ctx);
  appendAuditEvent(state, {
    eventType: 'REQUEST_CANCELLED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: promoted ? promoted.buyerRegId : listing.sellerRegId,
    note: wasLocked
      ? 'Locked buyer #1 cancelled; queue updated.'
      : 'Buyer cancelled queue request.',
    createdAt: ctx.nowIso,
  });
  return { listing: sanitizeListingForViewer(listing, actor.id) };
}

function assertNoShowOwnership(listing, targetReq, actor, listingId) {
  if (!listing || !targetReq || targetReq.listingId !== listingId) {
    throw new NotFoundError('Locked request not found.');
  }
  if (listing.sellerId !== actor.id) {
    throw new ForbiddenError('Only the seller can release a locked buyer.');
  }
  if (listing.lockedRequestId !== targetReq.id) {
    throw new ConflictError('Only the currently locked #1 buyer can be released.');
  }
}

function handleRejectNoShowMutation(ctx) {
  const { state, indexes, actor, listingId, requestId, nowIso, sweeper } = ctx;
  const listing = indexes.listingsById.get(listingId);
  const targetReq = indexes.requestsById.get(requestId);
  assertNoShowOwnership(listing, targetReq, actor, listingId);
  Object.assign(targetReq, { status: 'rejected', updatedAt: nowIso });
  const promoted = advanceQueueOrReopenListing(state, listing, nowIso);
  if (promoted) {
    sweeper.scheduleLock(listing);
  }
  appendAuditEvent(state, {
    eventType: 'NO_SHOW_RELEASED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: targetReq.buyerRegId,
    note: promoted
      ? `Seller released #1 no-show; lock moved to #2 (${promoted.buyerRegId}).`
      : 'Seller released #1 no-show; listing reopened to Available.',
    createdAt: nowIso,
  });
  return { listing: sanitizeListingForViewer(listing, actor.id), promoted };
}

async function syncAtomicCounters(atomic, holder) {
  await atomic.reconcileCounters(holder.state.users, holder.state.requests);
}

async function executeVerifyWithLockout(deps, actor, params, clientIp = 'unknown') {
  const { repo, clock, sweeper } = deps;
  const lockKey = `otp:${params.listingId}:${actor.id}:${clientIp}`;
  assertNotLockedOut(deps, lockKey);
  await reconcileExpiredIfDue({ repo, clock, sweeper, listingId: params.listingId });
  try {
    const res = await repo.mutate(
      (ctx) => handleVerifyOtpMutation({ ...ctx, actor, ...params, clock, sweeper }),
      ['listings', 'stats'],
      syncAtomicCounters,
      createListingDeltaPatcher([params.listingId])
    );
    if (res?.outcome === 'retry_error') {
      throw new ValidationError(res.message, res.details);
    }
    await clearAuthFailures(deps, lockKey);
    return res;
  } catch (err) {
    await recordAuthFailure(deps, { key: lockKey, threshold: OTP_LOCKOUT_THRESHOLD });
    throw err;
  }
}

function buildHandoverMethods(deps) {
  const { repo, clock, sweeper } = deps;
  const runInspect = (ctx, actor, id) =>
    handleInspectionMutation({ ...ctx, actor, listingId: id, nowIso: clock.nowIso() });
  const runSend = (ctx, actor, id) =>
    handleSendOtpMutation({ ...ctx, actor, listingId: id, otp: generateSecureOtp(), clock });
  return {
    submitInspection: async (actor, { listingId }) => {
      await reconcileExpiredIfDue({ repo, clock, sweeper, listingId });
      return repo.mutate(
        (ctx) => runInspect(ctx, actor, listingId),
        ['listings'],
        null,
        createListingDeltaPatcher([listingId])
      );
    },
    sendOtp: async (actor, { listingId }) => {
      await reconcileExpiredIfDue({ repo, clock, sweeper, listingId });
      return repo.mutate(
        (ctx) => runSend(ctx, actor, listingId),
        ['listings'],
        null,
        createListingDeltaPatcher([listingId])
      );
    },
    verifyOtp: (actor, params, clientIp) => executeVerifyWithLockout(deps, actor, params, clientIp),
  };
}

async function executeJoinWithAtomicSlot(deps, actor, args) {
  const { repo, clock, sweeper } = deps;
  await reconcileExpiredIfDue({ repo, clock, sweeper, listingId: args.listingId });
  if (repo.atomic) {
    const claimed = await repo.atomic.claimBuyerSlot(actor.id, MAX_ACTIVE_REQUESTS);
    if (!claimed) {
      throw new ConflictError(
        `Queue limit reached: maximum ${MAX_ACTIVE_REQUESTS} active item requests allowed per student.`
      );
    }
  }
  try {
    return await repo.mutate(
      (ctx) => handleJoinQueueMutation({ ...ctx, actor, ...args, clock }),
      ['listings', 'stats'],
      syncAtomicCounters,
      patchRequestJoinIndexes
    );
  } catch (err) {
    if (repo.atomic) {
      await repo.atomic.releaseBuyerSlot(actor.id);
    }
    throw err;
  }
}

function executeAcceptRequest(deps, { state, indexes }, actor, params) {
  const { listing, targetReq } = assertAcceptPreconditions(state, indexes, actor, params);
  recordLockedHandoverState({ state, listing, targetReq, actor, nowIso: deps.clock.nowIso() });
  deps.sweeper.scheduleLock(listing);
  return { listing: sanitizeListingForViewer(listing, actor.id) };
}

function runLockedMutation(deps, mutatorFn) {
  return async (actor, params) => {
    await reconcileExpiredIfDue({ ...deps, listingId: params.listingId });
    return deps.repo.mutate(
      (ctx) => mutatorFn(ctx, actor, params),
      ['listings', 'stats'],
      syncAtomicCounters,
      createListingDeltaPatcher([params.listingId])
    );
  };
}

/**
 * Create a thread-safe queue and handover service backed by serialized repo mutations, atomic Mongo counters, and sweeper.
 *
 * @param {{ repo: object, clock: object, sweeper: object }} deps - Service dependencies.
 * @returns {object} Queue and handover service methods.
 */
export function createQueueService(deps) {
  const { clock, sweeper } = deps;
  const runCancel = (ctx, actor, args) =>
    handleCancelMutation({ ...ctx, actor, ...args, nowIso: clock.nowIso(), sweeper });
  const runReject = (ctx, actor, args) =>
    handleRejectNoShowMutation({ ...ctx, actor, ...args, nowIso: clock.nowIso(), sweeper });
  return {
    requestItem: (actor, args) => executeJoinWithAtomicSlot(deps, actor, args),
    cancelRequest: runLockedMutation(deps, runCancel),
    acceptRequest: runLockedMutation(deps, (ctx, actor, args) =>
      executeAcceptRequest(deps, ctx, actor, args)
    ),
    rejectNoShow: runLockedMutation(deps, runReject),
    ...buildHandoverMethods(deps),
  };
}
