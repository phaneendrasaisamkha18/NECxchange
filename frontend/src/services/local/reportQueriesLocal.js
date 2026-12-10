/**
 * @file Local offline-mode moderation queries, Wrong-OTP flags, audit trail, and impact stats.
 * @description Split cleanly from reportLocal mutations to satisfy function length and complexity rules.
 * @module @necxchange/frontend/services/local/reportQueriesLocal
 */

import { computeImpactStats } from '@necxchange/shared';
import { nowMs } from '../../lib/clock';
import { readAdminUnlocked, readDb, writeDb } from '../storage';
import { sanitizeUser } from './authLocal';
import { reconcileExpiredLocks } from './queueHelpers';

function compareReportsByPriority(first, second) {
  if (first.status !== second.status) {
    return first.status === 'Open' ? -1 : 1;
  }
  if (first.urgency !== second.urgency) {
    return first.urgency === 'High' ? -1 : 1;
  }
  return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
}

function projectAdminReport(rep, users) {
  const target = users.find((usr) => usr.id === rep.reportedUserId);
  const suspended =
    Boolean(target && target.suspendedUntil) && new Date(target.suspendedUntil).getTime() > nowMs();
  return {
    ...rep,
    reportedUserName: target ? target.fullName : 'Unknown Student',
    reportedUserSuspendedUntil: suspended ? target.suspendedUntil : null,
  };
}

/**
 * Retrieve sorted moderation reports for Faculty Governance Desk.
 *
 * @param {object} [opts={}] - Admin session overrides (`adminVerified`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Reports list.
 */
export async function getReports(opts = {}) {
  if (!opts.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  return {
    ok: true,
    data: {
      reports: db.reports
        .map((rep) => projectAdminReport(rep, db.users))
        .sort(compareReportsByPriority),
    },
    error: null,
  };
}

function lookupCaseParties(db, rep) {
  const reportedUser = db.users.find((usr) => usr.id === rep.reportedUserId) || null;
  const reporterUser = db.users.find((usr) => usr.id === rep.reporterId) || null;
  const listing = db.listings.find((item) => item.id === rep.listingId) || null;
  return { reportedUser, reporterUser, listing };
}

function projectCaseData(db, rep) {
  const { reportedUser, reporterUser, listing } = lookupCaseParties(db, rep);
  const byAsc = (first, second) => Date.parse(first.createdAt) - Date.parse(second.createdAt);
  const byDesc = (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt);
  return {
    report: projectAdminReport(rep, db.users),
    reportedUser: sanitizeUser(reportedUser),
    reporterUser: sanitizeUser(reporterUser),
    listing,
    timeline: (db.auditEvents || []).filter((ev) => ev.listingId === rep.listingId).sort(byAsc),
    priorReports: db.reports
      .filter((item) => item.reportedUserId === rep.reportedUserId && item.id !== rep.id)
      .sort(byDesc),
    priorFlags: db.wrongOtpFlags
      .filter((flag) => flag.buyerId === rep.reportedUserId)
      .sort((first, second) => Date.parse(second.flaggedAt) - Date.parse(first.flaggedAt)),
  };
}

/**
 * Retrieve full case file details, frozen evidence snapshot, prior flags, and timeline.
 *
 * @param {object} [opts={}] - Case query parameters (`adminVerified`, `reportId`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Case file bundle.
 */
export async function getReportCaseFile(opts = {}) {
  if (!opts.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const db = readDb();
  const rep = db.reports.find((item) => item.id === opts.reportId);
  return rep
    ? { ok: true, data: projectCaseData(db, rep), error: null }
    : { ok: false, data: null, error: 'Case file not found.' };
}

/**
 * List 3-strike Wrong-OTP buyer flags ordered newest first.
 *
 * @param {object} [opts={}] - Admin permission override.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Flag list.
 */
export async function getWrongOtpFlags(opts = {}) {
  if (!opts.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const flags = [...readDb().wrongOtpFlags].sort(
    (first, second) => new Date(second.flaggedAt).getTime() - new Date(first.flaggedAt).getTime()
  );
  return { ok: true, data: { flags }, error: null };
}

/**
 * Retrieve immutable campus audit trail events ordered newest first.
 *
 * @param {object} [opts={}] - Admin permission override.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Audit log list.
 */
export async function getAuditEvents(opts = {}) {
  if (!opts.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  const events = [...(db.auditEvents || [])].sort(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
  );
  return { ok: true, data: { events }, error: null };
}

/**
 * Compute sustainability, savings, category breakdown, and governance metrics.
 *
 * @returns {Promise<{ ok: true, data: { stats: object }, error: null }>} Campus KPI metrics.
 */
export async function getStats() {
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  const stats = computeImpactStats({
    listings: db.listings,
    reports: db.reports,
    wrongOtpFlags: db.wrongOtpFlags,
    users: db.users,
  });
  return { ok: true, data: { stats }, error: null };
}
