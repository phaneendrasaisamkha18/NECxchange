/**
 * @file Sustainability, student-savings, and category-breakdown aggregation formulas.
 * @description Pure metric calculators with explicit mathematical definitions in JSDoc.
 * @module @necxchange/shared/rules/impact
 */

import { CATEGORIES, LISTING_STATUSES } from '../constants.js';
import { getEstimatedSavings } from '../format.js';
import { resolveCategoryTag } from './category.js';

function initCategoryAccumulator() {
  const map = new Map();
  for (const cat of CATEGORIES) {
    map.set(cat.id, {
      category: cat.id,
      label: cat.label,
      count: 0,
      donatedCount: 0,
      savedAmount: 0,
    });
  }
  return map;
}

function accumulateCategoryMetric(categoryTotals, { category, isDonation, itemSaved }) {
  const bucket = categoryTotals.get(category) || categoryTotals.get('other');
  if (!bucket) {
    return;
  }
  bucket.count += 1;
  if (isDonation) {
    bucket.donatedCount += 1;
  }
  bucket.savedAmount += itemSaved;
}

function summarizeCompletedSavings(completedListings) {
  const categoryTotals = initCategoryAccumulator();
  let moneySaved = 0;

  for (const item of completedListings) {
    const category = resolveCategoryTag(item.category, item.itemName, item.description);
    const hasOriginalPrice = Number(item.originalPrice || 0) > 0;
    const baseValue = hasOriginalPrice ? Number(item.originalPrice) : getEstimatedSavings(category);
    const paid = item.mode === 'Donate' ? 0 : Number(item.price || 0);
    const itemSaved = Math.max(0, baseValue - paid);

    moneySaved += itemSaved;
    accumulateCategoryMetric(categoryTotals, {
      category,
      isDonation: item.mode === 'Donate',
      itemSaved,
    });
  }

  return { moneySaved, reusedByCategory: Array.from(categoryTotals.values()) };
}

/**
 * Compute verified campus reuse, savings, and governance metrics.
 *
 * Exact Metric Formulas:
 * - `itemsSold` = count(listings where status === 'Sold')
 * - `itemsDonated` = count(listings where status === 'Donated')
 * - `totalReused` = `itemsSold + itemsDonated`
 * - `estimatedMoneySaved` = sum over completed (`Sold` | `Donated`) listings of `max(0, baseRetail - paidPrice)`
 *   where `baseRetail` is `listing.originalPrice` when > 0, else category retail baseline,
 *   and `paidPrice` is `0` for `Donate` mode or `listing.price` for `Sell` mode.
 * - `reusedByCategory` = array of `{ category, label, count, donatedCount, savedAmount }` across all canonical categories.
 *
 * @param {{ listings: Array<object>, reports: Array<object>, wrongOtpFlags: Array<object>, users: Array<object> }} params - Repository snapshot.
 * @returns {object} Aggregated impact and governance KPI object.
 */
export function computeImpactStats({ listings, reports, wrongOtpFlags, users }) {
  const soldListings = listings.filter((item) => item.status === LISTING_STATUSES[2]);
  const donatedListings = listings.filter((item) => item.status === LISTING_STATUSES[3]);
  const activeListings = listings.filter(
    (item) => item.status === LISTING_STATUSES[0] || item.status === LISTING_STATUSES[1]
  );

  const { moneySaved, reusedByCategory } = summarizeCompletedSavings([
    ...soldListings,
    ...donatedListings,
  ]);
  const openReports = reports.filter((rep) => rep.status === 'Open');

  return {
    itemsSold: soldListings.length,
    itemsDonated: donatedListings.length,
    totalReused: soldListings.length + donatedListings.length,
    moneySaved,
    estimatedMoneySaved: moneySaved,
    activeListings: activeListings.length,
    openReportsCount: openReports.length,
    highUrgencyOpenCount: openReports.filter((rep) => rep.urgency === 'High').length,
    wrongOtpFlagsCount: wrongOtpFlags.length,
    totalUsers: users.length,
    reusedByCategory,
  };
}
