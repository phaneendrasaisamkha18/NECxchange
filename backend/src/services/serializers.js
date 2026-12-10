/**
 * @file Strict allow-list entity serializers preventing PII, passkey hash, Mongo internal, and OTP leaks.
 * @description Explicitly enumerates permitted properties per audience (public, seller, locked buyer, faculty).
 * @module @necxchange/backend/services/serializers
 */

import { emptyInspection, isBuyerInspectionComplete } from '@necxchange/shared';

const LOCKED_OR_DONE_STATUSES = new Set(['Fixed/Locked', 'Sold', 'Donated']);
const EMPTY_PRIVATE_FIELDS = Object.freeze({
  sellerBlock: null,
  sellerClassNo: null,
  sellerSection: null,
  sellerPhone: null,
  meetUpSpot: null,
  meetUpTime: null,
  lockedAt: null,
  inspection: null,
  otpExpiresAt: null,
});

function pickOr(value, fallback) {
  return value || fallback;
}

/**
 * Project a stored user entity strictly via an allow-list (never exposes hashes, `_id`, `__v`, or lockouts).
 *
 * @param {object|null} user - Stored user document.
 * @returns {object|null} Allow-listed student user projection.
 */
export function sanitizeUser(user) {
  if (!user) {
    return null;
  }
  return {
    id: user.id,
    regId: user.regId,
    phone: user.phone,
    fullName: user.fullName,
    gender: user.gender,
    year: user.year,
    branch: user.branch,
    block: user.block,
    classNo: user.classNo,
    section: user.section,
    hallTicketNo: pickOr(user.hallTicketNo, ''),
    hallTicketLocked: Boolean(user.hallTicketLocked),
    suspendedUntil: pickOr(user.suspendedUntil, null),
    requestBlockedUntil: pickOr(user.requestBlockedUntil, null),
    createdAt: user.createdAt,
  };
}

function projectBaseListing(listing) {
  return {
    id: listing.id,
    sellerId: listing.sellerId,
    sellerName: listing.sellerName,
    sellerGender: listing.sellerGender,
    sellerYear: listing.sellerYear,
    sellerBranch: listing.sellerBranch,
    itemName: listing.itemName,
    category: listing.category,
    description: pickOr(listing.description, ''),
    originalPrice: Number(listing.originalPrice || 0),
    price: Number(listing.price || 0),
    mode: listing.mode,
    usage: listing.usage,
    photoDataUrl: pickOr(listing.photoDataUrl, ''),
    status: listing.status,
    lockedRequestId: pickOr(listing.lockedRequestId, null),
    lockedBuyerId: pickOr(listing.lockedBuyerId, null),
    lockExpiresAt: pickOr(listing.lockExpiresAt, null),
    completedAt: pickOr(listing.completedAt, null),
    createdAt: listing.createdAt,
  };
}

function projectPrivateFields(listing, canSeePrivate) {
  if (!canSeePrivate) {
    return { ...EMPTY_PRIVATE_FIELDS };
  }
  return {
    sellerBlock: pickOr(listing.sellerBlock, null),
    sellerClassNo: pickOr(listing.sellerClassNo, null),
    sellerSection: pickOr(listing.sellerSection, null),
    sellerPhone: pickOr(listing.sellerPhone, null),
    meetUpSpot: pickOr(listing.meetUpSpot, null),
    meetUpTime: pickOr(listing.meetUpTime, null),
    lockedAt: pickOr(listing.lockedAt, null),
    inspection: pickOr(listing.inspection, emptyInspection()),
    otpExpiresAt: pickOr(listing.otpExpiresAt, null),
  };
}

function isLockedBuyerActive(listing, viewerId) {
  if (!viewerId || listing.status !== 'Fixed/Locked') {
    return false;
  }
  return viewerId === listing.lockedBuyerId && isBuyerInspectionComplete(listing.inspection);
}

function projectOtpState(listing, viewerId, isSeller) {
  const isLocked = listing.status === 'Fixed/Locked';
  const showOtp = isLockedBuyerActive(listing, viewerId);
  return {
    otpCode: showOtp ? pickOr(listing.otpCode, null) : null,
    otpPending: Boolean(listing.otpCode) && isLocked,
    otpAttempts: isSeller ? Number(listing.otpAttempts || 0) : undefined,
  };
}

function isViewerLockedBuyer(listing, viewerId) {
  return Boolean(
    viewerId && listing.lockedBuyerId === viewerId && LOCKED_OR_DONE_STATUSES.has(listing.status)
  );
}

function canViewerSeePrivateFields(listing, viewerId, adminVerified) {
  if (adminVerified || (Boolean(viewerId) && listing.sellerId === viewerId)) {
    return true;
  }
  return isViewerLockedBuyer(listing, viewerId);
}

/**
 * Project a listing strictly via audience allow-lists for public, seller, locked buyer, or faculty admin.
 *
 * @param {object} listing - Stored listing entity.
 * @param {string|null} viewerId - Authenticated viewer user ID.
 * @param {boolean} [adminVerified=false] - Whether faculty admin override is active.
 * @returns {object} Allow-listed, privacy-filtered listing projection.
 */
export function sanitizeListingForViewer(listing, viewerId, adminVerified = false) {
  const isSeller = Boolean(viewerId) && listing.sellerId === viewerId;
  const canSeePrivate = canViewerSeePrivateFields(listing, viewerId, adminVerified);
  const showSellerReg = isSeller || adminVerified;

  return {
    ...projectBaseListing(listing),
    sellerRegId: showSellerReg ? listing.sellerRegId : undefined,
    ...projectPrivateFields(listing, canSeePrivate),
    ...projectOtpState(listing, viewerId, isSeller),
  };
}

/**
 * Project a report document strictly via an allow-list for Faculty Governance responses.
 *
 * @param {object} rep - Stored report entity.
 * @param {object} [extras={}] - Computed faculty metadata (`reportedUserName`, `reportedUserSuspendedUntil`).
 * @returns {object} Allow-listed faculty report projection.
 */
export function sanitizeReportForFaculty(rep, extras = {}) {
  const reasons = Array.isArray(rep.urgencyReasons) ? rep.urgencyReasons : [];
  return {
    id: rep.id,
    listingId: rep.listingId,
    listingTitle: rep.listingTitle,
    reporterId: rep.reporterId,
    reporterRegId: rep.reporterRegId,
    reportedUserId: rep.reportedUserId,
    reportedRegId: rep.reportedRegId,
    reportedHallTicket: pickOr(rep.reportedHallTicket, ''),
    reason: rep.reason,
    details: rep.details,
    urgency: rep.urgency,
    urgencyReasons: reasons,
    evidenceSnapshot: pickOr(rep.evidenceSnapshot, null),
    status: rep.status,
    resolutionNote: pickOr(rep.resolutionNote, null),
    resolvedAt: pickOr(rep.resolvedAt, null),
    resolvedBy: pickOr(rep.resolvedBy, null),
    createdAt: rep.createdAt,
    ...extras,
  };
}

/**
 * Project a newly filed report confirmation for the submitting student without exposing accused Hall Ticket or frozen case internals.
 *
 * @param {object} rep - Stored report entity.
 * @returns {object} Reporter-safe acknowledgment projection.
 */
export function sanitizeReportForReporter(rep) {
  const reasons = Array.isArray(rep.urgencyReasons) ? rep.urgencyReasons : [];
  return {
    id: rep.id,
    listingId: rep.listingId,
    listingTitle: rep.listingTitle,
    reason: rep.reason,
    urgency: rep.urgency,
    urgencyReasons: reasons,
    status: rep.status,
    createdAt: rep.createdAt,
  };
}
