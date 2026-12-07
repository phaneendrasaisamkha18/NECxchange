/**
 * @file Listing creation, cached portal browsing, history projection, and notification services.
 * @description Infers category tags automatically without user dropdowns and queries O(1) portal indexes.
 * @module @necxchange/backend/services/listingService
 */

import { emptyInspection, inferCategoryTag, MAX_PRICE } from '@necxchange/shared';
import { CACHE_LISTINGS_TTL_MS } from '../config/constants.js';
import { ForbiddenError, NotFoundError } from '../utils/errors.js';
import { validateImageDataUrl } from '../utils/imageSignature.js';
import { sanitizeListingTextFields } from '../utils/sanitize.js';
import { generateEntityId } from '../utils/timingSafe.js';
import {
  buildListingDetailProjection,
  buildStudentHistoryProjection,
} from './listingProjections.js';
import { sanitizeListingForViewer, sanitizeUser } from './serializers.js';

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

function matchesListingFilters(item, filters) {
  if (item.status === 'Removed') {
    return false;
  }
  if (!matchesOption(item.category, filters.category) || !matchesOption(item.mode, filters.mode)) {
    return false;
  }
  return matchesPriceAndSearch(item, filters.maxPrice, filters.searchTerm);
}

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

function pickFilterVal(val, fallback) {
  return val || fallback;
}

function resolvePortalScope({ actor, filters, adminVerified }) {
  const includeAll = Boolean(filters.includeAllGenders && adminVerified);
  const hasSpecificBranch = filters.branch && filters.branch !== 'ALL' && filters.branch !== 'all';
  const branch = hasSpecificBranch ? filters.branch : 'ALL';
  const gender = actor ? actor.gender : 'Male';
  const portalKey = includeAll ? 'ADMIN_ALL' : `${gender}:${branch}`;
  const searchTerm = String(filters.search || '')
    .trim()
    .toLowerCase();
  const keyParts = [
    portalKey,
    pickFilterVal(filters.category, 'ALL'),
    pickFilterVal(filters.mode, 'ALL'),
    pickFilterVal(filters.status, 'all'),
    pickFilterVal(filters.maxPrice, MAX_PRICE),
    searchTerm,
  ];
  return { includeAll, portalKey, searchTerm, cacheKey: `listings:${keyParts.join(':')}` };
}

function queryCachedListings(deps, opts) {
  const { state, indexes } = deps.repo.snapshot();
  const scope = resolvePortalScope(opts);
  let rawList = deps.cache ? deps.cache.get(scope.cacheKey) : null;

  if (!rawList) {
    const pool = scope.includeAll
      ? state.listings
      : indexes.listingsByPortal.get(scope.portalKey) || [];
    rawList = pool
      .filter((item) =>
        matchesListingFilters(item, { ...opts.filters, searchTerm: scope.searchTerm })
      )
      .sort(
        (first, second) =>
          new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
      );
    if (deps.cache) {
      deps.cache.set(scope.cacheKey, rawList, { ttlMs: CACHE_LISTINGS_TTL_MS, tags: ['listings'] });
    }
  }
  const viewerId = opts.actor ? opts.actor.id : null;
  return {
    listings: rawList.map((item) => sanitizeListingForViewer(item, viewerId, opts.adminVerified)),
  };
}

function canOpenPortalListing(listing, actor, adminVerified) {
  return !actor || adminVerified || listing.sellerGender === actor.gender;
}

function fetchListingDetails(deps, { listingId, actor, adminVerified }) {
  const { state, indexes } = deps.repo.snapshot();
  const listing = indexes.listingsById.get(listingId);
  if (!listing || listing.status === 'Removed') {
    throw new NotFoundError('Listing not found.');
  }
  if (!canOpenPortalListing(listing, actor, adminVerified)) {
    throw new ForbiddenError(
      `Gender portal restriction: you can only open ${actor.gender} portal listings.`
    );
  }
  const viewerId = actor ? actor.id : null;
  return buildListingDetailProjection({ state, indexes, listing, viewerId, adminVerified });
}

/**
 * Create a cached, O(1)-indexed listing and notifications service.
 *
 * @param {{ repo: object, cache: object, clock: object }} deps - Service dependencies.
 * @returns {object} Listing CRUD and browse query handlers.
 */
export function createListingService(deps) {
  return {
    createListing: (actor, payload) => createListingEntry(deps, actor, payload),
    getListings: (opts) => queryCachedListings(deps, opts),
    getListingById: (opts) => fetchListingDetails(deps, opts),
    getMyHistory: (actor) => buildStudentHistoryProjection({ ...deps.repo.snapshot(), actor }),
    getNotifications: (actor) => ({
      notifications: [
        ...(deps.repo.snapshot().indexes.notificationsByUser.get(actor.id) || []),
      ].sort(
        (first, second) =>
          new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
      ),
    }),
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
