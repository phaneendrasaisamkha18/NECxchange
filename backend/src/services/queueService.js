/**
 * @file Serialized FIFO queue management service (request join, cancel, #1 accept, no-show release).
 * @description Delegates handover and join/lock primitives cleanly under modular function caps.
 * @module @necxchange/backend/services/queueService
 */

import { sortAndRenumberQueue } from '@necxchange/shared';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { generateSecureOtp } from '../utils/timingSafe.js';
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
      ? `Seller released #1 no-show; lock advanced to #2 (${promoted.buyerRegId}).`
      : 'Seller released #1 no-show; listing reopened to Available.',
    createdAt: nowIso,
  });
  return { listing: sanitizeListingForViewer(listing, actor.id), promoted };
}

function buildHandoverServiceMethods(deps) {
  const { repo, clock, sweeper } = deps;
  const runInspect = (ctx, actor, id) =>
    handleInspectionMutation({ ...ctx, actor, listingId: id, nowIso: clock.nowIso() });
  const runSend = (ctx, actor, id) =>
    handleSendOtpMutation({ ...ctx, actor, listingId: id, otp: generateSecureOtp(), clock });
  const runVerify = (ctx, actor, args) =>
    handleVerifyOtpMutation({ ...ctx, actor, ...args, clock, sweeper });
  return {
    submitInspection: (actor, { listingId }) =>
      repo.mutate((ctx) => runInspect(ctx, actor, listingId), ['listings']),
    sendOtp: (actor, { listingId }) =>
      repo.mutate((ctx) => runSend(ctx, actor, listingId), ['listings']),
    verifyOtp: (actor, params) =>
      repo.mutate((ctx) => runVerify(ctx, actor, params), ['listings', 'stats']),
  };
}

function executeAcceptRequest(deps, { state, indexes }, actor, params) {
  const { listing, targetReq } = assertAcceptPreconditions(state, indexes, actor, params);
  recordLockedHandoverState({ state, listing, targetReq, actor, nowIso: deps.clock.nowIso() });
  deps.sweeper.scheduleLock(listing);
  return { listing: sanitizeListingForViewer(listing, actor.id) };
}

/**
 * Create a thread-safe queue and handover service backed by serialized repo mutations and sweeper.
 *
 * @param {{ repo: object, clock: object, sweeper: object }} deps - Service dependencies.
 * @returns {object} Queue and handover service methods.
 */
export function createQueueService(deps) {
  const { repo, clock, sweeper } = deps;
  const runJoin = (ctx, actor, args) => handleJoinQueueMutation({ ...ctx, actor, ...args, clock });
  const runCancel = (ctx, actor, args) =>
    handleCancelMutation({ ...ctx, actor, ...args, nowIso: clock.nowIso(), sweeper });
  const runReject = (ctx, actor, args) =>
    handleRejectNoShowMutation({ ...ctx, actor, ...args, nowIso: clock.nowIso(), sweeper });
  return {
    requestItem: (actor, args) =>
      repo.mutate((ctx) => runJoin(ctx, actor, args), ['listings', 'stats']),
    cancelRequest: (actor, args) =>
      repo.mutate((ctx) => runCancel(ctx, actor, args), ['listings', 'stats']),
    acceptRequest: (actor, args) =>
      repo.mutate((ctx) => executeAcceptRequest(deps, ctx, actor, args), ['listings', 'stats']),
    rejectNoShow: (actor, args) =>
      repo.mutate((ctx) => runReject(ctx, actor, args), ['listings', 'stats']),
    ...buildHandoverServiceMethods(deps),
  };
}
