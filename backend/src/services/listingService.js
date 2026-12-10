/**
 * @file Listing creation, ID-only LRU+TTL caching, lazy lock expiry, pagination, and private ETag image endpoint service.
 * @description Ensures images never pollute cache entries, enforces O(1) portal queries, and reconciles overdue locks on read.
 * @module @necxchange/backend/services/listingService
 */

import { emptyInspection, inferCategoryTag, MAX_PRICE } from '@necxchange/shared';
import { CACHE_LISTINGS_TTL_MS } from '../config/constants.js';
import { AuthError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import { validateImageDataUrl } from '../utils/imageSignature.js';
import { sanitizeListingTextFields } from '../utils/sanitize.js';
import { generateEntityId } from '../utils/timingSafe.js';
import {
  canOpenPortalListing,
  fetchListingImagePayload,
  matchesListingFilters,
  offloadHeavyImagesIfOversized,
  projectNotificationForActor,
  reconcileExpiredInSlice,
  sliceCursorPage,
} from './listingImageService.js';
import {
  buildListingDetailProjection,
  buildStudentHistoryProjection,
} from './listingProjections.js';
import { sanitizeListingForViewer, sanitizeUser } from './serializers.js';

function buildSellerMeta(actor) {
  return {
    sellerId: actor.id,
    sellerRegId: actor.regId,
    sellerName: actor.fullName,
    sellerGender: actor.gender,
    sellerYear: actor.year,
    sellerBranch: actor.branch,
    sellerBlock: actor.block,
    sellerClassNo: actor.classNo,
    sellerSection: actor.section,
    sellerPhone: actor.phone,
  };
}

function buildNewListingRecord(actor, payload, clock) {
  const cleanText = sanitizeListingTextFields(payload);
  return {
    id: generateEntityId('lst'),
    ...buildSellerMeta(actor),
    itemName: cleanText.itemName,
    category: inferCategoryTag(cleanText.itemName, cleanText.description),
    description: cleanText.description,
    originalPrice: Math.round(Number(payload.originalPrice || 0)),
    price: payload.mode === 'Donate' ? 0 : Math.round(Number(payload.price || 0)),
    mode: payload.mode,
    usage: payload.usage,
    photoDataUrl: validateImageDataUrl(payload.photoDataUrl),
    meetUpSpot: payload.meetUpSpot,
    meetUpTime: payload.meetUpTime,
    status: 'Available',
    lockedRequestId: null,
    lockedBuyerId: null,
    lockedAt: null,
    lockExpiresAt: null,
    inspection: emptyInspection(),
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    completedAt: null,
    createdAt: clock.nowIso(),
  };
}

function applyFirstListingHallTicketLock(stateUser, payload) {
  if (!stateUser || stateUser.year === '1st') {
    return null;
  }
  if (!stateUser.hallTicketLocked && payload.hallTicketNo) {
    Object.assign(stateUser, { hallTicketNo: payload.hallTicketNo, hallTicketLocked: true });
    return sanitizeUser(stateUser);
  }
  return null;
}

async function createListingEntry(deps, actor, payload) {
  const created = buildNewListingRecord(actor, payload, deps.clock);
  let updatedUser = null;
  await deps.repo.mutate(
    ({ state, indexes }) => {
      const stateUser = indexes.usersById.get(actor.id);
      updatedUser = applyFirstListingHallTicketLock(stateUser, payload);
      state.listings.unshift(created);
      state.auditEvents.unshift({
        id: generateEntityId('aud'),
        eventType: 'LISTING_CREATED',
        listingId: created.id,
        listingTitle: created.itemName,
        actorRegId: actor.regId,
        targetRegId: created.category,
        note: `Listed under ${created.mode} (${created.category}) for ${actor.gender} portal.`,
        createdAt: created.createdAt,
      });
    },
    ['listings', 'stats']
  );
  return { listing: sanitizeListingForViewer(created, actor.id), user: updatedUser };
}

const resolveBranchKey = (filters) =>
  !filters.branch || filters.branch === 'ALL' || filters.branch === 'all' ? 'ALL' : filters.branch;

function buildScopeCacheKey({ portalKey, filters, searchTerm, audienceKey, version }) {
  const parts = [
    portalKey,
    audienceKey,
    `v${version}`,
    filters.category || 'ALL',
    filters.mode || 'ALL',
    filters.status || 'all',
    filters.maxPrice || MAX_PRICE,
    searchTerm,
  ];
  return `listingIds:${parts.join(':')}`;
}

function resolveAudienceKey(actor, adminVerified) {
  if (adminVerified) {
    return 'faculty';
  }
  return actor ? actor.id : 'anon';
}

function resolveScopeKey(actor, filters, adminVerified) {
  const includeAll = Boolean(adminVerified && (filters.includeAllGenders || !actor));
  if (includeAll) {
    return { includeAll: true, portalKey: 'ADMIN_ALL' };
  }
  if (!actor || !actor.gender) {
    throw new AuthError('Sign in required.');
  }
  return { includeAll: false, portalKey: `${actor.gender}:${resolveBranchKey(filters)}` };
}

function resolvePortalScope(deps, { actor, filters, adminVerified }) {
  const { includeAll, portalKey } = resolveScopeKey(actor, filters, adminVerified);
  const searchTerm = String(filters.search || '')
    .trim()
    .toLowerCase();
  const audienceKey = resolveAudienceKey(actor, adminVerified);
  const version = deps.cache ? deps.cache.version() : 0;
  return {
    includeAll,
    portalKey,
    searchTerm,
    cacheKey: buildScopeCacheKey({ portalKey, filters, searchTerm, audienceKey, version }),
  };
}

function resolveMatchingPool(state, indexes, filters, scope) {
  const activeOnly = !filters.status || filters.status === 'active';
  if (scope.includeAll) {
    return activeOnly
      ? state.listings.filter(
          (item) => item.status === 'Available' || item.status === 'Fixed/Locked'
        )
      : state.listings;
  }
  const sourceMap = activeOnly ? indexes.activeListingsByPortal : indexes.listingsByPortal;
  return sourceMap.get(scope.portalKey) || [];
}

function resolveMatchingIds(deps, opts, scope) {
  const { state, indexes } = deps.repo.snapshot();
  let ids = deps.cache ? deps.cache.get(scope.cacheKey) : null;
  if (!ids) {
    const pool = resolveMatchingPool(state, indexes, opts.filters, scope);
    ids = pool
      .filter((item) =>
        matchesListingFilters(item, { ...opts.filters, searchTerm: scope.searchTerm })
      )
      .sort(
        (first, second) =>
          new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
      )
      .map((item) => item.id);
    if (deps.cache) {
      deps.cache.set(scope.cacheKey, ids, { ttlMs: CACHE_LISTINGS_TTL_MS, tags: ['listings'] });
    }
  }
  return ids;
}

async function queryCachedListings(deps, opts) {
  const scope = resolvePortalScope(deps, opts);
  const ids = resolveMatchingIds(deps, opts, scope);
  const page = sliceCursorPage(ids, opts.filters);
  const { indexes } = deps.repo.snapshot();
  const pageItems = page.pageIds.map((id) => indexes.listingsById.get(id)).filter(Boolean);
  await reconcileExpiredInSlice(deps, pageItems);
  const freshIdx = deps.repo.snapshot().indexes;
  const viewerId = opts.actor ? opts.actor.id : null;
  const listings = offloadHeavyImagesIfOversized(
    page.pageIds
      .map((id) => freshIdx.listingsById.get(id))
      .filter(Boolean)
      .map((item) => sanitizeListingForViewer(item, viewerId, opts.adminVerified))
  );
  return {
    listings,
    pageInfo: { limit: page.limit, nextCursor: page.nextCursor, total: page.total },
  };
}

async function fetchListingDetails(deps, { listingId, actor, adminVerified }) {
  const initialListing = deps.repo.snapshot().indexes.listingsById.get(listingId);
  if (!initialListing || initialListing.status === 'Removed') {
    throw new NotFoundError('Listing not found.');
  }
  if (!canOpenPortalListing(initialListing, actor, adminVerified)) {
    throw new ForbiddenError(
      `Gender portal restriction: you can only open ${actor.gender} portal listings.`
    );
  }
  await reconcileExpiredInSlice(deps, [initialListing]);
  const { state, indexes } = deps.repo.snapshot();
  const listing = indexes.listingsById.get(listingId);
  const viewerId = actor ? actor.id : null;
  return buildListingDetailProjection({ state, indexes, listing, viewerId, adminVerified });
}

async function fetchStudentHistory(deps, actor) {
  const snap = deps.repo.snapshot();
  const locked = snap.state.listings.filter((item) => item.status === 'Fixed/Locked');
  await reconcileExpiredInSlice(deps, locked);
  return buildStudentHistoryProjection({ ...deps.repo.snapshot(), actor });
}

function fetchUserNotifications(deps, actor) {
  const { indexes } = deps.repo.snapshot();
  const nowMs = deps.clock.nowMs();
  const items = [...(indexes.notificationsByUser.get(actor.id) || [])];
  return {
    notifications: items
      .sort(
        (first, second) =>
          new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
      )
      .map((item) => projectNotificationForActor(item, indexes, { actorId: actor.id, nowMs })),
  };
}

/**
 * Create a cached, O(1)-indexed listing and notifications service with ID-only caching and lazy expiry checks.
 *
 * @param {{ repo: object, cache: object, clock: object, sweeper?: object }} deps - Service dependencies.
 * @returns {object} Listing CRUD, image, and browse query handlers.
 */
export function createListingService(deps) {
  return {
    createListing: (actor, payload) => createListingEntry(deps, actor, payload),
    getListings: (opts) => queryCachedListings(deps, opts),
    getListingById: (opts) => fetchListingDetails(deps, opts),
    getListingImage: (opts) => fetchListingImagePayload(deps, opts),
    getMyHistory: (actor) => fetchStudentHistory(deps, actor),
    getNotifications: (actor) => fetchUserNotifications(deps, actor),
    markNotificationRead: (actor, notificationId) =>
      deps.repo.mutate(({ indexes }) => {
        const target = (indexes.notificationsByUser.get(actor.id) || []).find(
          (entry) => entry.id === notificationId
        );
        if (target) {
          target.read = true;
        }
        return { marked: Boolean(target) };
      }),
  };
}
