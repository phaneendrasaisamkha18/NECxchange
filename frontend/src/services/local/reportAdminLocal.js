/**
 * @file Local offline-mode faculty case resolution and 2-month suspension handlers.
 * @description Split from `reportLocal` cleanly under strict line limits while preserving written-note guards.
 * @module @necxchange/frontend/services/local/reportAdminLocal
 */

import { SUSPENSION_MONTHS } from '@necxchange/shared';
import { nowIso as getClockIso } from '../../lib/clock';
import { addMonthsIso, formatDate } from '../../lib/format';
import { readAdminUnlocked, readDb, writeDb } from '../storage';
import { sanitizeUser } from './authLocal';
import { advanceQueueOrReopen, recordAuditEvent } from './queueHelpers';

function releaseSuspendedBuyerQueue(db, req, nowIso) {
  Object.assign(req, { status: 'cancelled', updatedAt: nowIso });
  const parent = db.listings.find((item) => item.id === req.listingId);
  if (parent && parent.lockedRequestId === req.id) {
    advanceQueueOrReopen(db, parent);
  }
}

function withdrawActiveUserListings(db, userId) {
  for (const item of db.listings) {
    if (
      item.sellerId === userId &&
      (item.status === 'Available' || item.status === 'Fixed/Locked')
    ) {
      Object.assign(item, { status: 'Removed' });
    }
  }
}

function clearSuspendedUserItems(db, user, nowIso) {
  withdrawActiveUserListings(db, user.id);
  for (const req of db.requests) {
    if (req.buyerId === user.id && (req.status === 'pending' || req.status === 'locked')) {
      releaseSuspendedBuyerQueue(db, req, nowIso);
    }
  }
}

function validateAdminNoteParams(params) {
  if (!params.adminVerified && !readAdminUnlocked()) {
    return 'Admin authorization required.';
  }
  if (!String(params.note || '').trim()) {
    return 'A written faculty note is required before submitting.';
  }
  return null;
}

function applySuspensionAudit({ db, user, linkedRep, cleanNote, suspendedUntil, nowIso }) {
  if (linkedRep) {
    Object.assign(linkedRep, {
      status: 'Resolved',
      resolutionNote: `2-Month Suspension Applied (${formatDate(suspendedUntil)}). Note: ${cleanNote}`,
      resolvedAt: nowIso,
      resolvedBy: 'Faculty Governance Admin',
    });
  }
  recordAuditEvent(db, {
    eventType: 'USER_SUSPENDED_2M',
    listingId: linkedRep ? linkedRep.listingId : null,
    listingTitle: linkedRep ? linkedRep.listingTitle : 'Conduct Governance',
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: user.regId,
    note: `2-month suspension until ${formatDate(suspendedUntil)}. Faculty note: ${cleanNote}`,
    createdAt: nowIso,
  });
}

/**
 * Suspend a student account for 2 months (mandatory written faculty note required).
 *
 * @param {object} [params={}] - Action payload (`adminVerified`, `userId`, `reportId`, `note`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Suspension confirmation.
 */
export async function suspendUser(params = {}) {
  const errMsg = validateAdminNoteParams(params);
  if (errMsg) {
    return { ok: false, data: null, error: errMsg };
  }
  const cleanNote = String(params.note).trim();
  const db = readDb();
  const user = db.users.find((usr) => usr.id === params.userId);
  if (!user) {
    return { ok: false, data: null, error: 'Student account not found.' };
  }
  const currentIso = getClockIso();
  const suspendedUntil = addMonthsIso(currentIso, SUSPENSION_MONTHS);
  Object.assign(user, { suspendedUntil });
  clearSuspendedUserItems(db, user, currentIso);
  const linkedRep = params.reportId ? db.reports.find((rep) => rep.id === params.reportId) : null;
  applySuspensionAudit({ db, user, linkedRep, cleanNote, suspendedUntil, nowIso: currentIso });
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
  const errMsg = validateAdminNoteParams(params);
  if (errMsg) {
    return { ok: false, data: null, error: errMsg };
  }
  const cleanNote = String(params.note).trim();
  const db = readDb();
  const rep = db.reports.find((item) => item.id === params.reportId);
  if (!rep) {
    return { ok: false, data: null, error: 'Report not found.' };
  }
  const currentIso = getClockIso();
  Object.assign(rep, {
    status: 'Resolved',
    resolutionNote: cleanNote,
    resolvedAt: currentIso,
    resolvedBy: 'Faculty Governance Admin',
  });
  recordAuditEvent(db, {
    eventType: 'REPORT_RESOLVED',
    listingId: rep.listingId,
    listingTitle: rep.listingTitle,
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: rep.reportedRegId,
    note: `Report resolved. Faculty note: ${cleanNote}`,
    createdAt: currentIso,
  });
  writeDb(db);
  return { ok: true, data: { report: rep }, error: null };
}
