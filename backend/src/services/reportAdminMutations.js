/**
 * @file Faculty admin moderation mutations (case resolution & 2-month account suspensions).
 * @description Keeps `reportService` concise and modular under function/file size limits.
 * @module @necxchange/backend/services/reportAdminMutations
 */

import { addMonthsIso, SUSPENSION_MONTHS } from '@necxchange/shared';
import { NotFoundError } from '../utils/errors.js';
import { sanitizePlainText } from '../utils/sanitize.js';
import { appendAuditEvent, appendNotification } from './queueMutations.js';
import { sanitizeReportForFaculty, sanitizeUser } from './serializers.js';

function cancelUserRequestsAndResolve(ctx) {
  const { state, indexes, user, reportId, cleanNote, suspendedUntil, nowIso } = ctx;
  for (const req of state.requests) {
    if (req.buyerId === user.id && (req.status === 'pending' || req.status === 'locked')) {
      Object.assign(req, { status: 'cancelled', updatedAt: nowIso });
    }
  }
  const linkedRep = reportId ? indexes.reportsById.get(reportId) : null;
  if (linkedRep) {
    Object.assign(linkedRep, {
      status: 'Resolved',
      resolutionNote: `2-Month Suspension Applied (${suspendedUntil}). Note: ${cleanNote}`,
      resolvedAt: nowIso,
      resolvedBy: 'Faculty Governance Admin',
    });
  }
  return linkedRep;
}

function recordSuspensionNotices(state, { user, linkedRep, cleanNote, suspendedUntil, nowIso }) {
  appendNotification(state, {
    userId: user.id,
    type: 'system',
    title: 'Account Suspended for 2 Months',
    message: `NEC Faculty suspended ${user.regId} until ${suspendedUntil}. Faculty note: ${cleanNote}`,
    listingId: null,
    createdAt: nowIso,
  });
  appendAuditEvent(state, {
    eventType: 'USER_SUSPENDED_2M',
    listingId: linkedRep?.listingId || null,
    listingTitle: linkedRep?.listingTitle || 'Campus Conduct Governance',
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: user.regId,
    note: `2-month suspension until ${suspendedUntil}. Faculty note: ${cleanNote}`,
    createdAt: nowIso,
  });
}

/**
 * Suspend a reported student account for 2 months, withdraw active requests, and log audit notice.
 *
 * @param {object} ctx - Repository mutation context and suspension parameters.
 * @returns {{ user: object, suspendedUntil: string }} Sanitized user and ban expiration timestamp.
 */
export function handleSuspendUserMutation(ctx) {
  const { state, indexes, userId, reportId, note, nowIso } = ctx;
  const user = indexes.usersById.get(userId);
  if (!user) {
    throw new NotFoundError('Student account not found.');
  }
  const cleanNote = sanitizePlainText(note);
  const suspendedUntil = addMonthsIso(nowIso, SUSPENSION_MONTHS);
  Object.assign(user, { suspendedUntil });
  const linkedRep = cancelUserRequestsAndResolve({
    state,
    indexes,
    user,
    reportId,
    cleanNote,
    suspendedUntil,
    nowIso,
  });
  recordSuspensionNotices(state, { user, linkedRep, cleanNote, suspendedUntil, nowIso });
  return { user: sanitizeUser(user), suspendedUntil };
}

/**
 * Resolve an open faculty report case with a mandatory written note.
 *
 * @param {object} ctx - Repository mutation context and resolution parameters.
 * @returns {{ report: object }} Updated report record.
 */
export function resolveReportByNote(ctx) {
  const { state, indexes, reportId, note, nowIso } = ctx;
  const rep = indexes.reportsById.get(reportId);
  if (!rep) {
    throw new NotFoundError('Report not found.');
  }
  const cleanNote = sanitizePlainText(note);
  Object.assign(rep, {
    status: 'Resolved',
    resolutionNote: cleanNote,
    resolvedAt: nowIso,
    resolvedBy: 'Faculty Governance Admin',
  });
  appendAuditEvent(state, {
    eventType: 'REPORT_RESOLVED',
    listingId: rep.listingId,
    listingTitle: rep.listingTitle,
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: rep.reportedRegId,
    note: `Report resolved. Faculty note: ${cleanNote}`,
    createdAt: nowIso,
  });
  return { report: sanitizeReportForFaculty(rep) };
}
