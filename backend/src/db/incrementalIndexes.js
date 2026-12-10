/**
 * @file Incremental O(1)/O(delta) index maintenance helpers for hot repository write paths.
 * @description Keeps all 18 secondary Map/Set indexes synchronized with `buildIndexes(state)` without full 10k-row scans.
 * @module @necxchange/backend/db/incrementalIndexes
 */

const ACTIVE_LISTING_STATUSES = new Set(['Available', 'Fixed/Locked']);
const ACTIVE_REQUEST_STATUSES = new Set(['pending', 'locked']);

function unshiftMapArray(map, key, value) {
  if (!key) {
    return;
  }
  const bucket = map.get(key);
  if (bucket) {
    bucket.unshift(value);
    return;
  }
  map.set(key, [value]);
}

function pushMapArray(map, key, value) {
  if (!key) {
    return;
  }
  const bucket = map.get(key);
  if (bucket) {
    bucket.push(value);
    return;
  }
  map.set(key, [value]);
}

function removeFromBucket(map, key, targetId) {
  const bucket = map.get(key);
  if (!bucket) {
    return;
  }
  const next = bucket.filter((item) => item.id !== targetId);
  if (next.length === 0) {
    map.delete(key);
    return;
  }
  map.set(key, next);
}

function syncPrependedSlice(items, prevLen, applyOneFn) {
  const addedCount = items.length - prevLen;
  for (let idx = addedCount - 1; idx >= 0; idx -= 1) {
    applyOneFn(items.at(idx));
  }
}

function syncSingleListingCreate(indexes, listing) {
  indexes.listingsById.set(listing.id, listing);
  unshiftMapArray(indexes.listingsByPortal, `${listing.sellerGender}:ALL`, listing);
  unshiftMapArray(
    indexes.listingsByPortal,
    `${listing.sellerGender}:${listing.sellerBranch}`,
    listing
  );
  if (ACTIVE_LISTING_STATUSES.has(listing.status)) {
    unshiftMapArray(indexes.activeListingsByPortal, `${listing.sellerGender}:ALL`, listing);
    unshiftMapArray(
      indexes.activeListingsByPortal,
      `${listing.sellerGender}:${listing.sellerBranch}`,
      listing
    );
  }
  unshiftMapArray(indexes.listingsBySeller, listing.sellerId, listing);
}

function syncActiveBuyerSet(activeRequestsByBuyer, req) {
  const existingSet = activeRequestsByBuyer.get(req.buyerId);
  if (ACTIVE_REQUEST_STATUSES.has(req.status)) {
    const nextSet = existingSet || new Set();
    nextSet.add(req.id);
    activeRequestsByBuyer.set(req.buyerId, nextSet);
    return;
  }
  if (!existingSet) {
    return;
  }
  existingSet.delete(req.id);
  if (existingSet.size === 0) {
    activeRequestsByBuyer.delete(req.buyerId);
  }
}

function syncSingleRequestAppend(indexes, req) {
  indexes.requestsById.set(req.id, req);
  pushMapArray(indexes.requestsByListing, req.listingId, req);
  pushMapArray(indexes.requestsByBuyer, req.buyerId, req);
  syncActiveBuyerSet(indexes.activeRequestsByBuyer, req);
}

function syncCommonPrepends({ state, indexes, beforeLens }) {
  syncPrependedSlice(state.wrongOtpFlags, beforeLens.flags, (flag) =>
    unshiftMapArray(indexes.flagsByBuyer, flag.buyerId, flag)
  );
  syncPrependedSlice(state.auditEvents, beforeLens.audits, (ev) => {
    if (ev.listingId) {
      unshiftMapArray(indexes.auditByListing, ev.listingId, ev);
    }
  });
  syncPrependedSlice(state.notifications, beforeLens.notifs, (notif) =>
    unshiftMapArray(indexes.notificationsByUser, notif.userId, notif)
  );
}

/**
 * Capture array length watermarks before a serialized mutation runs.
 *
 * @param {object} state - Repository state before mutation.
 * @returns {{ listings: number, requests: number, flags: number, audits: number, notifs: number }} Array watermarks.
 */
export function captureStateWatermarks(state) {
  return {
    listings: state.listings.length,
    requests: state.requests.length,
    flags: state.wrongOtpFlags.length,
    audits: state.auditEvents.length,
    notifs: state.notifications.length,
  };
}

/**
 * Incrementally index newly created listings plus generated audit/notification records.
 *
 * @param {{ state: object, indexes: object, beforeLens: object }} params - Mutation delta context.
 * @returns {void}
 */
export function patchListingCreateIndexes({ state, indexes, beforeLens }) {
  syncPrependedSlice(state.listings, beforeLens.listings, (listing) =>
    syncSingleListingCreate(indexes, listing)
  );
  syncCommonPrepends({ state, indexes, beforeLens });
}

/**
 * Incrementally index newly joined buyer queue requests plus audit/notification records.
 *
 * @param {{ state: object, indexes: object, beforeLens: object }} params - Mutation delta context.
 * @returns {void}
 */
export function patchRequestJoinIndexes({ state, indexes, beforeLens }) {
  for (let idx = beforeLens.requests; idx < state.requests.length; idx += 1) {
    syncSingleRequestAppend(indexes, state.requests.at(idx));
  }
  syncCommonPrepends({ state, indexes, beforeLens });
}

function syncListingActiveBuckets(indexes, listing) {
  if (!listing || ACTIVE_LISTING_STATUSES.has(listing.status)) {
    return;
  }
  removeFromBucket(indexes.activeListingsByPortal, `${listing.sellerGender}:ALL`, listing.id);
  removeFromBucket(
    indexes.activeListingsByPortal,
    `${listing.sellerGender}:${listing.sellerBranch}`,
    listing.id
  );
}

function syncListingRequestsActiveSets(indexes, listingId) {
  const reqs = indexes.requestsByListing.get(listingId) || [];
  for (const req of reqs) {
    syncActiveBuyerSet(indexes.activeRequestsByBuyer, req);
  }
}

/**
 * Sync the `tokenRevocationsByJti` O(1) lookup map from repository state.
 *
 * @param {{ state: object, indexes: object }} ctx - State and index holder.
 * @returns {void}
 */
export function patchTokenRevocationIndexes({ state, indexes }) {
  indexes.tokenRevocationsByJti.clear();
  for (const entry of state.tokenRevocations || []) {
    if (entry?.jti) {
      indexes.tokenRevocationsByJti.set(entry.jti, entry);
    }
  }
}

/**
 * Sync the `authLockoutsByKey` O(1) lookup map from repository state.
 *
 * @param {{ state: object, indexes: object }} ctx - State and index holder.
 * @returns {void}
 */
export function patchAuthLockoutIndexes({ state, indexes }) {
  indexes.authLockoutsByKey.clear();
  for (const entry of state.authLockouts || []) {
    if (entry?.key) {
      indexes.authLockoutsByKey.set(entry.key, entry);
    }
  }
}

/**
 * Create a patch callback synchronizing active listing buckets, request status sets, flags, and logs for specific listing IDs.
 *
 * @param {Array<string>} listingIds - Affected listing IDs mutated in place.
 * @returns {Function} Incremental patch callback passed to `repo.mutate`.
 */
export function createListingDeltaPatcher(listingIds) {
  return ({ state, indexes, beforeLens }) => {
    for (const listingId of listingIds) {
      syncListingActiveBuckets(indexes, indexes.listingsById.get(listingId));
      syncListingRequestsActiveSets(indexes, listingId);
    }
    syncCommonPrepends({ state, indexes, beforeLens });
    patchTokenRevocationIndexes({ state, indexes });
    patchAuthLockoutIndexes({ state, indexes });
  };
}
