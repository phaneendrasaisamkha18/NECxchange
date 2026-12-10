/**
 * @file Read-only governance case-file queries, wrong-OTP flag listing, audit feed, and cached stats.
 * @description Uses O(1) secondary indexes and LRU+TTL caching cleanly separated from mutations.
 * @module @necxchange/backend/services/reportQueries
 */

import { computeImpactStats } from '@necxchange/shared';
import { CACHE_STATS_TTL_MS } from '../config/constants.js';
import { NotFoundError } from '../utils/errors.js';
import { sanitizeListingForViewer, sanitizeReportForFaculty, sanitizeUser } from './serializers.js';

function compareReportsByPriority(first, second) {
  if (first.status !== second.status) {
    return first.status === 'Open' ? -1 : 1;
  }
  if (first.urgency !== second.urgency) {
    return first.urgency === 'High' ? -1 : 1;
  }
  return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

/**
 * List moderation reports sorted by status (`Open` first), urgency (`High` first), and recency.
 *
 * @param {object} repo - Repository handle.
 * @param {object} clock - Injected clock.
 * @returns {{ reports: Array<object> }} Sorted moderation queue.
 */
export function fetchReportsList(repo, clock) {
  const { state, indexes } = repo.snapshot();
  const nowMs = clock.nowMs();
  const reports = state.reports
    .map((rep) => {
      const target = indexes.usersById.get(rep.reportedUserId);
      const suspended =
        Boolean(target?.suspendedUntil) && new Date(target.suspendedUntil).getTime() > nowMs;
      return sanitizeReportForFaculty(rep, {
        reportedUserName: target?.fullName || 'Unknown Student',
        reportedUserSuspendedUntil: suspended ? target.suspendedUntil : null,
      });
    })
    .sort(compareReportsByPriority);
  return { reports };
}

function projectCaseReportHeader(rep, reportedUser, nowMs) {
  const hasSuspension = Boolean(reportedUser && reportedUser.suspendedUntil);
  const isSuspended = hasSuspension && new Date(reportedUser.suspendedUntil).getTime() > nowMs;
  return sanitizeReportForFaculty(rep, {
    reportedUserName: reportedUser ? reportedUser.fullName : 'Unknown Student',
    reportedUserSuspendedUntil: isSuspended ? reportedUser.suspendedUntil : null,
  });
}

function byCreatedAsc(first, second) {
  return new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime();
}

function byCreatedDesc(first, second) {
  return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

function sortPriorFlagsDesc(flags) {
  return [...flags].sort(
    (first, second) => new Date(second.flaggedAt).getTime() - new Date(first.flaggedAt).getTime()
  );
}

function collectCaseHistoryBundles(indexes, rep) {
  const priorReports = (indexes.reportsByReportedUser.get(rep.reportedUserId) || [])
    .filter((item) => item.id !== rep.id)
    .sort(byCreatedDesc)
    .map((item) => sanitizeReportForFaculty(item));
  const rawListing = indexes.listingsById.get(rep.listingId) || null;
  return {
    listing: rawListing ? sanitizeListingForViewer(rawListing, null, true) : null,
    timeline: [...(indexes.auditByListing.get(rep.listingId) || [])].sort(byCreatedAsc),
    priorReports,
    priorFlags: sortPriorFlagsDesc(indexes.flagsByBuyer.get(rep.reportedUserId) || []),
  };
}

/**
 * Load a complete faculty case file with timeline, prior flags, prior reports, and frozen evidence.
 *
 * @param {object} repo - Repository handle.
 * @param {object} clock - Injected clock.
 * @param {string} reportId - Report identifier.
 * @returns {object} Complete case file bundle.
 * @throws {NotFoundError} When report ID does not exist.
 */
export function fetchCaseFileDetails(repo, clock, reportId) {
  const { indexes } = repo.snapshot();
  const rep = indexes.reportsById.get(reportId);
  if (!rep) {
    throw new NotFoundError('Case file not found.');
  }
  const reportedUser = indexes.usersById.get(rep.reportedUserId) || null;
  const reporterUser = indexes.usersById.get(rep.reporterId) || null;

  return {
    report: projectCaseReportHeader(rep, reportedUser, clock.nowMs()),
    reportedUser: sanitizeUser(reportedUser),
    reporterUser: sanitizeUser(reporterUser),
    ...collectCaseHistoryBundles(indexes, rep),
  };
}

/**
 * Compute or fetch cached campus impact statistics and KPI metrics.
 *
 * @param {object} repo - Repository handle.
 * @param {object|null} cache - LRU+TTL cache.
 * @returns {{ stats: object }} Cached or freshly computed impact stats.
 */
export function fetchStatsWithCache(repo, cache) {
  const cached = cache ? cache.get('stats:summary') : null;
  if (cached) {
    return { stats: cached };
  }
  const { state } = repo.snapshot();
  const stats = computeImpactStats({
    listings: state.listings,
    reports: state.reports,
    wrongOtpFlags: state.wrongOtpFlags,
    users: state.users,
  });
  if (cache) {
    cache.set('stats:summary', stats, { ttlMs: CACHE_STATS_TTL_MS, tags: ['stats'] });
  }
  return { stats };
}
