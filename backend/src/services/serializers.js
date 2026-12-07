/**
 * @file View-scoped entity sanitizers preventing PII, passkey hash, and OTP leakage.
 * @description Strips sensitive fields before serializing user or listing objects across HTTP responses.
 * @module @necxchange/backend/services/serializers
 */

import { emptyInspection } from '@necxchange/shared';

const LOCKED_OR_DONE_STATUSES = new Set(['Fixed/Locked', 'Sold', 'Donated']);

/**
 * Strip `passkeyHash` and internal credentials before returning any user record.
 *
 * @param {object|null} user - Stored user document.
 * @returns {object|null} Public/session-safe user fields.
 */
export function sanitizeUser(user) {
  if (!user) {
    return null;
  }
  const { passkeyHash: _removed, ...rest } = user;
  return rest;
}

function projectPrivateFields(listing, canSeePrivate) {
  if (!canSeePrivate) {
    return {
      sellerBlock: null,
      sellerClassNo: null,
      sellerSection: null,
      sellerPhone: null,
      meetUpSpot: null,
      meetUpTime: null,
      lockedAt: null,
      inspection: null,
      otpExpiresAt: null,
    };
  }
  return {
    sellerBlock: listing.sellerBlock,
    sellerClassNo: listing.sellerClassNo,
    sellerSection: listing.sellerSection,
    sellerPhone: listing.sellerPhone,
    meetUpSpot: listing.meetUpSpot,
    meetUpTime: listing.meetUpTime,
    lockedAt: listing.lockedAt || null,
    inspection: listing.inspection || emptyInspection(),
    otpExpiresAt: listing.otpExpiresAt,
  };
}

function projectOtpState(listing, viewerId, isSeller) {
  const isActiveLockedBuyer =
    viewerId === listing.lockedBuyerId && listing.status === 'Fixed/Locked';
  return {
    otpCode: isActiveLockedBuyer ? listing.otpCode : null,
    otpPending: Boolean(listing.otpCode) && listing.status === 'Fixed/Locked',
    otpAttempts: isSeller ? listing.otpAttempts : undefined,
  };
}

function isViewerLockedBuyer(listing, viewerId) {
  return (
    Boolean(viewerId) &&
    listing.lockedBuyerId === viewerId &&
    LOCKED_OR_DONE_STATUSES.has(listing.status)
  );
}

/**
 * Project a listing record safely for the requesting `viewerId` or faculty `adminVerified` flag.
 *
 * @param {object} listing - Stored listing entity.
 * @param {string|null} viewerId - Authenticated viewer user ID.
 * @param {boolean} [adminVerified=false] - Whether faculty admin override is active.
 * @returns {object} Privacy-filtered listing projection.
 */
export function sanitizeListingForViewer(listing, viewerId, adminVerified = false) {
  const isSeller = Boolean(viewerId) && listing.sellerId === viewerId;
  const canSeePrivate = isSeller || isViewerLockedBuyer(listing, viewerId) || adminVerified;
  const sellerRegId = isSeller || adminVerified ? listing.sellerRegId : undefined;

  return {
    ...listing,
    sellerRegId,
    ...projectPrivateFields(listing, canSeePrivate),
    ...projectOtpState(listing, viewerId, isSeller),
  };
}
