/**
 * @file Listing image payload projection and >100 KB list-response offloading helpers.
 * @description Keeps `listingService.js` modular and serves ETag-protected private listing photos.
 * @module @necxchange/backend/services/listingImageService
 */

import crypto from 'node:crypto';
import {
  DEFAULT_LIST_PAGE_SIZE,
  isBuyerInspectionComplete,
  isLockExpired,
  MAX_LIST_PAGE_SIZE,
} from '@necxchange/shared';
import { LIST_IMAGE_PAGE_CAP_BYTES } from '../config/constants.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';

const ETAG_DIGEST_CHARS = 16;

function collectExpiredIds(candidates, indexes, nowMs) {
  const dueIds = [];
  for (const item of candidates) {
    const reqId = item?.lockedRequestId;
    const lockedReq = reqId ? indexes.requestsById.get(reqId) : null;
    if (isLockExpired(item, lockedReq, nowMs)) {
      dueIds.push(item.id);
    }
  }
  return dueIds;
}

/**
 * Reconcile overdue 48-hour locks lazily for candidate listings touched on read paths.
 *
 * @param {object} deps - Service dependencies (`sweeper`, `repo`, `clock`).
 * @param {Array<object>} candidates - Candidate listings.
 * @returns {Promise<boolean>} True when reconciliation ran.
 */
export async function reconcileExpiredInSlice(deps, candidates) {
  if (!deps.sweeper || candidates.length === 0) {
    return false;
  }
  const { indexes } = deps.repo.snapshot();
  const dueIds = collectExpiredIds(candidates, indexes, deps.clock.nowMs());
  if (dueIds.length === 0) {
    return false;
  }
  await deps.sweeper.reconcileExpiredForListings(dueIds);
  return true;
}

/**
 * Compute bounded cursor pagination slice over sorted listing IDs.
 *
 * @param {Array<string>} ids - Matching listing IDs.
 * @param {{ cursor?: string, limit?: number }} [query] - Cursor and page size inputs.
 * @returns {{ pageIds: Array<string>, limit: number, nextCursor: string|null, total: number }} Slice metadata.
 */
export function sliceCursorPage(ids, query = {}) {
  const limit = Math.min(
    Math.max(1, Number(query.limit || DEFAULT_LIST_PAGE_SIZE)),
    MAX_LIST_PAGE_SIZE
  );
  const startIdx = query.cursor ? Math.max(0, ids.indexOf(query.cursor) + 1) : 0;
  const pageIds = ids.slice(startIdx, startIdx + limit);
  const hasMore = startIdx + limit < ids.length;
  const nextCursor = hasMore && pageIds.length > 0 ? pageIds[pageIds.length - 1] : null;
  return { pageIds, limit, nextCursor, total: ids.length };
}

/**
 * Determine whether the current viewer may access portal-scoped private listing assets.
 *
 * @param {object} listing - Listing record.
 * @param {object|null} actor - Authenticated viewer or null.
 * @param {boolean} adminVerified - Faculty governance token active.
 * @returns {boolean} True when access is allowed.
 */
export function canOpenPortalListing(listing, actor, adminVerified) {
  if (adminVerified) {
    return true;
  }
  return Boolean(actor && actor.gender && listing.sellerGender === actor.gender);
}

/**
 * Replace inline base64 `photoDataUrl` fields with `/api/listings/:id/image` if serialized page exceeds 100 KB.
 *
 * @param {Array<object>} projectedItems - Viewer-sanitized listing slice.
 * @returns {Array<object>} Unmodified or offloaded listing slice.
 */
export function offloadHeavyImagesIfOversized(projectedItems) {
  const totalBytes = Buffer.byteLength(JSON.stringify(projectedItems), 'utf8');
  if (totalBytes <= LIST_IMAGE_PAGE_CAP_BYTES) {
    return projectedItems;
  }
  return projectedItems.map((item) =>
    item.photoDataUrl ? { ...item, photoDataUrl: `/api/listings/${item.id}/image` } : item
  );
}

/**
 * Retrieve raw data-URL image and strong ETag for a portal-authorized listing.
 *
 * @param {object} deps - Service dependencies.
 * @param {{ listingId: string, actor: object|null, adminVerified: boolean }} opts - Access context.
 * @returns {{ photoDataUrl: string, etag: string }} Encoded image and ETag.
 * @throws {NotFoundError|ForbiddenError} When listing image is missing or outside caller portal.
 */
export function fetchListingImagePayload(deps, { listingId, actor, adminVerified }) {
  const listing = deps.repo.snapshot().indexes.listingsById.get(listingId);
  if (!listing || listing.status === 'Removed' || !listing.photoDataUrl) {
    throw new NotFoundError('Listing image not found.');
  }
  if (!canOpenPortalListing(listing, actor, adminVerified)) {
    throw new ForbiddenError('Gender portal restriction: image inaccessible.');
  }
  const digest = crypto
    .createHash('sha256')
    .update(listing.photoDataUrl)
    .digest('hex')
    .slice(0, ETAG_DIGEST_CHARS);
  return { photoDataUrl: listing.photoDataUrl, etag: `"${digest}"` };
}

function hasActiveBuyerOtp(listing, actorId, nowMs) {
  if (!listing || listing.status !== 'Fixed/Locked' || listing.lockedBuyerId !== actorId) {
    return false;
  }
  if (!isBuyerInspectionComplete(listing.inspection)) {
    return false;
  }
  return Boolean(listing.otpExpiresAt && new Date(listing.otpExpiresAt).getTime() > nowMs);
}

function resolveNotificationText(item, listing, otpActive) {
  const label = listing ? listing.itemName : 'item';
  if (item.type === 'otp' && !otpActive) {
    return `Handover OTP notice for ${label} (no longer active).`;
  }
  return item.message;
}

/**
 * Project a student notification safely, hiding inactive/expired handover OTP codes.
 *
 * @param {object} item - Stored notification record.
 * @param {object} indexes - Repository secondary indexes.
 * @param {{ actorId: string, nowMs: number }} ctx - Viewer ID and epoch clock.
 * @returns {object} Notification projection safe for delivery.
 */
export function projectNotificationForActor(item, indexes, { actorId, nowMs }) {
  const listing = item.listingId ? indexes.listingsById.get(item.listingId) : null;
  const otpActive = hasActiveBuyerOtp(listing, actorId, nowMs);
  return {
    id: item.id,
    userId: item.userId,
    type: item.type,
    title: item.title,
    message: resolveNotificationText(item, listing, otpActive),
    listingId: item.listingId || null,
    otpCode: otpActive ? item.otpCode : null,
    read: Boolean(item.read),
    createdAt: item.createdAt,
  };
}

function matchesPriceAndSearch(item, maxPrice, searchTerm) {
  if (Number(maxPrice) > 0 && item.mode === 'Sell' && item.price > Number(maxPrice)) {
    return false;
  }
  if (!searchTerm) {
    return true;
  }
  const hay =
    `${item.itemName} ${item.description} ${item.sellerName} ${item.sellerBranch} ${item.category}`.toLowerCase();
  return hay.includes(searchTerm);
}

function matchesOption(actualValue, requestedValue) {
  if (!requestedValue || requestedValue === 'ALL' || requestedValue === 'all') {
    return true;
  }
  return actualValue === requestedValue;
}

const ACTIVE_STATUS_SET = new Set(['Available', 'Fixed/Locked']);
const PASS_ALL_STATUSES = new Set(['ALL', 'all']);

function isListingStatusAllowed(itemStatus, requestedStatus) {
  if (itemStatus === 'Removed') {
    return false;
  }
  if (!requestedStatus || requestedStatus === 'active') {
    return ACTIVE_STATUS_SET.has(itemStatus);
  }
  return PASS_ALL_STATUSES.has(requestedStatus) || itemStatus === requestedStatus;
}

/**
 * Filter listing records against portal branch, category, mode, status ceiling, and search term.
 *
 * @param {object} item - Candidate listing entity.
 * @param {object} filters - Normalized query filter criteria.
 * @returns {boolean} True when listing matches all criteria.
 */
export function matchesListingFilters(item, filters) {
  if (!isListingStatusAllowed(item.status, filters.status)) {
    return false;
  }
  if (!matchesOption(item.category, filters.category) || !matchesOption(item.mode, filters.mode)) {
    return false;
  }
  return matchesPriceAndSearch(item, filters.maxPrice, filters.searchTerm);
}

function compareCreatedAtIsoDesc(first, second) {
  if (second.createdAt === first.createdAt) {
    return 0;
  }
  return second.createdAt > first.createdAt ? 1 : -1;
}

/**
 * Filter and sort matching listing IDs newest-first using zero-allocation ISO timestamp order.
 *
 * @param {Array<object>} pool - Portal candidate listings.
 * @param {object} filters - Normalized query filters.
 * @param {string} searchTerm - Lowercase search string.
 * @returns {Array<string>} Sorted listing IDs.
 */
export function sortMatchedListingIds(pool, filters, searchTerm) {
  const filterOpts = { ...filters, searchTerm };
  const matched = pool.filter((item) => matchesListingFilters(item, filterOpts));
  matched.sort(compareCreatedAtIsoDesc);
  return matched.map((entry) => entry.id);
}
