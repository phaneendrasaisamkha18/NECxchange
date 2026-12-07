/**
 * @file Local offline-mode listings creation and portal-scoped browsing service adapters.
 * @description Infers category tags from free-text titles without requiring a restricted dropdown.
 * @module @necxchange/frontend/services/local/listingLocal
 */

import { emptyInspection, inferCategoryTag } from '@necxchange/shared';
import { getCategoryLabel, normalizeHallTicket, normalizePhone, normalizeRegId } from '../../lib/format';
import { getSampleGearPhoto } from '../../lib/image';
import { validateListingForm } from '../../lib/validation';
import { generateId } from '../cryptoService';
import { readDb, writeDb } from '../storage';
import { reconcileSuspension, sanitizeUser } from './authLocal';
import { recordAuditEvent, reconcileExpiredLocks, sanitizeListingForViewer } from './queueHelpers';

function lockSellerHallTicketIfValid(db, actor, payload) {
  const cleanHallTicket = normalizeHallTicket(payload.hallTicketNo);
  if (normalizeRegId(payload.sellerRegId) !== actor.regId) {
    return { error: `Registration ID must match your signed-in account (${actor.regId}).`, updatedUser: null };
  }
  if (actor.hallTicketLocked && actor.hallTicketNo && cleanHallTicket !== actor.hallTicketNo) {
    return { error: `Your Hall Ticket No. (${actor.hallTicketNo}) is permanently locked and cannot be altered.`, updatedUser: null };
  }
  if (!actor.hallTicketLocked) {
    Object.assign(actor, { hallTicketNo: cleanHallTicket, hallTicketLocked: true });
  }
  return { error: null, updatedUser: sanitizeUser(actor) };
}

function pickSellerContactMeta(actor, payload) {
  return {
    sellerId: actor.id,
    sellerRegId: actor.regId,
    sellerName: String(payload.sellerName || actor.fullName).trim(),
    sellerGender: actor.gender,
    sellerYear: actor.year,
    sellerBranch: actor.branch,
    sellerBlock: String(payload.sellerBlock || actor.block).trim(),
    sellerClassNo: String(payload.sellerClassNo || actor.classNo).trim(),
    sellerSection: String(payload.sellerSection || actor.section).trim().toUpperCase(),
    sellerPhone: normalizePhone(payload.sellerPhone || actor.phone),
  };
}

function buildLocalListingEntity(actor, payload) {
  const itemName = String(payload.itemName || '').trim();
  const description = String(payload.description || '').trim();
  const category = inferCategoryTag(itemName, description);
  const price = payload.mode === 'Donate' ? 0 : Math.round(Number(payload.price));

  return {
    id: generateId('lst'),
    ...pickSellerContactMeta(actor, payload),
    itemName,
    category,
    description,
    originalPrice: payload.originalPrice ? Math.round(Number(payload.originalPrice)) : 0,
    price,
    mode: payload.mode,
    usage: payload.usage,
    photoDataUrl: payload.photoDataUrl || getSampleGearPhoto(category),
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
    createdAt: new Date().toISOString(),
  };
}

function canActorCreateListing(db, actor) {
  return Boolean(actor) && !reconcileSuspension(db, actor) && actor.year !== '1st';
}

/**
 * Publish a Sell or Donate listing locally, inferring category automatically from title/description.
 *
 * @param {string} actorId - Signed-in senior student ID.
 * @param {object} payload - Controlled listing form fields.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Created listing outcome.
 */
export async function createListing(actorId, payload) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);
  const actor = db.users.find((usr) => usr.id === actorId);
  if (!canActorCreateListing(db, actor)) {
    if (locksChanged) {
      writeDb(db);
    }
    const msg = actor && actor.year === '1st' ? '1st-year students can only browse and request gear. Seniors (2nd–4th Yr) can post listings.' : 'Sign in with an active student account to list items.';
    return { ok: false, data: null, error: msg };
  }
  const fieldErrors = validateListingForm(payload);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, data: { errors: fieldErrors }, error: Object.values(fieldErrors)[0] };
  }
  const lockCheck = lockSellerHallTicketIfValid(db, actor, payload);
  if (lockCheck.error) {
    return { ok: false, data: null, error: lockCheck.error };
  }
  const newListing = buildLocalListingEntity(actor, payload);
  db.listings.unshift(newListing);
  recordAuditEvent(db, { eventType: 'LISTING_CREATED', listingId: newListing.id, listingTitle: newListing.itemName, actorRegId: actor.regId, targetRegId: newListing.category, note: `Listed ${getCategoryLabel(newListing.category)} (${newListing.mode}) on ${actor.gender} portal.` });
  writeDb(db);
  return { ok: true, data: { listing: sanitizeListingForViewer(newListing, actor.id), user: lockCheck.updatedUser }, error: null };
}

function matchesSingleDimension(filterValue, actualValue) {
  return !filterValue || filterValue === 'all' || actualValue === filterValue;
}

function matchesSearchNeedle(listing, needle) {
  if (!needle) {
    return true;
  }
  const hay = `${listing.itemName} ${listing.description} ${listing.sellerName} ${listing.sellerBranch} ${listing.category}`.toLowerCase();
  return hay.includes(needle);
}

function isStatusVisibleForFilter(itemStatus, filterStatus) {
  if (itemStatus === 'Removed') {
    return false;
  }
  return filterStatus !== 'active' || itemStatus === 'Available' || itemStatus === 'Fixed/Locked';
}

function matchesFilterQuery(listing, actorGender, filters) {
  if (listing.sellerGender !== actorGender || !isStatusVisibleForFilter(listing.status, filters.status)) {
    return false;
  }
  const fitsAttrs =
    matchesSingleDimension(filters.branch, listing.sellerBranch) &&
    matchesSingleDimension(filters.category, listing.category) &&
    matchesSingleDimension(filters.mode, listing.mode);
  return fitsAttrs && matchesSearchNeedle(listing, String(filters.search || '').trim().toLowerCase());
}

/**
 * Retrieve gender-isolated portal listings matching branch, mode, category, and search query.
 *
 * @param {string} actorId - Signed-in student ID.
 * @param {object} [filters={}] - Query filters.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Filtered listings.
 */
export async function getListings(actorId, filters = {}) {
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  const actor = db.users.find((usr) => usr.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required to browse portal items.' };
  }
  const filtered = db.listings
    .filter((item) => matchesFilterQuery(item, actor.gender, filters))
    .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
    .map((item) => sanitizeListingForViewer(item, actor.id));
  return { ok: true, data: { listings: filtered }, error: null };
}

function resolveTarget(db, listing, actorId, allReqs) {
  if (listing.sellerId === actorId) {
    const picked = allReqs.find((req) => req.status === 'locked' || req.status === 'completed') || allReqs[0];
    return picked ? { id: picked.buyerId, name: picked.buyerName, regId: picked.buyerRegId, hallTicketNo: picked.buyerHallTicket } : null;
  }
  if (!allReqs.some((req) => req.buyerId === actorId)) {
    return null;
  }
  const sellerUser = db.users.find((usr) => usr.id === listing.sellerId);
  return { id: listing.sellerId, name: listing.sellerName, regId: listing.sellerRegId, hallTicketNo: sellerUser ? sellerUser.hallTicketNo || '' : '' };
}

function projectActiveQueueRows(allRequests, isSeller, actorId) {
  return allRequests
    .filter((req) => req.status === 'pending' || req.status === 'locked')
    .map((req) => ({
      ...req,
      buyerRegId: isSeller || req.buyerId === actorId ? req.buyerRegId : undefined,
      buyerHallTicket: isSeller || req.buyerId === actorId ? req.buyerHallTicket : undefined,
      verificationIdUsed: isSeller || req.buyerId === actorId ? req.verificationIdUsed : undefined,
    }));
}

/**
 * Retrieve listing details, active queue entries, and reportable counterparty context.
 *
 * @param {string} actorId - Signed-in student ID.
 * @param {string} listingId - Target listing ID.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Detail view payload.
 */
export async function getListingById(actorId, listingId) {
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  const actor = db.users.find((usr) => usr.id === actorId);
  const listing = db.listings.find((item) => item.id === listingId);
  if (!actor || !listing || listing.status === 'Removed') {
    return { ok: false, data: null, error: actor ? 'Listing not found or no longer available.' : 'Sign in required to view this item.' };
  }
  if (listing.sellerGender !== actor.gender) {
    return { ok: false, data: null, error: `Access denied: this listing belongs to the ${listing.sellerGender} portal.` };
  }
  const allRequests = db.requests.filter((req) => req.listingId === listing.id).sort((first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime());
  const activeQueue = projectActiveQueueRows(allRequests, listing.sellerId === actor.id, actor.id);

  return {
    ok: true,
    data: {
      listing: sanitizeListingForViewer(listing, actor.id),
      queue: activeQueue,
      myActiveRequest: activeQueue.find((req) => req.buyerId === actor.id) || null,
      myRequests: allRequests.filter((req) => req.buyerId === actor.id),
      reportableTarget: resolveTarget(db, listing, actor.id, allRequests),
      alreadyReported: db.reports.some((rep) => rep.listingId === listing.id && rep.reporterId === actor.id),
    },
    error: null,
  };
}
