/**
 * @file Local offline-mode moderation mutations, Need help escalation, resolve, and 2-month suspension.
 * @description Delegates urgency classification and case-file reads cleanly while preserving written-note rules.
 * @module @necxchange/frontend/services/local/reportLocal
 */

import {
  buildEvidenceSnapshot,
  classifyReportUrgency as sharedClassifyUrgency,
  SUSPENSION_MONTHS,
} from '@necxchange/shared';
import { addMonthsIso, formatDate } from '../../lib/format';
import { generateId } from '../cryptoService';
import { readAdminUnlocked, readDb, writeDb } from '../storage';
import { sanitizeUser } from './authLocal';
import { advanceQueueOrReopen, reconcileExpiredLocks, recordAuditEvent } from './queueHelpers';
import { getAuditEvents, getReportCaseFile, getReports, getStats, getWrongOtpFlags } from './reportQueriesLocal';

const MIN_DETAILS_LENGTH = 10;

function verifyParticipants(db, listing, actorId, reportedId) {
  const actorIsSeller = listing.sellerId === actorId;
  const targetIsSeller = listing.sellerId === reportedId;
  const actorHasReq = db.requests.some((req) => req.listingId === listing.id && req.buyerId === actorId);
  const targetHasReq = db.requests.some((req) => req.listingId === listing.id && req.buyerId === reportedId);
  return (actorIsSeller && targetHasReq) || (actorHasReq && targetIsSeller);
}

function createReportEntity(db, fields) {
  const { listing, actor, reportedUser, reason, details, urgencyData, nowIso } = fields;
  const sellerUser = db.users.find((usr) => usr.id === listing.sellerId) || null;
  const lockedBuyerUser = listing.lockedBuyerId ? db.users.find((usr) => usr.id === listing.lockedBuyerId) || null : null;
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
    evidenceSnapshot: buildEvidenceSnapshot({ listing, requests: db.requests, sellerUser, lockedBuyerUser, capturedAt: nowIso }),
    status: 'Open',
    resolutionNote: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: nowIso,
  };
}

function checkReportTargetEntities(db, actorId, params) {
  const actor = db.users.find((usr) => usr.id === actorId);
  const listing = db.listings.find((item) => item.id === params.listingId);
  const reportedUser = db.users.find((usr) => usr.id === params.reportedUserId);
  if (!actor || !listing || !reportedUser || reportedUser.id === actor.id) {
    return { error: 'Invalid transaction parties for report.' };
  }
  if (!verifyParticipants(db, listing, actor.id, reportedUser.id)) {
    return { error: 'Reports are allowed only against a student in your own order or queue.' };
  }
  return { error: null, actor, listing, reportedUser };
}

function validateReportRequest(db, actorId, params) {
  const entityCheck = checkReportTargetEntities(db, actorId, params);
  if (entityCheck.error) {
    return entityCheck;
  }
  const { actor, listing, reportedUser } = entityCheck;
  if (db.reports.some((rep) => rep.reporterId === actor.id && rep.reportedUserId === reportedUser.id && rep.listingId === listing.id)) {
    return { error: 'You have already submitted a report for this transaction.' };
  }
  if (!String(params.reason || '').trim() || String(params.details || '').trim().length < MIN_DETAILS_LENGTH) {
    return { error: 'Select a reason and enter at least 10 characters of details.' };
  }
  return { error: null, actor, listing, reportedUser };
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
  const urgencyData = sharedClassifyUrgency({ reason: params.reason, details: cleanDetails });
  const nowIso = new Date().toISOString();
  const newRep = createReportEntity(db, {
    listing: check.listing,
    actor: check.actor,
    reportedUser: check.reportedUser,
    reason: params.reason.trim(),
    details: cleanDetails,
    urgencyData,
    nowIso,
  });
  db.reports.unshift(newRep);
  recordAuditEvent(db, { eventType: 'REPORT_FILED', listingId: check.listing.id, listingTitle: check.listing.itemName, actorRegId: check.actor.regId, targetRegId: check.reportedUser.regId, note: `${urgencyData.urgency}-urgency report submitted for ${newRep.reason}.`, createdAt: nowIso });
  writeDb(db);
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
  const { actor, listing, isSeller } = check;
  const existing = db.reports.find((rep) => rep.listingId === listing.id && rep.reporterId === actor.id && rep.status === 'Open');
  if (existing) {
    return { ok: true, data: { report: existing, existing: true }, error: null };
  }
  const targetUser = db.users.find((usr) => usr.id === (isSeller ? listing.lockedBuyerId : listing.sellerId));
  const cleanDetails = String(params.details || '').trim() || 'Immediate help requested via Need help button during active campus meet-up.';
  const urgencyData = sharedClassifyUrgency({ reason: 'Safety or privacy concern', details: cleanDetails, isNeedHelp: true });
  const nowIso = new Date().toISOString();
  const created = createReportEntity(db, { listing, actor, reportedUser: targetUser, reason: 'Safety or privacy concern', details: cleanDetails, urgencyData, nowIso });
  db.reports.unshift(created);
  recordAuditEvent(db, { eventType: 'NEED_HELP_ESCALATED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: targetUser ? targetUser.regId : '', note: `Need help button triggered; High-urgency case ${created.id} opened.`, createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { report: created, existing: false }, error: null };
}

function releaseSuspendedBuyerQueue(db, req, nowIso) {
  Object.assign(req, { status: 'cancelled', updatedAt: nowIso });
  const parent = db.listings.find((item) => item.id === req.listingId);
  if (parent && parent.lockedRequestId === req.id) {
    advanceQueueOrReopen(db, parent);
  }
}

function isItemActiveForSeller(item, userId) {
  return item.sellerId === userId && (item.status === 'Available' || item.status === 'Fixed/Locked');
}

function isRequestActiveForBuyer(req, userId) {
  return req.buyerId === userId && (req.status === 'pending' || req.status === 'locked');
}

function clearSuspendedUserItems(db, user, nowIso) {
  for (const item of db.listings) {
    if (isItemActiveForSeller(item, user.id)) {
      Object.assign(item, { status: 'Removed' });
    }
  }
  for (const req of db.requests) {
    if (isRequestActiveForBuyer(req, user.id)) {
      releaseSuspendedBuyerQueue(db, req, nowIso);
    }
  }
}

function validateSuspensionParams(params) {
  if (!params.adminVerified && !readAdminUnlocked()) {
    return 'Admin authorization required.';
  }
  if (!String(params.note || '').trim()) {
    return 'A written faculty note is required before submitting.';
  }
  return null;
}

/**
 * Suspend a student account for 2 months (mandatory written faculty note required).
 *
 * @param {object} [params={}] - Action payload (`adminVerified`, `userId`, `reportId`, `note`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Suspension confirmation.
 */
export async function suspendUser(params = {}) {
  const errMsg = validateSuspensionParams(params);
  if (errMsg) {
    return { ok: false, data: null, error: errMsg };
  }
  const cleanNote = String(params.note).trim();
  const db = readDb();
  const user = db.users.find((usr) => usr.id === params.userId);
  if (!user) {
    return { ok: false, data: null, error: 'Student account not found.' };
  }
  const nowIso = new Date().toISOString();
  const suspendedUntil = addMonthsIso(nowIso, SUSPENSION_MONTHS);
  Object.assign(user, { suspendedUntil });
  clearSuspendedUserItems(db, user, nowIso);
  const linkedRep = params.reportId ? db.reports.find((rep) => rep.id === params.reportId) : null;
  if (linkedRep) {
    Object.assign(linkedRep, { status: 'Resolved', resolutionNote: `2-Month Suspension Applied (${formatDate(suspendedUntil)}). Note: ${cleanNote}`, resolvedAt: nowIso, resolvedBy: 'Faculty Governance Admin' });
  }
  recordAuditEvent(db, { eventType: 'USER_SUSPENDED_2M', listingId: linkedRep ? linkedRep.listingId : null, listingTitle: linkedRep ? linkedRep.listingTitle : 'Conduct Governance', actorRegId: 'FACULTY_ADMIN', targetRegId: user.regId, note: `2-month suspension until ${formatDate(suspendedUntil)}. Faculty note: ${cleanNote}`, createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { user: sanitizeUser(user), suspendedUntil }, error: null };
}

/**
 * Resolve an open report with a mandatory written faculty note.
 *
 * @param {object} [params={}] - Resolve inputs (`adminVerified`, `reportId`, `note`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Resolved report.
 */
export async function resolveReport(params = {}) {
  if (!params.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const cleanNote = String(params.note || '').trim();
  if (!cleanNote) {
    return { ok: false, data: null, error: 'A written faculty note is required before submitting.' };
  }
  const db = readDb();
  const rep = db.reports.find((item) => item.id === params.reportId);
  if (!rep) {
    return { ok: false, data: null, error: 'Report not found.' };
  }
  const nowIso = new Date().toISOString();
  Object.assign(rep, { status: 'Resolved', resolutionNote: cleanNote, resolvedAt: nowIso, resolvedBy: 'Faculty Governance Admin' });
  recordAuditEvent(db, { eventType: 'REPORT_RESOLVED', listingId: rep.listingId, listingTitle: rep.listingTitle, actorRegId: 'FACULTY_ADMIN', targetRegId: rep.reportedRegId, note: `Report resolved. Faculty note: ${cleanNote}`, createdAt: nowIso });
  writeDb(db);
  return { ok: true, data: { report: rep }, error: null };
}

export { getAuditEvents, getReportCaseFile, getReports, getStats, getWrongOtpFlags };
