/**
 * @file Pure filter predicates for offline portal-scoped listing search and queries.
 * @description Evaluates portal isolation, item status, branch/mode/category, and text queries.
 * @module @necxchange/frontend/services/local/listingFilters
 */

function matchesSingleDimension(filterValue, actualValue) {
  return !filterValue || filterValue === 'all' || actualValue === filterValue;
}

function matchesSearchNeedle(listing, needle) {
  if (!needle) {
    return true;
  }
  const hay =
    `${listing.itemName} ${listing.description} ${listing.sellerName} ${listing.sellerBranch} ${listing.category}`.toLowerCase();
  return hay.includes(needle);
}

function isStatusVisibleForFilter(itemStatus, filterStatus) {
  if (itemStatus === 'Removed') {
    return false;
  }
  if (!filterStatus || filterStatus === 'active') {
    return itemStatus === 'Available' || itemStatus === 'Fixed/Locked';
  }
  if (filterStatus === 'all' || filterStatus === 'ALL') {
    return true;
  }
  return itemStatus === filterStatus;
}

/**
 * Evaluates whether a listing matches the viewer gender portal and query filter criteria.
 *
 * @param {object} listing - Raw listing record.
 * @param {string} actorGender - Viewer portal ('Male' | 'Female').
 * @param {object} filters - Active search/branch/mode/category/status filter object.
 * @returns {boolean} True when listing belongs in the visible portal slice.
 */
export function matchesFilterQuery(listing, actorGender, filters) {
  if (
    listing.sellerGender !== actorGender ||
    !isStatusVisibleForFilter(listing.status, filters.status)
  ) {
    return false;
  }
  const fitsAttrs =
    matchesSingleDimension(filters.branch, listing.sellerBranch) &&
    matchesSingleDimension(filters.category, listing.category) &&
    matchesSingleDimension(filters.mode, listing.mode);
  return (
    fitsAttrs &&
    matchesSearchNeedle(
      listing,
      String(filters.search || '')
        .trim()
        .toLowerCase()
    )
  );
}
