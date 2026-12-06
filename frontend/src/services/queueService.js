import {
  MAX_ACTIVE_REQUESTS,
  MAX_OTP_ATTEMPTS,
  OTP_EXPIRY_MS,
  REQUEST_BLOCK_DAYS,
} from '../lib/constants';
import { addDaysIso, formatDate, normalizeHallTicket } from '../lib/format';
import { reconcileSuspension } from './authService';
import { generateFourDigitOtp, generateId } from './cryptoService';
import {
  advanceQueueOrReopen,
  emptyInspection,
  isBothInspectionsComplete,
  reconcileExpiredLocks,
  recordAuditEvent,
  renumberQueue,
  sanitizeListingForViewer,
} from './queueHelpers';
import { readDb, writeDb } from './storage';

export async function runLockTimeoutSweep({ nowMs } = {}) {
  const db = readDb();
  const changed = reconcileExpiredLocks(db, nowMs);
  if (changed) {
    writeDb(db);
  }
  return { ok: true, data: { released: changed }, error: null };
}

export async function requestItem(actorId, { listingId, verificationId }) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Please sign in to request an item.' };
  }
  if (reconcileSuspension(db, actor)) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Suspended accounts cannot request items.' };
  }

  if (actor.requestBlockedUntil && new Date(actor.requestBlockedUntil).getTime() > Date.now()) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: `Requesting is blocked until ${formatDate(
        actor.requestBlockedUntil
      )} due to 3 failed OTP handover attempts.`,
    };
  } else if (actor.requestBlockedUntil) {
    actor.requestBlockedUntil = null;
  }

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing || listing.status === 'Removed') {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Listing not found.' };
  }

  if (listing.sellerGender !== actor.gender) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: `Gender portal restriction: you can only request ${actor.gender} portal listings.`,
    };
  }

  if (listing.sellerId === actor.id) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'You cannot request your own listing.' };
  }

  if (listing.status !== 'Available') {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: `This item is currently ${listing.status} and cannot accept new requests.`,
    };
  }

  const alreadyQueued = db.requests.find(
    (r) =>
      r.listingId === listing.id &&
      r.buyerId === actor.id &&
      (r.status === 'pending' || r.status === 'locked')
  );
  if (alreadyQueued) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'You already have an active spot in this queue.' };
  }

  const activeBuyerRequests = db.requests.filter(
    (r) => r.buyerId === actor.id && (r.status === 'pending' || r.status === 'locked')
  );
  if (activeBuyerRequests.length >= MAX_ACTIVE_REQUESTS) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: `Maximum ${MAX_ACTIVE_REQUESTS} active (pending or locked) requests allowed at a time. Cancel or complete one first.`,
    };
  }

  const cleanVerId = normalizeHallTicket(verificationId);
  if (!cleanVerId) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error:
        actor.year === '1st'
          ? 'Enter your Registration ID to confirm your request.'
          : 'Enter your Registration ID or Hall Ticket No. to confirm your request.',
    };
  }

  if (actor.year === '1st') {
    if (cleanVerId !== actor.regId) {
      if (locksChanged) writeDb(db);
      return {
        ok: false,
        data: null,
        error: `1st-year buyers must verify with their Registration ID (${actor.regId}).`,
      };
    }
  } else {
    const matchesReg = cleanVerId === actor.regId;
    const matchesHt = actor.hallTicketNo && cleanVerId === actor.hallTicketNo;
    if (!matchesReg && !matchesHt) {
      if (locksChanged) writeDb(db);
      return {
        ok: false,
        data: null,
        error: actor.hallTicketNo
          ? `Verification ID must match your Registration ID (${actor.regId}) or Hall Ticket No. (${actor.hallTicketNo}).`
          : `Verification ID must match your Registration ID (${actor.regId}).`,
      };
    }
  }

  const existingActive = db.requests.filter(
    (r) => r.listingId === listing.id && (r.status === 'pending' || r.status === 'locked')
  );

  const nowIso = new Date().toISOString();
  const newRequest = {
    id: generateId('req'),
    listingId: listing.id,
    buyerId: actor.id,
    buyerRegId: actor.regId,
    buyerHallTicket: actor.hallTicketNo || '',
    buyerName: actor.fullName,
    buyerGender: actor.gender,
    buyerYear: actor.year,
    buyerBranch: actor.branch,
    verificationIdUsed: cleanVerId,
    position: existingActive.length + 1,
    status: 'pending',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.requests.push(newRequest);
  renumberQueue(db, listing.id);

  db.notifications.unshift({
    id: generateId('notif'),
    userId: listing.sellerId,
    type: 'queue',
    title: `New Queue Request (#${newRequest.position})`,
    message: `${actor.fullName} (${actor.year} Yr ${actor.branch}) requested ${listing.itemName}.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });

  recordAuditEvent(db, {
    eventType: 'QUEUE_JOINED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: listing.sellerRegId,
    note: `${actor.fullName} joined queue rank #${newRequest.position}.`,
    createdAt: nowIso,
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      request: newRequest,
      listing: sanitizeListingForViewer(listing, actor.id),
    },
    error: null,
  };
}

export async function cancelRequest(actorId, { requestId }) {
  const db = readDb();
  reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) return { ok: false, data: null, error: 'Sign in required.' };

  const req = db.requests.find((r) => r.id === requestId && r.buyerId === actor.id);
  if (!req) {
    return { ok: false, data: null, error: 'Request not found.' };
  }
  if (req.status !== 'pending' && req.status !== 'locked') {
    return { ok: false, data: null, error: 'Only active requests can be cancelled.' };
  }

  const listing = db.listings.find((l) => l.id === req.listingId);
  const wasLocked = req.status === 'locked';
  const nowIso = new Date().toISOString();
  req.status = 'cancelled';
  req.updatedAt = nowIso;

  if (listing) {
    if (wasLocked) {
      advanceQueueOrReopen(db, listing);
    } else {
      renumberQueue(db, listing.id);
    }
    recordAuditEvent(db, {
      eventType: 'QUEUE_CANCELLED',
      listingId: listing.id,
      listingTitle: listing.itemName,
      actorRegId: actor.regId,
      targetRegId: listing.sellerRegId,
      note: wasLocked
        ? `Locked buyer ${actor.fullName} cancelled; lock reassigned/reopened.`
        : `${actor.fullName} cancelled queue request.`,
      createdAt: nowIso,
    });
  }

  writeDb(db);
  return {
    ok: true,
    data: {
      listing: listing ? sanitizeListingForViewer(listing, actor.id) : null,
    },
    error: null,
  };
}

export async function acceptRequest(actorId, { listingId, requestId }) {
  const db = readDb();
  reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) return { ok: false, data: null, error: 'Sign in required.' };

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return { ok: false, data: null, error: 'Listing not found.' };
  if (listing.sellerId !== actor.id) {
    return { ok: false, data: null, error: 'Only the seller can accept requests.' };
  }
  if (listing.status !== 'Available') {
    return { ok: false, data: null, error: 'Listing is already locked or completed.' };
  }

  const pendingQueue = db.requests
    .filter((r) => r.listingId === listing.id && r.status === 'pending')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  if (pendingQueue.length === 0) {
    return { ok: false, data: null, error: 'There are no pending requests in the queue.' };
  }

  const first = pendingQueue[0];
  if (requestId && first.id !== requestId) {
    return {
      ok: false,
      data: null,
      error: 'Strict FIFO queue: you must respond to buyer #1 first.',
    };
  }

  const nowIso = new Date().toISOString();
  first.status = 'locked';
  first.updatedAt = nowIso;
  listing.status = 'Fixed/Locked';
  listing.lockedRequestId = first.id;
  listing.lockedBuyerId = first.buyerId;
  listing.lockedAt = nowIso;
  listing.inspection = emptyInspection();
  listing.otpCode = null;
  listing.otpExpiresAt = null;
  listing.otpAttempts = 0;

  renumberQueue(db, listing.id);

  db.notifications.unshift({
    id: generateId('notif'),
    userId: first.buyerId,
    type: 'queue',
    title: 'Item Fixed to You',
    message: `${listing.sellerName} accepted your request for ${listing.itemName}. Meet-up details at ${listing.meetUpSpot} are now visible.`,
    listingId: listing.id,
    otpCode: null,
    read: false,
    createdAt: nowIso,
  });

  recordAuditEvent(db, {
    eventType: 'LOCK_ACQUIRED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: first.buyerRegId,
    note: `Seller accepted #1 (${first.buyerName}); 48-hour lock timer started.`,
    createdAt: nowIso,
  });

  writeDb(db);
  return {
    ok: true,
    data: { listing: sanitizeListingForViewer(listing, actor.id) },
    error: null,
  };
}

export async function rejectNoShow(actorId, { listingId }) {
  const db = readDb();
  reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) return { ok: false, data: null, error: 'Sign in required.' };

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return { ok: false, data: null, error: 'Listing not found.' };
  if (listing.sellerId !== actor.id) {
    return { ok: false, data: null, error: 'Only the seller can manage the handover queue.' };
  }

  const nowIso = new Date().toISOString();

  if (listing.status === 'Fixed/Locked' && listing.lockedRequestId) {
    const lockedReq = db.requests.find((r) => r.id === listing.lockedRequestId);
    if (lockedReq) {
      lockedReq.status = 'rejected';
      lockedReq.updatedAt = nowIso;
      db.notifications.unshift({
        id: generateId('notif'),
        userId: lockedReq.buyerId,
        type: 'queue',
        title: 'Handover Passed to Next Buyer',
        message: `You were marked no-show/rejected for ${listing.itemName} (no penalty; you can re-request to join the back of the queue).`,
        listingId: listing.id,
        otpCode: null,
        read: false,
        createdAt: nowIso,
      });
    }
    const promoted = advanceQueueOrReopen(db, listing);
    recordAuditEvent(db, {
      eventType: 'NO_SHOW_PASSED',
      listingId: listing.id,
      listingTitle: listing.itemName,
      actorRegId: actor.regId,
      targetRegId: lockedReq?.buyerRegId || '',
      note: promoted
        ? `Locked buyer marked no-show (no penalty); lock advanced to #2 (${promoted.buyerName}).`
        : 'Locked buyer marked no-show (no penalty); listing reopened.',
      createdAt: nowIso,
    });
    writeDb(db);
    return {
      ok: true,
      data: { listing: sanitizeListingForViewer(listing, actor.id) },
      error: null,
    };
  }

  if (listing.status === 'Available') {
    const firstPending = db.requests
      .filter((r) => r.listingId === listing.id && r.status === 'pending')
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

    if (!firstPending) {
      return { ok: false, data: null, error: 'No buyer in queue to pass.' };
    }
    firstPending.status = 'rejected';
    firstPending.updatedAt = nowIso;
    renumberQueue(db, listing.id);
    recordAuditEvent(db, {
      eventType: 'NO_SHOW_PASSED',
      listingId: listing.id,
      listingTitle: listing.itemName,
      actorRegId: actor.regId,
      targetRegId: firstPending.buyerRegId,
      note: `Queue rank #1 (${firstPending.buyerName}) passed by seller.`,
      createdAt: nowIso,
    });
    writeDb(db);
    return {
      ok: true,
      data: { listing: sanitizeListingForViewer(listing, actor.id) },
      error: null,
    };
  }

  return { ok: false, data: null, error: 'Cannot modify queue for a completed or removed item.' };
}

export async function submitInspection(actorId, { listingId, checks }) {
  const db = readDb();
  reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) return { ok: false, data: null, error: 'Sign in required.' };

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return { ok: false, data: null, error: 'Listing not found.' };
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    return { ok: false, data: null, error: 'Inspection is available only on a locked meet-up.' };
  }

  const isSeller = listing.sellerId === actor.id;
  const isLockedBuyer = listing.lockedBuyerId === actor.id;
  if (!isSeller && !isLockedBuyer) {
    return {
      ok: false,
      data: null,
      error: 'Only the seller or locked buyer can submit the inspection checklist.',
    };
  }

  const matchesPhoto = Boolean(checks?.matchesPhoto);
  const working = Boolean(checks?.working);
  const noDamage = Boolean(checks?.noDamage);

  if (!matchesPhoto || !working || !noDamage) {
    return {
      ok: false,
      data: null,
      error: 'All three inspection boxes (Matches photo, Working, No damage) must be ticked.',
    };
  }

  if (!listing.inspection) {
    listing.inspection = emptyInspection();
  }

  const sideKey = isSeller ? 'seller' : 'buyer';
  const nowIso = new Date().toISOString();
  listing.inspection[sideKey] = {
    matchesPhoto: true,
    working: true,
    noDamage: true,
    confirmedAt: nowIso,
  };

  recordAuditEvent(db, {
    eventType: 'INSPECTION_CONFIRMED',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: isSeller ? listing.lockedBuyerId : listing.sellerRegId,
    note: `${isSeller ? 'Seller' : 'Buyer'} (${actor.fullName}) confirmed matches photo, working, and no damage.`,
    createdAt: nowIso,
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      listing: sanitizeListingForViewer(listing, actor.id),
      bothConfirmed: isBothInspectionsComplete(listing.inspection),
    },
    error: null,
  };
}

export async function sendOtp(actorId, { listingId }) {
  const db = readDb();
  reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) return { ok: false, data: null, error: 'Sign in required.' };

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) return { ok: false, data: null, error: 'Listing not found.' };
  if (listing.sellerId !== actor.id) {
    return { ok: false, data: null, error: 'Only the seller can initiate handover OTP.' };
  }
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    return { ok: false, data: null, error: 'Lock the item to buyer #1 before sending an OTP.' };
  }

  const otp = generateFourDigitOtp();
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MS).toISOString();

  const wasExpiredOrNew =
    !listing.otpCode ||
    !listing.otpExpiresAt ||
    new Date(listing.otpExpiresAt).getTime() <= Date.now();
  if (wasExpiredOrNew) {
    listing.otpAttempts = 0;
  }

  listing.otpCode = otp;
  listing.otpExpiresAt = expiresAt;

  db.notifications.unshift({
    id: generateId('notif'),
    userId: listing.lockedBuyerId,
    type: 'otp',
    title: 'Handover OTP Sent',
    message: `${listing.sellerName} sent handover OTP ${otp} for ${listing.itemName}. Valid for 10 minutes.`,
    listingId: listing.id,
    otpCode: otp,
    read: false,
    createdAt: nowIso,
  });

  const buyer = db.users.find((u) => u.id === listing.lockedBuyerId);
  recordAuditEvent(db, {
    eventType: 'OTP_SENT',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer?.regId || '',
    note: 'Seller generated 4-digit handover OTP (valid 10 minutes).',
    createdAt: nowIso,
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      sent: true,
      expiresAt,
      listing: sanitizeListingForViewer(listing, actor.id),
    },
    error: null,
  };
}

export async function verifyOtp(actorId, { listingId, otp }) {
  const db = readDb();
  const locksChanged = reconcileExpiredLocks(db);

  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Sign in required.' };
  }

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Listing not found.' };
  }
  if (listing.sellerId !== actor.id) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Only the seller can verify the handover OTP.' };
  }
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Item is not currently locked for handover.' };
  }

  if (!isBothInspectionsComplete(listing.inspection)) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error:
        'Both seller and buyer must complete the 3-point inspection checklist (Matches photo, Working, No damage) before entering the 4-digit OTP.',
    };
  }

  if (!listing.otpCode || !listing.otpExpiresAt) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Initiate handover and send OTP first.' };
  }
  if (new Date(listing.otpExpiresAt).getTime() <= Date.now()) {
    if (locksChanged) writeDb(db);
    return {
      ok: false,
      data: null,
      error: 'OTP has expired. Click Resend OTP to generate a new code.',
    };
  }

  const cleanOtp = String(otp || '').trim();
  if (!/^\d{4}$/.test(cleanOtp)) {
    if (locksChanged) writeDb(db);
    return { ok: false, data: null, error: 'Enter the 4-digit OTP from the buyer.' };
  }

  const buyer = db.users.find((u) => u.id === listing.lockedBuyerId);
  const lockedReq = db.requests.find((r) => r.id === listing.lockedRequestId);

  if (cleanOtp === listing.otpCode) {
    const finalStatus = listing.mode === 'Donate' ? 'Donated' : 'Sold';
    const nowIso = new Date().toISOString();
    listing.status = finalStatus;
    listing.completedAt = nowIso;
    listing.otpCode = null;
    listing.otpExpiresAt = null;
    listing.otpAttempts = 0;

    if (lockedReq) {
      lockedReq.status = 'completed';
      lockedReq.updatedAt = nowIso;
    }

    db.requests.forEach((r) => {
      if (r.listingId === listing.id && r.status === 'pending') {
        r.status = 'cancelled';
        r.updatedAt = nowIso;
      }
    });

    if (buyer) {
      db.notifications.unshift({
        id: generateId('notif'),
        userId: buyer.id,
        type: 'handover',
        title: `Handover Complete (${finalStatus})`,
        message: `You received ${listing.itemName} from ${listing.sellerName}. Recorded in your History.`,
        listingId: listing.id,
        otpCode: null,
        read: false,
        createdAt: nowIso,
      });
    }

    recordAuditEvent(db, {
      eventType: 'HANDOVER_COMPLETED',
      listingId: listing.id,
      listingTitle: listing.itemName,
      actorRegId: actor.regId,
      targetRegId: buyer?.regId || '',
      note: `Handover verified via inspection + 4-digit OTP (${finalStatus}).`,
      createdAt: nowIso,
    });

    writeDb(db);
    return {
      ok: true,
      data: {
        outcome: 'completed',
        listing: sanitizeListingForViewer(listing, actor.id),
      },
      error: null,
    };
  }

  // Wrong OTP attempt
  listing.otpAttempts = (listing.otpAttempts || 0) + 1;
  const nowIso = new Date().toISOString();

  if (listing.otpAttempts < MAX_OTP_ATTEMPTS) {
    const remaining = MAX_OTP_ATTEMPTS - listing.otpAttempts;
    recordAuditEvent(db, {
      eventType: 'OTP_WRONG_ATTEMPT',
      listingId: listing.id,
      listingTitle: listing.itemName,
      actorRegId: actor.regId,
      targetRegId: buyer?.regId || '',
      note: `Wrong OTP attempt ${listing.otpAttempts}/${MAX_OTP_ATTEMPTS}.`,
      createdAt: nowIso,
    });
    writeDb(db);
    return {
      ok: false,
      data: { attemptsRemaining: remaining, otpAttempts: listing.otpAttempts },
      error: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before buyer lock and queue advance.`,
    };
  }

  // 3 wrong attempts: 7-day request block + admin flag + move to next buyer
  const blockedUntil = addDaysIso(nowIso, REQUEST_BLOCK_DAYS);

  if (buyer) {
    buyer.requestBlockedUntil = blockedUntil;
    db.wrongOtpFlags.unshift({
      id: generateId('flag'),
      listingId: listing.id,
      listingTitle: listing.itemName,
      buyerId: buyer.id,
      buyerRegId: buyer.regId,
      buyerName: buyer.fullName,
      sellerId: listing.sellerId,
      flaggedAt: nowIso,
      blockedUntil,
    });

    db.notifications.unshift({
      id: generateId('notif'),
      userId: buyer.id,
      type: 'system',
      title: '7-Day Request Block Applied',
      message: `3 incorrect OTP attempts on ${listing.itemName}. Requests blocked until ${formatDate(
        blockedUntil
      )} and flagged for Admin review.`,
      listingId: listing.id,
      otpCode: null,
      read: false,
      createdAt: nowIso,
    });
  }

  if (lockedReq) {
    lockedReq.status = 'rejected';
    lockedReq.updatedAt = nowIso;
  }

  const promoted = advanceQueueOrReopen(db, listing);
  recordAuditEvent(db, {
    eventType: 'OTP_3_STRIKE_BLOCK',
    listingId: listing.id,
    listingTitle: listing.itemName,
    actorRegId: actor.regId,
    targetRegId: buyer?.regId || '',
    note: promoted
      ? `3 wrong OTPs recorded; 7-day block applied to ${buyer?.regId}. Lock moved to #2 (${promoted.buyerRegId}).`
      : `3 wrong OTPs recorded; 7-day block applied to ${buyer?.regId}. Listing reopened.`,
    createdAt: nowIso,
  });

  writeDb(db);

  return {
    ok: true,
    data: {
      outcome: 'blocked_and_reassigned',
      blockedUntil,
      listing: sanitizeListingForViewer(listing, actor.id),
    },
    error: null,
  };
}
