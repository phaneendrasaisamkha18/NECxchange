import { CATEGORY_ESTIMATED_SAVINGS, SUSPENSION_MONTHS } from '../lib/constants';
import { addMonthsIso, formatDate } from '../lib/format';
import { classifyReportUrgency } from './aiService';
import { sanitizeUser } from './authService';
import { generateId } from './cryptoService';
import { readAdminUnlocked, readDb, writeDb } from './storage';

function renumberListingQueue(db, listingId) {
  const active = db.requests
    .filter((r) => r.listingId === listingId && (r.status === 'pending' || r.status === 'locked'))
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  active.forEach((r, i) => {
    r.position = i + 1;
  });
}

export async function submitReport(actorId, { listingId, reportedUserId, reason, details }) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required to submit a report.' };
  }

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) {
    return { ok: false, data: null, error: 'Related listing not found.' };
  }

  if (reportedUserId === actor.id) {
    return { ok: false, data: null, error: 'You cannot report your own account.' };
  }

  const reportedUser = db.users.find((u) => u.id === reportedUserId);
  if (!reportedUser) {
    return { ok: false, data: null, error: 'Reported student record not found.' };
  }

  // Allowed only against a user in your own order or queue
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
    return {
      ok: false,
      data: null,
      error: 'Reports are allowed only against a student in your own order or queue.',
    };
  }

  // Block duplicate reports
  const duplicate = db.reports.find(
    (rep) =>
      rep.reporterId === actor.id &&
      rep.reportedUserId === reportedUser.id &&
      rep.listingId === listing.id
  );
  if (duplicate) {
    return {
      ok: false,
      data: null,
      error: 'You have already submitted a report for this transaction.',
    };
  }

  if (!String(reason || '').trim()) {
    return { ok: false, data: null, error: 'Please select a reason.' };
  }
  if (!String(details || '').trim() || String(details).trim().length < 10) {
    return { ok: false, data: null, error: 'Please provide at least 10 characters of details.' };
  }

  const aiResult = await classifyReportUrgency({ reason, details });
  const urgency = aiResult.ok ? aiResult.data.urgency : 'Medium';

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
    status: 'Open',
    resolvedAt: null,
    resolvedBy: null,
    createdAt: new Date().toISOString(),
  };

  db.reports.unshift(newReport);
  writeDb(db);

  return { ok: true, data: { report: newReport }, error: null };
}

export async function suspendUser({ adminVerified, userId, reportId } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
  const target = db.users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, data: null, error: 'Student account not found.' };
  }

  const nowIso = new Date().toISOString();
  const suspendedUntil = addMonthsIso(nowIso, SUSPENSION_MONTHS);
  target.suspendedUntil = suspendedUntil;

  // 1. Remove the user's active listings & unlock affected buyers
  db.listings.forEach((l) => {
    if (l.sellerId === target.id && (l.status === 'Available' || l.status === 'Fixed/Locked')) {
      l.status = 'Removed';
      l.lockedRequestId = null;
      l.lockedBuyerId = null;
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
          const nextPending = db.requests
            .filter((req) => req.listingId === listing.id && req.status === 'pending')
            .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

          if (nextPending) {
            nextPending.status = 'locked';
            nextPending.updatedAt = nowIso;
            listing.status = 'Fixed/Locked';
            listing.lockedRequestId = nextPending.id;
            listing.lockedBuyerId = nextPending.buyerId;
          } else {
            listing.status = 'Available';
            listing.lockedRequestId = null;
            listing.lockedBuyerId = null;
          }
        }
        renumberListingQueue(db, listing.id);
      }
    }
  });

  // 3. Resolve linked report if provided (and any open reports against same user if requested)
  if (reportId) {
    const rep = db.reports.find((r) => r.id === reportId);
    if (rep) {
      rep.status = 'Resolved';
      rep.resolvedAt = nowIso;
      rep.resolvedBy = 'Faculty Admin (2-Month Suspension)';
    }
  }

  db.notifications.unshift({
    id: generateId('notif'),
    userId: target.id,
    type: 'suspension',
    title: 'Account Suspended (2 Months)',
    message: `Your account is suspended until ${formatDate(suspendedUntil)} by NEC Anti-Ragging Admin.`,
    listingId: null,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      user: sanitizeUser(target),
      suspendedUntil,
    },
    error: null,
  };
}

export async function resolveReport({ adminVerified, reportId }) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
  const rep = db.reports.find((r) => r.id === reportId);
  if (!rep) {
    return { ok: false, data: null, error: 'Report not found.' };
  }

  rep.status = 'Resolved';
  rep.resolvedAt = new Date().toISOString();
  rep.resolvedBy = 'Faculty Admin';
  writeDb(db);

  return { ok: true, data: { report: rep }, error: null };
}

export async function getReports({ adminVerified } = {}) {
  if (!adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }

  const db = readDb();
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

  // Sort Open High first, then Open Medium, then Resolved
  reports.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'Open' ? -1 : 1;
    if (a.urgency !== b.urgency) return a.urgency === 'High' ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return { ok: true, data: { reports }, error: null };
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

export async function getStats() {
  const db = readDb();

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
