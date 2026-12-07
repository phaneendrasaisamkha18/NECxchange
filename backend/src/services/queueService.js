/**
 * @file Serialized FIFO queue management service (request join, cancel, #1 accept, no-show release).
 * @description Delegates inspection & OTP verification to `handoverService` for clean separation.
 * @module @necxchange/backend/services/queueService
 */

import { emptyInspection, sortAndRenumberQueue, validateRequestEligibility } from '@necxchange/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { generateEntityId, generateSecureOtp } from '../utils/timingSafe.js';
import { handleInspectionMutation, handleSendOtpMutation, handleVerifyOtpMutation } from './handoverService.js';
import { advanceQueueOrReopenListing, appendAuditEvent, appendNotification } from './queueMutations.js';
import { sanitizeListingForViewer } from './serializers.js';

function assertRequestEligibility(ctx) {
  const check = validateRequestEligibility(ctx);
  if (!check.ok) {
    const restricted =
      check.error.includes('Gender portal') || check.error.includes('Suspended') || check.error.includes('blocked');
    throw restricted ? new ForbiddenError(check.error) : new ValidationError(check.error);
  }
  return check;
}

function recordLockedHandoverState(ctx) {
  const { state, listing, targetReq, actor, nowIso } = ctx;
  Object.assign(targetReq, { status: 'locked', updatedAt: nowIso });
  Object.assign(listing, {
    status: 'Fixed/Locked',
    lockedRequestId: targetReq.id,
    lockedBuyerId: targetReq.buyerId,
    lockedAt: nowIso,
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    inspection: emptyInspection(),
  });
  sortAndRenumberQueue(state.requests, listing.id);
  appendNotification(state, { userId: targetReq.buyerId, type: 'queue', title: 'Item Fixed to You (#1)', message: `${listing.sellerName} accepted your request for ${listing.itemName}. Confirm inspection before sharing OTP.`, listingId: listing.id, createdAt: nowIso });
  appendAuditEvent(state, { eventType: 'QUEUE_LOCKED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: targetReq.buyerRegId, note: `Seller accepted #1 (${targetReq.buyerName}) and locked item (48h handover window started).`, createdAt: nowIso });
}

function buildQueueRequestRecord(freshActor, listing, check, nowIso) {
  return {
    id: generateEntityId('req'),
    listingId: listing.id,
    buyerId: freshActor.id,
    buyerRegId: freshActor.regId,
    buyerHallTicket: freshActor.hallTicketNo || '',
    buyerName: freshActor.fullName,
    buyerGender: freshActor.gender,
    buyerYear: freshActor.year,
    buyerBranch: freshActor.branch,
    verificationIdUsed: check.cleanVerId,
    position: check.activeQueueCount + 1,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function handleJoinQueueMutation(ctx) {
  const { state, indexes, actor, listingId, verificationId, clock } = ctx;
  const nowIso = clock.nowIso();
  const freshActor = indexes.usersById.get(actor.id);
  const listing = indexes.listingsById.get(listingId);
  const check = assertRequestEligibility({ actor: freshActor, listing, requests: state.requests, verificationId, nowMs: clock.nowMs() });
  const newReq = buildQueueRequestRecord(freshActor, listing, check, nowIso);
  state.requests.push(newReq);
  sortAndRenumberQueue(state.requests, listing.id);
  appendNotification(state, { userId: listing.sellerId, type: 'queue', title: `New Queue Request (#${newReq.position})`, message: `${freshActor.fullName} (${freshActor.year} Yr ${freshActor.branch}) requested ${listing.itemName}.`, listingId: listing.id, createdAt: nowIso });
  appendAuditEvent(state, { eventType: 'QUEUE_JOINED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: freshActor.regId, targetRegId: listing.sellerRegId, note: `${freshActor.fullName} joined queue rank #${newReq.position}.`, createdAt: nowIso });
  return { request: newReq, listing: sanitizeListingForViewer(listing, freshActor.id) };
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
  if (!targetReq || targetReq.listingId !== listingId || targetReq.buyerId !== actor.id || !listing) {
    throw new NotFoundError('Queue request or listing not found.');
  }
  const { wasLocked, promoted } = resolveAfterCancel(state, listing, targetReq, ctx);
  appendAuditEvent(state, {
    eventType: 'REQUEST_CANCELLED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: promoted ? promoted.buyerRegId : listing.sellerRegId,
    note: wasLocked ? 'Locked buyer #1 cancelled; queue updated.' : 'Buyer cancelled queue request.',
    createdAt: ctx.nowIso,
  });
  return { listing: sanitizeListingForViewer(listing, actor.id) };
}

function assertListingAcceptReady(listing, actor) {
  if (!listing) {
    throw new NotFoundError('Listing not found.');
  }
  if (listing.sellerId !== actor.id) {
    throw new ForbiddenError('Only the listing seller can accept requests.');
  }
  if (listing.status !== 'Available') {
    throw new ConflictError(`Listing is already ${listing.status}.`);
  }
}

function assertAcceptPreconditions(state, indexes, actor, params) {
  const listing = indexes.listingsById.get(params.listingId);
  assertListingAcceptReady(listing, actor);
  const targetReq = indexes.requestsById.get(params.requestId);
  if (!targetReq || targetReq.listingId !== listing.id || targetReq.status !== 'pending') {
    throw new ValidationError('Queue request is no longer pending.');
  }
  const ordered = sortAndRenumberQueue(state.requests, listing.id);
  if (!ordered[0] || ordered[0].id !== targetReq.id) {
    throw new ConflictError('Strict FIFO rule: you must accept buyer #1 first.');
  }
  return { listing, targetReq };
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
  appendAuditEvent(state, { eventType: 'NO_SHOW_RELEASED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: targetReq.buyerRegId, note: promoted ? `Seller released #1 no-show; lock advanced to #2 (${promoted.buyerRegId}).` : 'Seller released #1 no-show; listing reopened to Available.', createdAt: nowIso });
  return { listing: sanitizeListingForViewer(listing, actor.id), promoted };
}

/**
 * Create a thread-safe queue and handover service backed by serialized repo mutations and sweeper.
 *
 * @param {{ repo: object, clock: object, sweeper: object }} deps - Service dependencies.
 * @returns {object} Queue and handover service methods.
 */
export function createQueueService(deps) {
  return {
    requestItem: (actor, { listingId, verificationId }) => deps.repo.mutate((ctx) => handleJoinQueueMutation({ ...ctx, actor, listingId, verificationId, clock: deps.clock }), ['listings', 'stats']),
    cancelRequest: (actor, params) => deps.repo.mutate((ctx) => handleCancelMutation({ ...ctx, actor, ...params, nowIso: deps.clock.nowIso(), sweeper: deps.sweeper }), ['listings', 'stats']),
    acceptRequest: (actor, params) => deps.repo.mutate(({ state, indexes }) => {
      const { listing, targetReq } = assertAcceptPreconditions(state, indexes, actor, params);
      recordLockedHandoverState({ state, listing, targetReq, actor, nowIso: deps.clock.nowIso() });
      deps.sweeper.scheduleLock(listing);
      return { listing: sanitizeListingForViewer(listing, actor.id) };
    }, ['listings', 'stats']),
    rejectNoShow: (actor, params) => deps.repo.mutate((ctx) => handleRejectNoShowMutation({ ...ctx, actor, ...params, nowIso: deps.clock.nowIso(), sweeper: deps.sweeper }), ['listings', 'stats']),
    submitInspection: (actor, { listingId }) => deps.repo.mutate((ctx) => handleInspectionMutation({ ...ctx, actor, listingId, nowIso: deps.clock.nowIso() }), ['listings']),
    sendOtp: (actor, { listingId }) => deps.repo.mutate((ctx) => handleSendOtpMutation({ ...ctx, actor, listingId, otp: generateSecureOtp(), clock: deps.clock }), ['listings']),
    verifyOtp: (actor, { listingId, otp }) => deps.repo.mutate((ctx) => handleVerifyOtpMutation({ ...ctx, actor, listingId, otp, clock: deps.clock, sweeper: deps.sweeper }), ['listings', 'stats']),
  };
}
