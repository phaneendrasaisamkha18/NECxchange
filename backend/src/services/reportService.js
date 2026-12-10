/**
 * @file Moderation, anti-ragging case filing, written faculty resolution, and 2-month suspension mutations.
 * @description Implements frozen evidence capture, Need help escalation, and delegates read queries cleanly.
 * @module @necxchange/backend/services/reportService
 */

import { buildEvidenceSnapshot, classifyReportUrgency } from '@necxchange/shared';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import { sanitizePlainText } from '../utils/sanitize.js';
import { generateEntityId } from '../utils/timingSafe.js';
import { appendAuditEvent } from './queueMutations.js';
import { handleSuspendUserMutation, resolveReportByNote } from './reportAdminMutations.js';
import { fetchCaseFileDetails, fetchReportsList, fetchStatsWithCache } from './reportQueries.js';
import { sanitizeReportForReporter } from './serializers.js';

function verifyPartiesInListing(ctx) {
  const { indexes, listing, actor, reportedUser } = ctx;
  const listingReqs = indexes.requestsByListing.get(listing.id) || [];
  const actorHasReq = listingReqs.some((req) => req.buyerId === actor.id);
  const targetHasReq = listingReqs.some((req) => req.buyerId === reportedUser.id);
  return (
    (listing.sellerId === actor.id && targetHasReq) ||
    (actorHasReq && listing.sellerId === reportedUser.id)
  );
}

function buildCaseHeader({ listing, actor, reportedUser, reason, details, urgencyData }) {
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
  };
}

function buildCaseRecord(ctx) {
  const { state, indexes, listing, nowIso } = ctx;
  const lockedBuyerUser = listing.lockedBuyerId
    ? indexes.usersById.get(listing.lockedBuyerId) || null
    : null;
  return {
    ...buildCaseHeader(ctx),
    evidenceSnapshot: buildEvidenceSnapshot({
      listing,
      requests: state.requests,
      sellerUser: indexes.usersById.get(listing.sellerId) || null,
      lockedBuyerUser,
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
    throw new ForbiddenError(
      'Reports are allowed only against a student in your own order or queue.'
    );
  }
  const dup = state.reports.some(
    (rep) =>
      rep.reporterId === actor.id &&
      rep.reportedUserId === reportedUser.id &&
      rep.listingId === listing.id
  );
  if (dup) {
    throw new ConflictError('You have already submitted a report for this transaction.');
  }
  return { listing, reportedUser };
}

function handleSubmitReportMutation(ctx) {
  const { state, indexes, actor, listingId, reportedUserId, reason, details, nowIso } = ctx;
  const { listing, reportedUser } = assertReportTargets(state, indexes, actor, {
    listingId,
    reportedUserId,
  });
  const cleanDetails = sanitizePlainText(details);
  const created = buildCaseRecord({
    state,
    indexes,
    listing,
    actor,
    reportedUser,
    reason,
    details: cleanDetails,
    urgencyData: classifyReportUrgency({ reason, details: cleanDetails }),
    nowIso,
  });
  state.reports.unshift(created);
  appendAuditEvent(state, {
    eventType: 'REPORT_FILED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: reportedUser.regId,
    note: `${created.urgency}-urgency report submitted for ${reason}.`,
    createdAt: nowIso,
  });
  return { report: sanitizeReportForReporter(created) };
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
    throw new ForbiddenError(
      'Only the seller or locked buyer on this meet-up can trigger Need help.'
    );
  }
  return { listing, isSeller };
}

function createHelpCaseRecord({ state, indexes, listing, isSeller, actor, details, nowIso }) {
  const reportedUser = indexes.usersById.get(isSeller ? listing.lockedBuyerId : listing.sellerId);
  const cleanDetails =
    sanitizePlainText(details) ||
    'Immediate help triggered via locked meet-up Need help button during active campus handover.';
  const urgencyData = classifyReportUrgency({
    reason: 'Safety or privacy concern',
    details: cleanDetails,
    isNeedHelp: true,
  });
  return {
    reportedUser,
    created: buildCaseRecord({
      state,
      indexes,
      listing,
      actor,
      reportedUser,
      reason: 'Safety or privacy concern',
      details: cleanDetails,
      urgencyData,
      nowIso,
    }),
  };
}

function handleNeedHelpMutation(ctx) {
  const { state, indexes, actor, listingId, details, nowIso } = ctx;
  const { listing, isSeller } = assertLockedParticipantForHelp(indexes, actor, listingId);
  const existing = state.reports.find(
    (rep) => rep.listingId === listing.id && rep.reporterId === actor.id && rep.status === 'Open'
  );
  if (existing) {
    return { report: sanitizeReportForReporter(existing), existing: true };
  }
  const { reportedUser, created } = createHelpCaseRecord({
    state,
    indexes,
    listing,
    isSeller,
    actor,
    details,
    nowIso,
  });
  state.reports.unshift(created);
  appendAuditEvent(state, {
    eventType: 'NEED_HELP_ESCALATED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: reportedUser?.regId || '',
    note: `Need help button triggered; High-urgency case ${created.id} opened for Faculty Desk.`,
    createdAt: nowIso,
  });
  return { report: sanitizeReportForReporter(created), existing: false };
}

function buildAdminReportHandlers(deps) {
  const byTimeDesc = (first, second) =>
    new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
  return {
    getReports: () => fetchReportsList(deps.repo, deps.clock),
    getReportCaseFile: (reportId) => fetchCaseFileDetails(deps.repo, deps.clock, reportId),
    resolveReport: (fields) =>
      deps.repo.mutate(
        (ctx) => resolveReportByNote({ ...ctx, ...fields, nowIso: deps.clock.nowIso() }),
        ['stats']
      ),
    suspendUser: (fields) =>
      deps.repo.mutate(
        (ctx) => handleSuspendUserMutation({ ...ctx, ...fields, nowIso: deps.clock.nowIso() }),
        ['listings', 'stats']
      ),
    getWrongOtpFlags: () => ({
      flags: [...deps.repo.snapshot().state.wrongOtpFlags].sort(
        (first, second) =>
          new Date(second.flaggedAt).getTime() - new Date(first.flaggedAt).getTime()
      ),
    }),
    getAuditEvents: () => ({
      events: [...deps.repo.snapshot().state.auditEvents].sort(byTimeDesc),
    }),
  };
}

/**
 * Create moderation, governance case-file, audit, and impact statistics service operations.
 *
 * @param {{ repo: object, cache: object, clock: object }} deps - Repository, cache, and clock dependencies.
 * @returns {object} Moderation and analytics handlers.
 */
export function createReportService(deps) {
  return {
    submitReport: (actor, fields) =>
      deps.repo.mutate(
        (ctx) =>
          handleSubmitReportMutation({ ...ctx, actor, ...fields, nowIso: deps.clock.nowIso() }),
        ['stats']
      ),
    requestHelpOnLockedMeetup: (actor, fields) =>
      deps.repo.mutate(
        (ctx) => handleNeedHelpMutation({ ...ctx, actor, ...fields, nowIso: deps.clock.nowIso() }),
        ['stats']
      ),
    ...buildAdminReportHandlers(deps),
    getStats: () => fetchStatsWithCache(deps.repo, deps.cache),
  };
}
