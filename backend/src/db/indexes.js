/**
 * @file O(1) secondary in-memory Map/Set indexes rebuilt atomically with repository state.
 * @description Avoids linear full scans across users, portal listings, FIFO queues, and moderation histories.
 * @module @necxchange/backend/db/indexes
 */

function pushIntoMapArray(map, key, value) {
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

function indexUsersAndRoster(state, idx) {
  for (const entry of state.roster) {
    idx.rosterByRegId.set(entry.regId, entry);
  }
  for (const user of state.users) {
    idx.usersById.set(user.id, user);
    idx.usersByRegId.set(user.regId, user);
    idx.usersByPhone.set(user.phone, user);
  }
}

function indexListings(state, idx) {
  for (const listing of state.listings) {
    idx.listingsById.set(listing.id, listing);
    pushIntoMapArray(idx.listingsByPortal, `${listing.sellerGender}:ALL`, listing);
    pushIntoMapArray(
      idx.listingsByPortal,
      `${listing.sellerGender}:${listing.sellerBranch}`,
      listing
    );
    if (listing.status === 'Available' || listing.status === 'Fixed/Locked') {
      pushIntoMapArray(idx.activeListingsByPortal, `${listing.sellerGender}:ALL`, listing);
      pushIntoMapArray(
        idx.activeListingsByPortal,
        `${listing.sellerGender}:${listing.sellerBranch}`,
        listing
      );
    }
    pushIntoMapArray(idx.listingsBySeller, listing.sellerId, listing);
  }
}

function indexRequests(state, idx) {
  for (const req of state.requests) {
    idx.requestsById.set(req.id, req);
    pushIntoMapArray(idx.requestsByListing, req.listingId, req);
    pushIntoMapArray(idx.requestsByBuyer, req.buyerId, req);
    if (req.status === 'pending' || req.status === 'locked') {
      const activeSet = idx.activeRequestsByBuyer.get(req.buyerId) || new Set();
      activeSet.add(req.id);
      idx.activeRequestsByBuyer.set(req.buyerId, activeSet);
    }
  }
}

function indexEntriesByField(entries, targetMap, keyField) {
  if (!Array.isArray(entries)) {
    return;
  }
  for (const item of entries) {
    const key = item && Reflect.get(item, keyField);
    if (key) {
      targetMap.set(key, item);
    }
  }
}

function indexSecurityEntries(state, idx) {
  indexEntriesByField(state.tokenRevocations, idx.tokenRevocationsByJti, 'jti');
  indexEntriesByField(state.authLockouts, idx.authLockoutsByKey, 'key');
}

function indexGovernance(state, idx) {
  for (const rep of state.reports) {
    idx.reportsById.set(rep.id, rep);
    pushIntoMapArray(idx.reportsByReportedUser, rep.reportedUserId, rep);
    pushIntoMapArray(idx.reportsByListing, rep.listingId, rep);
  }
  for (const flag of state.wrongOtpFlags) {
    pushIntoMapArray(idx.flagsByBuyer, flag.buyerId, flag);
  }
  for (const ev of state.auditEvents) {
    if (ev.listingId) {
      pushIntoMapArray(idx.auditByListing, ev.listingId, ev);
    }
  }
  for (const notif of state.notifications) {
    pushIntoMapArray(idx.notificationsByUser, notif.userId, notif);
  }
  indexSecurityEntries(state, idx);
}

/**
 * Build O(1) lookup maps and bucketed indexes from canonical repository state.
 *
 * @param {object} state - Canonical store state (`users`, `roster`, `listings`, etc.).
 * @returns {object} Secondary index maps and sets.
 */
export function buildIndexes(state) {
  const idx = {
    rosterByRegId: new Map(),
    usersById: new Map(),
    usersByRegId: new Map(),
    usersByPhone: new Map(),
    listingsById: new Map(),
    listingsByPortal: new Map(),
    activeListingsByPortal: new Map(),
    listingsBySeller: new Map(),
    requestsById: new Map(),
    requestsByListing: new Map(),
    requestsByBuyer: new Map(),
    activeRequestsByBuyer: new Map(),
    reportsById: new Map(),
    reportsByReportedUser: new Map(),
    reportsByListing: new Map(),
    flagsByBuyer: new Map(),
    auditByListing: new Map(),
    notificationsByUser: new Map(),
    tokenRevocationsByJti: new Map(),
    authLockoutsByKey: new Map(),
  };

  indexUsersAndRoster(state, idx);
  indexListings(state, idx);
  indexRequests(state, idx);
  indexGovernance(state, idx);
  return idx;
}
