/**
 * @file Moderation, anti-ragging case filing, written faculty resolution, and 2-month suspension mutations.
 * @description Implements frozen evidence capture, Need help escalation, and delegates read queries cleanly.
 * @module @necxchange/backend/services/reportService
 */

import {
  addMonthsIso,
  buildEvidenceSnapshot,
  classifyReportUrgency,
  SUSPENSION_MONTHS,
} from '@necxchange/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { sanitizePlainText } from '../utils/sanitize.js';
import { generateEntityId } from '../utils/timingSafe.js';
import { appendAuditEvent, appendNotification } from './queueMutations.js';
import { fetchCaseFileDetails, fetchReportsList, fetchStatsWithCache } from './reportQueries.js';
import { sanitizeUser } from './serializers.js';

function verifyPartiesInListing(ctx) {
  const { indexes, listing, actor, reportedUser } = ctx;
  const listingReqs = indexes.requestsByListing.get(listing.id) || [];
  const actorHasReq = listingReqs.some((req) => req.buyerId === actor.id);
  const targetHasReq = listingReqs.some((req) => req.buyerId === reportedUser.id);
  return (listing.sellerId === actor.id && targetHasReq) || (actorHasReq && listing.sellerId === reportedUser.id);
}

function buildCaseRecord(ctx) {
  const { state, indexes, listing, actor, reportedUser, reason, details, urgencyData, nowIso } = ctx;
  return {
    id: generateEntityId('rep'),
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
    evidenceSnapshot: buildEvidenceSnapshot({
      listing,
      requests: state.requests,
      sellerUser: indexes.usersById.get(listing.sellerId) || null,
      lockedBuyerUser: listing.lockedBuyerId ? indexes.usersById.get(listing.lockedBuyerId) || null : null,
      capturedAt: nowIso,
    }),
    status: 'Open',
    resolutionNote: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: nowIso,
  };
}

function assertReportTargets(state, indexes, actor, { listingId, reportedUserId }) {
  const listing = indexes.listingsById.get(listingId);
  if (!listing) {
    throw new NotFoundError('Related listing not found.');
  }
  if (reportedUserId === actor.id) {
    throw new ValidationError('You cannot report your own account.');
  }
  const reportedUser = indexes.usersById.get(reportedUserId);
  if (!reportedUser) {
    throw new NotFoundError('Reported student record not found.');
  }
  if (!verifyPartiesInListing({ indexes, listing, actor, reportedUser })) {
    throw new ForbiddenError('Reports are allowed only against a student in your own order or queue.');
  }
  if (state.reports.some((rep) => rep.reporterId === actor.id && rep.reportedUserId === reportedUser.id && rep.listingId === listing.id)) {
    throw new ConflictError('You have already submitted a report for this transaction.');
  }
  return { listing, reportedUser };
}

function handleSubmitReportMutation(ctx) {
  const { state, indexes, actor, listingId, reportedUserId, reason, details, nowIso } = ctx;
  const { listing, reportedUser } = assertReportTargets(state, indexes, actor, { listingId, reportedUserId });
  const cleanDetails = sanitizePlainText(details);
  const urgencyData = classifyReportUrgency({ reason, details: cleanDetails });
  const created = buildCaseRecord({ state, indexes, listing, actor, reportedUser, reason, details: cleanDetails, urgencyData, nowIso });
  state.reports.unshift(created);
  appendAuditEvent(state, { eventType: 'REPORT_FILED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: reportedUser.regId, note: `${created.urgency}-urgency report submitted for ${reason}.`, createdAt: nowIso });
  return { report: created };
}

function assertLockedParticipantForHelp(indexes, actor, listingId) {
  const listing = indexes.listingsById.get(listingId);
  if (!listing) {
    throw new NotFoundError('Listing not found.');
  }
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    throw new ConflictError('Need help escalation is available on active locked meet-ups only.');
  }
  const isSeller = listing.sellerId === actor.id;
  if (!isSeller && listing.lockedBuyerId !== actor.id) {
    throw new ForbiddenError('Only the seller or locked buyer on this meet-up can trigger Need help.');
  }
  return { listing, isSeller };
}

function handleNeedHelpMutation(ctx) {
  const { state, indexes, actor, listingId, details, nowIso } = ctx;
  const { listing, isSeller } = assertLockedParticipantForHelp(indexes, actor, listingId);
  const existing = state.reports.find((rep) => rep.listingId === listing.id && rep.reporterId === actor.id && rep.status === 'Open');
  if (existing) {
    return { report: existing, existing: true };
  }
  const reportedUser = indexes.usersById.get(isSeller ? listing.lockedBuyerId : listing.sellerId);
  const cleanDetails = sanitizePlainText(details) || 'Immediate help triggered via locked meet-up Need help button during active campus handover.';
  const urgencyData = classifyReportUrgency({ reason: 'Safety or privacy concern', details: cleanDetails, isNeedHelp: true });
  const created = buildCaseRecord({ state, indexes, listing, actor, reportedUser, reason: 'Safety or privacy concern', details: cleanDetails, urgencyData, nowIso });
  state.reports.unshift(created);
  appendAuditEvent(state, { eventType: 'NEED_HELP_ESCALATED', listingId: listing.id, listingTitle: listing.itemName, actorRegId: actor.regId, targetRegId: reportedUser?.regId || '', note: `Need help button triggered; High-urgency case ${created.id} opened for Faculty Desk.`, createdAt: nowIso });
  return { report: created, existing: false };
}

function cancelActiveRequestsAndResolveCase({ state, indexes, user, reportId, cleanNote, suspendedUntil, nowIso }) {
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

function handleSuspendUserMutation(ctx) {
  const { state, indexes, userId, reportId, note, nowIso } = ctx;
  const user = indexes.usersById.get(userId);
  if (!user) {
    throw new NotFoundError('Student account not found.');
  }
  const cleanNote = sanitizePlainText(note);
  const suspendedUntil = addMonthsIso(nowIso, SUSPENSION_MONTHS);
  Object.assign(user, { suspendedUntil });
  const linkedRep = cancelActiveRequestsAndResolveCase({ state, indexes, user, reportId, cleanNote, suspendedUntil, nowIso });
  appendNotification(state, { userId: user.id, type: 'system', title: 'Account Suspended for 2 Months', message: `NEC Faculty suspended ${user.regId} until ${suspendedUntil}. Note: ${cleanNote}`, listingId: linkedRep?.listingId || null, createdAt: nowIso });
  appendAuditEvent(state, { eventType: 'USER_SUSPENDED_2M', listingId: linkedRep?.listingId || null, listingTitle: linkedRep?.listingTitle || 'Campus Conduct Governance', actorRegId: 'FACULTY_ADMIN', targetRegId: user.regId, note: `2-month suspension until ${suspendedUntil}. Faculty note: ${cleanNote}`, createdAt: nowIso });
  return { user: sanitizeUser(user), suspendedUntil };
}

function resolveReportByNote(ctx) {
  const { state, indexes, reportId, note, nowIso } = ctx;
  const rep = indexes.reportsById.get(reportId);
  if (!rep) {
    throw new NotFoundError('Report not found.');
  }
  const cleanNote = sanitizePlainText(note);
  Object.assign(rep, { status: 'Resolved', resolutionNote: cleanNote, resolvedAt: nowIso, resolvedBy: 'Faculty Governance Admin' });
  appendAuditEvent(state, { eventType: 'REPORT_RESOLVED', listingId: rep.listingId, listingTitle: rep.listingTitle, actorRegId: 'FACULTY_ADMIN', targetRegId: rep.reportedRegId, note: `Report resolved. Faculty note: ${cleanNote}`, createdAt: nowIso });
  return { report: rep };
}

/**
 * Create moderation, governance case-file, audit, and impact statistics service operations.
 *
 * @param {{ repo: object, cache: object, clock: object }} deps - Repository, cache, and clock dependencies.
 * @returns {object} Moderation and analytics handlers.
 */
export function createReportService(deps) {
  const byTimeDesc = (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
  return {
    submitReport: (actor, fields) => deps.repo.mutate((ctx) => handleSubmitReportMutation({ ...ctx, actor, ...fields, nowIso: deps.clock.nowIso() }), ['stats']),
    requestHelpOnLockedMeetup: (actor, fields) => deps.repo.mutate((ctx) => handleNeedHelpMutation({ ...ctx, actor, ...fields, nowIso: deps.clock.nowIso() }), ['stats']),
    getReports: () => fetchReportsList(deps.repo, deps.clock),
    getReportCaseFile: (reportId) => fetchCaseFileDetails(deps.repo, deps.clock, reportId),
    resolveReport: (fields) => deps.repo.mutate((ctx) => resolveReportByNote({ ...ctx, ...fields, nowIso: deps.clock.nowIso() }), ['stats']),
    suspendUser: (fields) => deps.repo.mutate((ctx) => handleSuspendUserMutation({ ...ctx, ...fields, nowIso: deps.clock.nowIso() }), ['listings', 'stats']),
    getWrongOtpFlags: () => ({ flags: [...deps.repo.snapshot().state.wrongOtpFlags].sort((first, second) => new Date(second.flaggedAt).getTime() - new Date(first.flaggedAt).getTime()) }),
    getAuditEvents: () => ({ events: [...deps.repo.snapshot().state.auditEvents].sort(byTimeDesc) }),
    getStats: () => fetchStatsWithCache(deps.repo, deps.cache),
  };
}
