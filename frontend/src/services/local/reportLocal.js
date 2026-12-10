/**
 * @file Local offline-mode moderation report submission & Need help escalation mutations.
 * @description Delegates admin resolve/suspend actions cleanly to `reportAdminLocal.js`.
 * @module @necxchange/frontend/services/local/reportLocal
 */

import {
  buildEvidenceSnapshot,
  classifyReportUrgency as sharedClassifyUrgency,
} from '@necxchange/shared';
import { nowIso as getClockIso } from '../../lib/clock';
import { generateId } from '../cryptoService';
import { readDb, writeDb } from '../storage';
import { reconcileExpiredLocks, recordAuditEvent } from './queueHelpers';
import { resolveReport, suspendUser } from './reportAdminLocal';
import {
  getAuditEvents,
  getReportCaseFile,
  getReports,
  getStats,
  getWrongOtpFlags,
} from './reportQueriesLocal';

const MIN_DETAILS_LENGTH = 10;

function verifyParticipants(db, listing, actorId, reportedId) {
  const actorHasReq = db.requests.some(
    (req) => req.listingId === listing.id && req.buyerId === actorId
  );
  const targetHasReq = db.requests.some(
    (req) => req.listingId === listing.id && req.buyerId === reportedId
  );
  return (
    (listing.sellerId === actorId && targetHasReq) ||
    (actorHasReq && listing.sellerId === reportedId)
  );
}

function buildReportIdentityFields({ listing, actor, reportedUser, reason, details, urgencyData }) {
  return {
    id: generateId('rep'),
    listingId: listing.id,
    listingTitle: listing.itemName,
    reporterId: actor.id,
    reporterRegId: actor.regId,
    reportedUserId: reportedUser.id,
    reportedRegId: reportedUser.regId,
    reportedHallTicket: reportedUser.hallTicketNo || '',
    reason,
    details,
    urgency: urgencyData.urgency,
    urgencyReasons: urgencyData.urgencyReasons,
  };
}

function createReportEntity(
  db,
  { listing, actor, reportedUser, reason, details, urgencyData, nowIso }
) {
  const sellerUser = db.users.find((usr) => usr.id === listing.sellerId) || null;
  const lockedBuyerUser = listing.lockedBuyerId
    ? db.users.find((usr) => usr.id === listing.lockedBuyerId) || null
    : null;
  const evidenceSnapshot = buildEvidenceSnapshot({
    listing,
    requests: db.requests,
    sellerUser,
    lockedBuyerUser,
    capturedAt: nowIso,
  });
  return {
    ...buildReportIdentityFields({ listing, actor, reportedUser, reason, details, urgencyData }),
    evidenceSnapshot,
    status: 'Open',
    resolutionNote: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: nowIso,
  };
}

function hasExistingReport(db, actorId, targetId, listingId) {
  return db.reports.some(
    (rep) =>
      rep.reporterId === actorId && rep.reportedUserId === targetId && rep.listingId === listingId
  );
}

function resolveReportTargets(db, actorId, params) {
  const actor = db.users.find((usr) => usr.id === actorId);
  const listing = db.listings.find((item) => item.id === params.listingId);
  const reportedUser = db.users.find((usr) => usr.id === params.reportedUserId);
  const validParties = actor && listing && reportedUser && reportedUser.id !== actor.id;
  return validParties ? { actor, listing, reportedUser } : null;
}

function validateReportRequest(db, actorId, params) {
  const parties = resolveReportTargets(db, actorId, params);
  if (!parties) {
    return { error: 'Invalid transaction parties for report.' };
  }
  if (!verifyParticipants(db, parties.listing, parties.actor.id, parties.reportedUser.id)) {
    return { error: 'Reports are allowed only against a student in your own order or queue.' };
  }
  if (hasExistingReport(db, parties.actor.id, parties.reportedUser.id, parties.listing.id)) {
    return { error: 'You have already submitted a report for this transaction.' };
  }
  const hasDetails = String(params.details || '').trim().length >= MIN_DETAILS_LENGTH;
  return String(params.reason || '').trim() && hasDetails
    ? { error: null, ...parties }
    : { error: 'Select a reason and enter at least 10 characters of details.' };
}

function commitNewReport(
  db,
  { listing, actor, reportedUser, reason, cleanDetails, urgencyData, nowIso }
) {
  const newRep = createReportEntity(db, {
    listing,
    actor,
    reportedUser,
    reason: reason.trim(),
    details: cleanDetails,
    urgencyData,
    nowIso,
  });
  db.reports.unshift(newRep);
  recordAuditEvent(db, {
    eventType: 'REPORT_FILED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: reportedUser.regId,
    note: `${urgencyData.urgency}-urgency report submitted for ${newRep.reason}.`,
    createdAt: nowIso,
  });
  writeDb(db);
  return newRep;
}

/**
 * File a safety or conduct report against a transaction counterparty with frozen evidence capture.
 *
 * @param {string} actorId - Reporting student ID.
 * @param {object} params - Report parameters (`listingId`, `reportedUserId`, `reason`, `details`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Created report.
 */
export async function submitReport(actorId, params) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);
  const check = validateReportRequest(db, actorId, params);
  if (check.error) {
    if (locksChanged) {
      writeDb(db);
    }
    return { ok: false, data: null, error: check.error };
  }
  const cleanDetails = String(params.details || '').trim();
  const newRep = commitNewReport(db, {
    listing: check.listing,
    actor: check.actor,
    reportedUser: check.reportedUser,
    reason: params.reason,
    cleanDetails,
    urgencyData: sharedClassifyUrgency({ reason: params.reason, details: cleanDetails }),
    nowIso: getClockIso(),
  });
  return { ok: true, data: { report: newRep }, error: null };
}

function validateLockedHelpContext(db, actorId, listingId) {
  const actor = db.users.find((usr) => usr.id === actorId);
  const listing = db.listings.find((item) => item.id === listingId);
  if (!actor || !listing || listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    return { error: 'Need help escalation is available on active locked meet-ups only.' };
  }
  const isSeller = listing.sellerId === actor.id;
  if (!isSeller && listing.lockedBuyerId !== actor.id) {
    return { error: 'Only the seller or locked buyer on this meet-up can trigger Need help.' };
  }
  return { error: null, actor, listing, isSeller };
}

function buildNeedHelpCase(db, { actor, listing, reportedUser, cleanDetails, nowIso }) {
  const reason = 'Safety or privacy concern';
  return createReportEntity(db, {
    listing,
    actor,
    reportedUser,
    reason,
    details: cleanDetails,
    urgencyData: sharedClassifyUrgency({ reason, details: cleanDetails, isNeedHelp: true }),
    nowIso,
  });
}

function recordHelpEscalation(db, { actor, listing, isSeller, details }) {
  const reportedUser = db.users.find(
    (usr) => usr.id === (isSeller ? listing.lockedBuyerId : listing.sellerId)
  );
  const cleanDetails =
    String(details || '').trim() ||
    'Immediate help requested via Need help button during active campus meet-up.';
  const currentIso = getClockIso();
  const created = buildNeedHelpCase(db, {
    actor,
    listing,
    reportedUser,
    cleanDetails,
    nowIso: currentIso,
  });
  db.reports.unshift(created);
  recordAuditEvent(db, {
    eventType: 'NEED_HELP_ESCALATED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: reportedUser ? reportedUser.regId : '',
    note: `Need help button triggered; High-urgency case ${created.id} opened.`,
    createdAt: currentIso,
  });
  writeDb(db);
  return created;
}

/**
 * Trigger high-urgency Need help escalation on an active locked meet-up and open the faculty case file.
 *
 * @param {string} actorId - Reporter student ID.
 * @param {object} [params={}] - Escalation inputs (`listingId`, `details`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} High-urgency report.
 */
export async function requestHelpOnLockedMeetup(actorId, params = {}) {
  const db = readDb();
  const check = validateLockedHelpContext(db, actorId, params.listingId);
  if (check.error) {
    return { ok: false, data: null, error: check.error };
  }
  const existing = db.reports.find(
    (rep) =>
      rep.listingId === check.listing.id &&
      rep.reporterId === check.actor.id &&
      rep.status === 'Open'
  );
  if (existing) {
    return { ok: true, data: { report: existing, existing: true }, error: null };
  }
  const created = recordHelpEscalation(db, { ...check, details: params.details });
  return { ok: true, data: { report: created, existing: false }, error: null };
}

export {
  getAuditEvents,
  getReportCaseFile,
  getReports,
  getStats,
  getWrongOtpFlags,
  resolveReport,
  suspendUser,
};
