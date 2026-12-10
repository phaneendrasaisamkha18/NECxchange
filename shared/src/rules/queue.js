/**
 * @file Pure FIFO queue rules, verification ID checks, inspection templates, and 48-hour expiry calculations.
 * @description Framework-free deterministic queue logic usable in both Node backend services and browser fallback.
 * @module @necxchange/shared/rules/queue
 */

import { LOCK_TIMEOUT_MS, MAX_ACTIVE_REQUESTS } from '../constants.js';
import { getSystemNowMs } from '../clock.js';
import { normalizeHallTicket } from '../format.js';

/**
 * Create a clean dual-party 3-point handover inspection checklist object.
 *
 * @returns {{ seller: object, buyer: object }} Fresh inspection checklist.
 */
export function emptyInspection() {
  return {
    seller: { matchesPhoto: false, working: false, noDamage: false, confirmedAt: null },
    buyer: { matchesPhoto: false, working: false, noDamage: false, confirmedAt: null },
  };
}

/**
 * Check whether one party (`seller` or `buyer`) has completed all 3 inspection ticks with timestamp.
 *
 * @param {object|null|undefined} side - Seller or buyer inspection block.
 * @returns {boolean} True when all 3 items and `confirmedAt` are present.
 */
export function isInspectionSideComplete(side) {
  return Boolean(side && side.matchesPhoto && side.working && side.noDamage && side.confirmedAt);
}

/**
 * Check whether the locked buyer has completed the 3-point physical inspection checklist.
 *
 * @param {object|null|undefined} inspection - Inspection object on listing.
 * @returns {boolean} True when the buyer confirmed all 3 points.
 */
export function isBuyerInspectionComplete(inspection) {
  return Boolean(inspection && isInspectionSideComplete(inspection.buyer));
}

/**
 * Check whether required physical inspection checks are complete (buyer-only in current governance).
 *
 * @param {object|null|undefined} inspection - Inspection object on listing.
 * @returns {boolean} True when required buyer inspection checks are confirmed.
 */
export function isBothInspectionsComplete(inspection) {
  return isBuyerInspectionComplete(inspection);
}

function checkActorAccountFlags(actor, nowMs) {
  if (actor.suspendedUntil && new Date(actor.suspendedUntil).getTime() > nowMs) {
    return 'Suspended accounts cannot request items.';
  }
  if (actor.requestBlockedUntil && new Date(actor.requestBlockedUntil).getTime() > nowMs) {
    return `Requesting is blocked until ${actor.requestBlockedUntil} due to 3 failed OTP handover attempts.`;
  }
  return null;
}

function checkListingVisibilityForBuyer(actor, listing) {
  if (!listing || listing.status === 'Removed') {
    return 'Listing not found.';
  }
  if (listing.sellerGender !== actor.gender) {
    return `Gender portal restriction: you can only request ${actor.gender} portal listings.`;
  }
  if (listing.sellerId === actor.id) {
    return 'You cannot request your own listing.';
  }
  if (listing.status !== 'Available') {
    return `This item is currently ${listing.status} and cannot accept new requests.`;
  }
  return null;
}

function emptyIdPrompt(actor) {
  return actor.year === '1st'
    ? 'Enter your Registration ID to confirm your request.'
    : 'Enter your Registration ID or Hall Ticket No. to confirm your request.';
}

function mismatchIdPrompt(actor) {
  const expected = actor.hallTicketNo
    ? `your Registration ID (${actor.regId}) or Hall Ticket No. (${actor.hallTicketNo}).`
    : `your Registration ID (${actor.regId}).`;
  return `Verification ID must match ${expected}`;
}

function matchesActorVerificationId(actor, cleanVerId) {
  if (cleanVerId === actor.regId) {
    return true;
  }
  return Boolean(actor.hallTicketNo) && cleanVerId === actor.hallTicketNo;
}

function validateVerificationIdForYear(actor, verificationId) {
  const cleanVerId = normalizeHallTicket(verificationId);
  if (!cleanVerId) {
    return { error: emptyIdPrompt(actor), cleanVerId: '' };
  }
  if (actor.year === '1st' && cleanVerId !== actor.regId) {
    return {
      error: `1st-year buyers must verify with their Registration ID (${actor.regId}).`,
      cleanVerId,
    };
  }
  if (!matchesActorVerificationId(actor, cleanVerId)) {
    return { error: mismatchIdPrompt(actor), cleanVerId };
  }
  return { error: null, cleanVerId };
}

function validateBuyerQueueCapacity(actor, listing, requests) {
  const activeBuyerRequests = requests.filter(
    (req) => req.buyerId === actor.id && (req.status === 'pending' || req.status === 'locked')
  );
  if (activeBuyerRequests.some((req) => req.listingId === listing.id)) {
    return 'You already have an active spot in this queue.';
  }
  if (activeBuyerRequests.length >= MAX_ACTIVE_REQUESTS) {
    return `Maximum ${MAX_ACTIVE_REQUESTS} active (pending or locked) requests allowed at a time. Cancel or complete one first.`;
  }
  return null;
}

/**
 * Validate buyer eligibility, gender isolation, active queue cap, and year-aware verification ID.
 *
 * @param {{ actor: object, listing: object, requests: Array<object>, verificationId: string, nowMs?: number }} params - Context for rule validation.
 * @returns {{ ok: boolean, error: string|null, cleanVerId?: string, activeQueueCount?: number }} Validation result.
 */
export function validateRequestEligibility({
  actor,
  listing,
  requests,
  verificationId,
  nowMs = getSystemNowMs(),
}) {
  const blocker =
    checkActorAccountFlags(actor, nowMs) || checkListingVisibilityForBuyer(actor, listing);
  if (blocker) {
    return { ok: false, error: blocker };
  }
  const capacityError = validateBuyerQueueCapacity(actor, listing, requests);
  if (capacityError) {
    return { ok: false, error: capacityError };
  }
  const { error: idError, cleanVerId } = validateVerificationIdForYear(actor, verificationId);
  if (idError) {
    return { ok: false, error: idError };
  }
  const existingQueueLen = requests.filter(
    (req) => req.listingId === listing.id && (req.status === 'pending' || req.status === 'locked')
  ).length;

  return { ok: true, error: null, cleanVerId, activeQueueCount: existingQueueLen };
}

/**
 * Recompute 1-based FIFO queue ranks for a listing, placing any locked buyer first.
 *
 * @param {Array<object>} requests - Full requests array to update in place.
 * @param {string} listingId - Target listing ID.
 * @returns {Array<object>} Ordered active requests for the listing.
 */
export function sortAndRenumberQueue(requests, listingId) {
  const active = requests
    .filter(
      (req) => req.listingId === listingId && (req.status === 'pending' || req.status === 'locked')
    )
    .sort((first, second) => {
      if (first.status === 'locked' && second.status !== 'locked') {
        return -1;
      }
      if (second.status === 'locked' && first.status !== 'locked') {
        return 1;
      }
      return new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime();
    });

  active.forEach((req, idx) => {
    req.position = idx + 1;
  });
  return active;
}

function isActivelyLockedListing(listing) {
  return Boolean(listing && listing.status === 'Fixed/Locked' && listing.lockedRequestId);
}

function resolveLockAnchorTimestamp(listing, lockedReq) {
  if (!isActivelyLockedListing(listing)) {
    return null;
  }
  const reqFallback = lockedReq ? lockedReq.updatedAt : null;
  return listing.lockedAt || reqFallback || listing.createdAt || null;
}

/**
 * Determine whether a locked listing has crossed the 48-hour handover timeout ceiling.
 *
 * @param {object} listing - Listing record.
 * @param {object|null|undefined} lockedReq - Currently locked request record.
 * @param {number} [nowMs=getSystemNowMs()] - Current epoch milliseconds.
 * @returns {boolean} True when locked duration is >= 48 hours.
 */
export function isLockExpired(listing, lockedReq, nowMs = getSystemNowMs()) {
  if (!isActivelyLockedListing(listing)) {
    return false;
  }
  if (listing.lockExpiresAt) {
    const expMs = new Date(listing.lockExpiresAt).getTime();
    return !Number.isNaN(expMs) && nowMs >= expMs;
  }
  const anchor = resolveLockAnchorTimestamp(listing, lockedReq);
  if (!anchor) {
    return false;
  }
  const elapsedMs = nowMs - new Date(anchor).getTime();
  return !Number.isNaN(elapsedMs) && elapsedMs >= LOCK_TIMEOUT_MS;
}
