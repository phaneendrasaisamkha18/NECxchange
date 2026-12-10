/**
 * @file Local offline-mode 3-point inspection checklist confirmation handler.
 * @description Re-exports `sendOtp` and `verifyOtp` from `queueOtpLocal` cleanly under strict line limits.
 * @module @necxchange/frontend/services/local/queueHandoverLocal
 */

import { nowIso as getClockIso } from '../../lib/clock';
import { readDb, writeDb } from '../storage';
import {
  emptyInspection,
  isBothInspectionsComplete,
  recordAuditEvent,
  sanitizeListingForViewer,
} from './queueHelpers';
import { sendOtp, verifyOtp } from './queueOtpLocal';

export { sendOtp, verifyOtp };

function allInspectionBoxesChecked(params) {
  const source = params.checks || params;
  return Boolean(source.matchesPhoto && source.working && source.noDamage);
}

function validateInspectionEligibility(db, actorId, params) {
  if (!allInspectionBoxesChecked(params)) {
    return { error: 'Tick all three inspection items (matches photo, working, no damage).' };
  }
  const listing = db.listings.find((item) => item.id === params.listingId);
  if (!listing || listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    return { error: 'Inspection checklist applies on active Fixed/Locked items only.' };
  }
  if (listing.lockedBuyerId !== actorId) {
    return { error: 'Only the locked #1 buyer can confirm inspection.' };
  }
  return { error: null, listing };
}

function persistInspectionRecord(db, listing, nowIso) {
  const existing = listing.inspection || emptyInspection();
  const buyerSide = { matchesPhoto: true, working: true, noDamage: true, confirmedAt: nowIso };
  const inspection = { ...existing, buyer: buyerSide };
  Object.assign(listing, { inspection });
  recordAuditEvent(db, {
    eventType: 'INSPECTION_CONFIRMED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: listing.lockedBuyerId,
    targetRegId: listing.sellerRegId,
    note: 'Locked buyer confirmed 3-point inspection.',
    createdAt: nowIso,
  });
  writeDb(db);
  return inspection;
}

/**
 * Record locked buyer confirmation of all 3 physical inspection checks.
 *
 * @param {string} actorId - Locked buyer user ID.
 * @param {object} params - Checklist ticks (`listingId`, `matchesPhoto`, `working`, `noDamage`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Checklist status.
 */
export async function submitInspection(actorId, params) {
  const db = readDb();
  const check = validateInspectionEligibility(db, actorId, params);
  if (check.error) {
    return { ok: false, data: null, error: check.error };
  }
  const inspection = persistInspectionRecord(db, check.listing, getClockIso());
  return {
    ok: true,
    data: {
      listing: sanitizeListingForViewer(check.listing, actorId),
      bothConfirmed: isBothInspectionsComplete(inspection),
      buyerConfirmed: true,
    },
    error: null,
  };
}
