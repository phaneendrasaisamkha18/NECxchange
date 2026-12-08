/**
 * @file Report urgency classification rules and frozen evidence snapshot builder.
 * @description Produces auditable High/Medium urgency classifications with structured reason objects.
 * @module @necxchange/shared/rules/urgency
 */

import { HIGH_URGENCY_KEYWORDS } from '../constants.js';
import { emptyInspection } from './queue.js';

function buildReasonEntry(code, rule, severity = 'High') {
  return { code, rule, severity };
}

function collectHighReasons({ reason, matchedKeywords, isNeedHelp }) {
  const reasons = [];
  if (isNeedHelp) {
    reasons.push(
      buildReasonEntry(
        'NEED_HELP_ESCALATION',
        'Escalated immediately via locked meet-up "Need help" trigger'
      )
    );
  }
  if (matchedKeywords.length > 0) {
    reasons.push(
      buildReasonEntry(
        'HIGH_SEVERITY_KEYWORD',
        `Matched safety keywords: ${matchedKeywords.join(', ')}`
      )
    );
  }
  const loweredReason = reason.toLowerCase();
  if (loweredReason.includes('ragging') || loweredReason.includes('harassment')) {
    reasons.push(
      buildReasonEntry('ANTI_RAGGING_REASON', `Submitted under "${reason}" priority category`)
    );
  }
  return reasons;
}

/**
 * Classify a student report into `High` or `Medium` urgency with traceable reason objects.
 *
 * @param {{ reason?: string, details?: string, isNeedHelp?: boolean }} params - Report inputs.
 * @returns {{ urgency: 'High'|'Medium', matchedKeywords: string[], urgencyReasons: Array<{ code: string, rule: string, severity: string }> }} Classification payload.
 */
export function classifyReportUrgency({ reason = '', details = '', isNeedHelp = false } = {}) {
  const combined = `${reason} ${details}`.toLowerCase();
  const matchedKeywords = HIGH_URGENCY_KEYWORDS.filter((kw) => combined.includes(kw));
  const urgencyReasons = collectHighReasons({ reason, matchedKeywords, isNeedHelp });

  if (urgencyReasons.length > 0) {
    return { urgency: 'High', matchedKeywords, urgencyReasons };
  }

  return {
    urgency: 'Medium',
    matchedKeywords: [],
    urgencyReasons: [
      {
        code: 'STANDARD_CONDUCT',
        rule: 'No coercion, threat, or ragging keywords matched; routed for conduct review',
        severity: 'Medium',
      },
    ],
  };
}

function snapshotQueueEntries(requests, listingId) {
  return requests
    .filter((req) => req.listingId === listingId)
    .sort(
      (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
    )
    .map((req) => ({
      id: req.id,
      position: req.position,
      buyerRegId: req.buyerRegId,
      buyerName: req.buyerName,
      status: req.status,
      updatedAt: req.updatedAt,
    }));
}

function cloneInspectionState(inspection) {
  return inspection ? JSON.parse(JSON.stringify(inspection)) : emptyInspection();
}

/**
 * Capture an immutable snapshot of listing, handover state, and FIFO queue when a report is filed.
 *
 * @param {{ listing: object, requests: Array<object>, sellerUser: object|null, lockedBuyerUser: object|null, capturedAt: string }} params - Evidence inputs.
 * @returns {object} Frozen evidence payload stored inside the faculty case file.
 */
export function buildEvidenceSnapshot({
  listing,
  requests,
  sellerUser,
  lockedBuyerUser,
  capturedAt,
}) {
  return {
    capturedAt,
    listingId: listing.id,
    listingTitle: listing.itemName,
    mode: listing.mode,
    price: listing.price,
    listingStatus: listing.status,
    meetUpSpot: listing.meetUpSpot,
    meetUpTime: listing.meetUpTime,
    sellerRegId: listing.sellerRegId,
    sellerHallTicket: sellerUser ? sellerUser.hallTicketNo || '' : '',
    lockedBuyerRegId: lockedBuyerUser ? lockedBuyerUser.regId || null : null,
    otpPending: Boolean(listing.otpCode),
    otpAttempts: listing.otpAttempts || 0,
    inspection: cloneInspectionState(listing.inspection),
    queueSnapshot: snapshotQueueEntries(requests, listing.id),
  };
}
