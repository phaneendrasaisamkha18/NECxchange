/**
 * @file Shared deterministic campus seed builder for demo users and listings.
 * @description Single source of truth consumed by both backend and frontend offline fallback.
 * @module @necxchange/shared/seed/seedUsersAndListings
 */

import { emptyInspection } from '../rules/queue.js';
import { LISTING_SPECS } from './seedListingsData.js';
import { buildSeedUsers } from './seedUsersData.js';

function completedInspection(iso) {
  return {
    seller: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: iso },
    buyer: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: iso },
  };
}

function buildSellerSnapshot(seller) {
  return {
    sellerId: seller.id,
    sellerRegId: seller.regId,
    sellerName: seller.fullName,
    sellerGender: seller.gender,
    sellerYear: seller.year,
    sellerBranch: seller.branch,
    sellerBlock: seller.block,
    sellerClassNo: seller.classNo,
    sellerSection: seller.section,
    sellerPhone: seller.phone,
  };
}

function buildHandoverMeta(spec, doneAt, ts) {
  return {
    lockedRequestId: spec.lockedRequestId || null,
    lockedBuyerId: spec.lockedBuyerId || null,
    lockedAt: spec.lockedHours ? ts.hoursAgo(spec.lockedHours) : null,
    inspection: doneAt ? completedInspection(doneAt) : emptyInspection(),
    otpCode: spec.otpCode || null,
    otpExpiresAt: spec.otpMins ? ts.minsFromNow(spec.otpMins) : null,
    otpAttempts: 0,
    completedAt: doneAt,
    createdAt: ts.hoursAgo(spec.createdHours),
  };
}

function buildListingBody(spec) {
  return {
    id: spec.id,
    itemName: spec.itemName,
    category: spec.category,
    description: spec.description,
    originalPrice: spec.originalPrice,
    price: spec.price,
    mode: spec.mode,
    usage: spec.usage,
    photoDataUrl: '',
    meetUpSpot: spec.meetUpSpot,
    meetUpTime: spec.meetUpTime,
    status: spec.status,
  };
}

function mapListingRow(spec, seller, ts) {
  const doneAt = spec.completedHours ? ts.hoursAgo(spec.completedHours) : null;
  return {
    ...buildListingBody(spec),
    ...buildSellerSnapshot(seller),
    ...buildHandoverMeta(spec, doneAt, ts),
  };
}

/**
 * Build deterministic seed user and listing records using provided hash and timestamps.
 *
 * @param {string} defaultHash - Precomputed passkey hash for demo accounts.
 * @param {{ hoursAgo: Function, minsFromNow: Function }} ts - Timestamp generators.
 * @returns {{ users: Array<object>, listings: Array<object> }} Initial users and listings.
 */
export function buildSeedUsersAndListings(defaultHash, ts) {
  const users = buildSeedUsers(defaultHash, ts);
  const userMap = new Map(users.map((usr) => [usr.id, usr]));
  const listings = LISTING_SPECS.map((spec) => mapListingRow(spec, userMap.get(spec.sellerId), ts));
  return { users, listings };
}
