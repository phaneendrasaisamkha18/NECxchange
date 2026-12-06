import { CATEGORY_ESTIMATED_SAVINGS, SUSPENSION_MONTHS } from '../lib/constants';
import { addMonthsIso, formatDate } from '../lib/format';
import { classifyReportUrgency } from './aiService';
import { sanitizeUser } from './authService';
import { generateId } from './cryptoService';
import {
  emptyInspection,
  reconcileExpiredLocks,
  recordAuditEvent,
  renumberQueue,
} from './queueHelpers';
import { readAdminUnlocked, readDb, writeDb } from './storage';

function buildEvidenceSnapshot(db, listing, nowIso) {
  const queueSnapshot = db.requests
    .filter((r) => r.listingId === listing.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .map((r) => ({
      id: r.id,
      position: r.position,
      buyerRegId: r.buyerRegId,
      buyerName: r.buyerName,
      status: r.status,
      updatedAt: r.updatedAt,
    }));

  const sellerUser = db.users.find((u) => u.id === listing.sellerId);
  const lockedBuyerUser = listing.lockedBuyerId
    ? db.users.find((u) => u.id === listing.lockedBuyerId)
    : null;

  return {
    capturedAt: nowIso,
    listingId: listing.id,
    listingTitle: listing.itemName,
    mode: listing.mode,
    price: listing.price,
    listingStatus: listing.status,
    meetUpSpot: listing.meetUpSpot,
    meetUpTime: listing.meetUpTime,
    sellerRegId: listing.sellerRegId,
    sellerHallTicket: sellerUser?.hallTicketNo || '',
    lockedBuyerRegId: lockedBuyerUser?.regId || null,
    otpPending: Boolean(listing.otpCode),
    otpAttempts: listing.otpAttempts || 0,
    inspection: listing.inspection
      ? JSON.parse(JSON.stringify(listing.inspection))
      : emptyInspection(),
    queueSnapshot,
  };
}

export async function submitReport(actorId, { listingId, reportedUserId, reason, details }) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Sign in required to submit a report.' };
  }

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Related listing not found.' };
  }

  if (reportedUserId === actor.id) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'You cannot report your own account.' };
  }

  const reportedUser = db.users.find((u) => u.id === reportedUserId);
  if (!reportedUser) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Reported student record not found.' };
  }

  const actorIsSeller = listing.sellerId === actor.id;
  const actorHasRequest = db.requests.some(
    (r) => r.listingId === listing.id && r.buyerId === actor.id
  );

  const targetIsSeller = listing.sellerId === reportedUser.id;
  const targetHasRequest = db.requests.some(
    (r) => r.listingId === listing.id && r.buyerId === reportedUser.id
  );

  const validRelationship =
    (actorIsSeller && targetHasRequest) || (actorHasRequest && targetIsSeller);

  if (!validRelationship) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: 'Reports are allowed only against a student in your own order or queue.',
    };
  }

  const duplicate = db.reports.find(
    (rep) =>
      rep.reporterId === actor.id &&
      rep.reportedUserId === reportedUser.id &&
      rep.listingId === listing.id
  );
  if (duplicate) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: 'You have already submitted a report for this transaction.',
    };
  }

  if (!String(reason || '').trim()) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Please select a reason.' };
  }
  if (!String(details || '').trim() || String(details).trim().length < 10) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Please provide at least 10 characters of details.' };
  }

  const aiResult = await classifyReportUrgency({ reason, details });
  const urgency = aiResult.ok ? aiResult.data.urgency : 'Medium';
  const urgencyReasons = aiResult.ok ? aiResult.data.urgencyReasons : [];
  const nowIso = new Date().toISOString();

  const newReport = {
    id: generateId('rep'),
    listingId: listing.id,
    listingTitle: listing.itemName,
    reporterId: actor.id,
    reporterRegId: actor.regId,
    reportedUserId: reportedUser.id,
    reportedRegId: reportedUser.regId,
    reportedHallTicket: reportedUser.hallTicketNo || '',
    reason: String(reason).trim(),
    details: String(details).trim(),
    urgency,
    urgencyReasons,
    evidenceSnapshot: buildEvidenceSnapshot(db, listing, nowIso),
    status: 'Open',
    resolutionNote: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: nowIso,
  };

  db.reports.unshift(newReport);
  recordAuditEvent(db, {
    eventType: 'REPORT_FILED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: reportedUser.regId,
    note: `${urgency}-urgency report submitted for ${newReport.reason}.`,
    createdAt: nowIso,
  });

  writeDb(db);

  return { ok: true, data: { report: newReport }, error: null };
}

export async function requestHelpOnLockedMeetup(actorId, { listingId, details } = {}) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Sign in required to request help.' };
  }

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Listing not found.' };
  }

  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: 'Need help escalation is available on active locked meet-ups only.',
    };
  }

  const isSeller = listing.sellerId === actor.id;
  const isLockedBuyer = listing.lockedBuyerId === actor.id;
  if (!isSeller && !isLockedBuyer) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: 'Only the seller or locked buyer on this meet-up can trigger Need help.',
    };
  }

  const targetUserId = isSeller ? listing.lockedBuyerId : listing.sellerId;
  const reportedUser = db.users.find((u) => u.id === targetUserId);
  if (!reportedUser) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Counterparty account not found.' };
  }

  const existing = db.reports.find(
    (rep) =>
      rep.listingId === listing.id &&
      rep.reporterId === actor.id &&
      rep.reportedUserId === reportedUser.id
  );
  if (existing) {
    if (locksChanged) writeDb(db);
    return { ok: true, data: { report: existing, created: false }, error: null };
  }

  const reason = 'Safety or privacy concern';
  const cleanDetails =
    String(details || '').trim() ||
    `Immediate Need help escalation triggered by ${actor.fullName} (${actor.regId}) during locked meet-up at ${listing.meetUpSpot} (${listing.meetUpTime}).`;

  const aiResult = await classifyReportUrgency({ reason, details: cleanDetails, isNeedHelp: true });
  const nowIso = new Date().toISOString();

  const newReport = {
    id: generateId('rep'),
    listingId: listing.id,
    listingTitle: listing.itemName,
    reporterId: actor.id,
    reporterRegId: actor.regId,
    reportedUserId: reportedUser.id,
    reportedRegId: reportedUser.regId,
    reportedHallTicket: reportedUser.hallTicketNo || '',
    reason,
    details: cleanDetails,
    urgency: 'High',
    urgencyReasons: aiResult.ok
      ? aiResult.data.urgencyReasons
      : [
          {
            code: 'NEED_HELP_ESCALATION',
            rule: 'Escalated immediately via locked meet-up "Need help" trigger',
            severity: 'High',
          },
        ],
    evidenceSnapshot: buildEvidenceSnapshot(db, listing, nowIso),
    status: 'Open',
    resolutionNote: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: nowIso,
  };

  db.reports.unshift(newReport);
  recordAuditEvent(db, {
    eventType: 'NEED_HELP_REPORT',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: reportedUser.regId,
    note: `High-urgency Need help escalation filed by ${actor.regId} against ${reportedUser.regId} with order attached.`,
    createdAt: nowIso,
  });

  writeDb(db);
  return { ok: true, data: { report: newReport, created: true }, error: null };
}

export async function suspendUser({ adminVerified, userId, reportId, note } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const cleanNote = String(note || '').trim();
  if (!cleanNote) {
    return {
      ok: false,
      data: null,
      error: 'A written faculty disciplinary note is required before suspending an account.',
    };
  }

  const db = readDb();
  reconcileExpiredLocks(db);

  const target = db.users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, data: null, error: 'Student account not found.' };
  }

  const nowIso = new Date().toISOString();
  const suspendedUntil = addMonthsIso(nowIso, SUSPENSION_MONTHS);
  target.suspendedUntil = suspendedUntil;
  target.suspensionNote = cleanNote;

  // 1. Remove the user's active listings & unlock affected buyers
  db.listings.forEach((l) => {
    if (l.sellerId === target.id && (l.status === 'Available' || l.status === 'Fixed/Locked')) {
      l.status = 'Removed';
      l.lockedRequestId = null;
      l.lockedBuyerId = null;
      l.lockedAt = null;
      l.otpCode = null;
      l.otpExpiresAt = null;
      l.otpAttempts = 0;

      db.requests.forEach((r) => {
        if (r.listingId === l.id && (r.status === 'pending' || r.status === 'locked')) {
          r.status = 'cancelled';
          r.updatedAt = nowIso;
          db.notifications.unshift({
            id: generateId('notif'),
            userId: r.buyerId,
            type: 'system',
            title: 'Listing Removed by Admin',
            message: `${l.itemName} was removed after seller moderation. Your queue slot is now free.`,
            listingId: l.id,
            otpCode: null,
            read: false,
            createdAt: nowIso,
          });
        }
      });
    }
  });

  // 2. Drop the suspended user's queue spots on other listings & unlock/advance those listings
  db.requests.forEach((r) => {
    if (r.buyerId === target.id && (r.status === 'pending' || r.status === 'locked')) {
      const wasLocked = r.status === 'locked';
      r.status = 'cancelled';
      r.updatedAt = nowIso;

      const listing = db.listings.find((l) => l.id === r.listingId);
      if (
        listing &&
        listing.status !== 'Removed' &&
        listing.status !== 'Sold' &&
        listing.status !== 'Donated'
      ) {
        if (wasLocked) {
          listing.otpCode = null;
          listing.otpExpiresAt = null;
          listing.otpAttempts = 0;
          listing.inspection = emptyInspection();
          const nextPending = db.requests
            .filter((req) => req.listingId === listing.id && req.status === 'pending')
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

          if (nextPending) {
            nextPending.status = 'locked';
            nextPending.updatedAt = nowIso;
            listing.status = 'Fixed/Locked';
            listing.lockedRequestId = nextPending.id;
            listing.lockedBuyerId = nextPending.buyerId;
            listing.lockedAt = nowIso;
          } else {
            listing.status = 'Available';
            listing.lockedRequestId = null;
            listing.lockedBuyerId = null;
            listing.lockedAt = null;
          }
        }
        renumberQueue(db, listing.id);
      }
    }
  });

  // 3. Resolve linked report if provided
  let linkedListingId = null;
  let linkedListingTitle = 'Account Moderation';
  if (reportId) {
    const rep = db.reports.find((r) => r.id === reportId);
    if (rep) {
      rep.status = 'Resolved';
      rep.resolvedAt = nowIso;
      rep.resolvedBy = 'Faculty Admin (2-Month Suspension)';
      rep.resolutionNote = cleanNote;
      linkedListingId = rep.listingId;
      linkedListingTitle = rep.listingTitle;
    }
  }

  db.notifications.unshift({
    id: generateId('notif'),
    userId: target.id,
    type: 'suspension',
    title: 'Account Suspended (2 Months)',
    message: `Your account is suspended until ${formatDate(suspendedUntil)} by NEC Anti-Ragging Admin. Note: ${cleanNote}`,
    listingId: null,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });

  recordAuditEvent(db, {
    eventType: 'USER_SUSPENDED_2M',
    listingId: linkedListingId,
    listingTitle: linkedListingTitle,
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: target.regId,
    note: `2-month suspension until ${formatDate(suspendedUntil)}. Faculty note: ${cleanNote}`,
    createdAt: nowIso,
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      user: sanitizeUser(target),
      suspendedUntil,
      note: cleanNote,
    },
    error: null,
  };
}

export async function resolveReport({ adminVerified, reportId, note } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const cleanNote = String(note || '').trim();
  if (!cleanNote) {
    return {
      ok: false,
      data: null,
      error: 'A written faculty review note is required before resolving a report.',
    };
  }

  const db = readDb();
  reconcileExpiredLocks(db);

  const rep = db.reports.find((r) => r.id === reportId);
  if (!rep) {
    return { ok: false, data: null, error: 'Report not found.' };
  }

  const nowIso = new Date().toISOString();
  rep.status = 'Resolved';
  rep.resolvedAt = nowIso;
  rep.resolvedBy = 'Faculty Admin';
  rep.resolutionNote = cleanNote;

  recordAuditEvent(db, {
    eventType: 'REPORT_RESOLVED',
    listingId: rep.listingId,
    listingTitle: rep.listingTitle,
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: rep.reportedRegId,
    note: `Report resolved. Faculty note: ${cleanNote}`,
    createdAt: nowIso,
  });

  writeDb(db);

  return { ok: true, data: { report: rep }, error: null };
}

export async function getReports({ adminVerified } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }

  const reports = db.reports.map((rep) => {
    const reportedUser = db.users.find((u) => u.id === rep.reportedUserId);
    const isSuspended =
      Boolean(reportedUser?.suspendedUntil) &&
      new Date(reportedUser.suspendedUntil).getTime() > Date.now();
    return {
      ...rep,
      reportedUserName: reportedUser?.fullName || 'Unknown Student',
      reportedUserSuspendedUntil: isSuspended ? reportedUser.suspendedUntil : null,
    };
  });

  reports.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'Open' ? -1 : 1;
    if (a.urgency !== b.urgency) return a.urgency === 'High' ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return { ok: true, data: { reports }, error: null };
}

export async function getReportCaseFile({ adminVerified, reportId } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }

  const rep = db.reports.find((r) => r.id === reportId);
  if (!rep) {
    return { ok: false, data: null, error: 'Case file not found.' };
  }

  const reportedUser = db.users.find((u) => u.id === rep.reportedUserId) || null;
  const reporterUser = db.users.find((u) => u.id === rep.reporterId) || null;
  const listing = db.listings.find((l) => l.id === rep.listingId) || null;

  const isSuspended =
    Boolean(reportedUser?.suspendedUntil) &&
    new Date(reportedUser.suspendedUntil).getTime() > Date.now();

  const timeline = (db.auditEvents || [])
    .filter((ev) => ev.listingId === rep.listingId)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const priorReports = db.reports
    .filter((r) => r.reportedUserId === rep.reportedUserId && r.id !== rep.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const priorFlags = db.wrongOtpFlags
    .filter((f) => f.buyerId === rep.reportedUserId)
    .sort((a, b) => new Date(b.flaggedAt).getTime() - new Date(a.flaggedAt).getTime());

  return {
    ok: true,
    data: {
      report: {
        ...rep,
        reportedUserName: reportedUser?.fullName || 'Unknown Student',
        reportedUserSuspendedUntil: isSuspended ? reportedUser.suspendedUntil : null,
      },
      reportedUser: sanitizeUser(reportedUser),
      reporterUser: sanitizeUser(reporterUser),
      listing,
      timeline,
      priorReports,
      priorFlags,
    },
    error: null,
  };
}

export async function getWrongOtpFlags({ adminVerified } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
  const flags = [...db.wrongOtpFlags].sort(
    (a, b) => new Date(b.flaggedAt).getTime() - new Date(a.flaggedAt).getTime()
  );
  return { ok: true, data: { flags }, error: null };
}

export async function getAuditEvents({ adminVerified } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }

  const events = [...(db.auditEvents || [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return { ok: true, data: { events }, error: null };
}

export async function getStats() {
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }

  const soldListings = db.listings.filter((l) => l.status === 'Sold');
  const donatedListings = db.listings.filter((l) => l.status === 'Donated');
  const activeListings = db.listings.filter(
    (l) => l.status === 'Available' || l.status === 'Fixed/Locked'
  );

  let moneySaved = 0;
  for (const item of [...soldListings, ...donatedListings]) {
    const baseValue =
      item.originalPrice && item.originalPrice > 0
        ? item.originalPrice
        : CATEGORY_ESTIMATED_SAVINGS[item.category] || CATEGORY_ESTIMATED_SAVINGS.other;
    const paid = item.mode === 'Donate' ? 0 : Number(item.price || 0);
    moneySaved += Math.max(0, baseValue - paid);
  }

  const openReports = db.reports.filter((r) => r.status === 'Open');
  const highUrgencyOpenReports = openReports.filter((r) => r.urgency === 'High');

  return {
    ok: true,
    data: {
      stats: {
        itemsSold: soldListings.length,
        itemsDonated: donatedListings.length,
        totalReused: soldListings.length + donatedListings.length,
        moneySaved,
        activeListings: activeListings.length,
        openReportsCount: openReports.length,
        highUrgencyOpenCount: highUrgencyOpenReports.length,
        wrongOtpFlagsCount: db.wrongOtpFlags.length,
        totalUsers: db.users.length,
      },
    },
    error: null,
  };
}
