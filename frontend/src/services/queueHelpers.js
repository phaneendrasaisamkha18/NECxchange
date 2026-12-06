import { LOCK_TIMEOUT_MS } from '../lib/constants';
import { generateId } from './cryptoService';

export function emptyInspection() {
  return {
    seller: { matchesPhoto: false, working: false, noDamage: false, confirmedAt: null },
    buyer: { matchesPhoto: false, working: false, noDamage: false, confirmedAt: null },
  };
}

export function isInspectionSideComplete(side) {
  return Boolean(side && side.matchesPhoto && side.working && side.noDamage && side.confirmedAt);
}

export function isBothInspectionsComplete(inspection) {
  return Boolean(
    inspection &&
    isInspectionSideComplete(inspection.seller) &&
    isInspectionSideComplete(inspection.buyer)
  );
}

export function sanitizeListingForViewer(listing, viewerId) {
  const isSeller = listing.sellerId === viewerId;
  const isLockedBuyer =
    listing.lockedBuyerId === viewerId &&
    ['Fixed/Locked', 'Sold', 'Donated'].includes(listing.status);

  const canSeePrivateContact = isSeller || isLockedBuyer;

  return {
    id: listing.id,
    sellerId: listing.sellerId,
    sellerRegId: isSeller ? listing.sellerRegId : undefined,
    sellerName: listing.sellerName,
    sellerGender: listing.sellerGender,
    sellerYear: listing.sellerYear,
    sellerBranch: listing.sellerBranch,
    sellerBlock: canSeePrivateContact ? listing.sellerBlock : null,
    sellerClassNo: canSeePrivateContact ? listing.sellerClassNo : null,
    sellerSection: canSeePrivateContact ? listing.sellerSection : null,
    sellerPhone: canSeePrivateContact ? listing.sellerPhone : null,
    itemName: listing.itemName,
    category: listing.category,
    description: listing.description,
    originalPrice: listing.originalPrice,
    price: listing.price,
    mode: listing.mode,
    usage: listing.usage,
    photoDataUrl: listing.photoDataUrl,
    meetUpSpot: canSeePrivateContact ? listing.meetUpSpot : null,
    meetUpTime: canSeePrivateContact ? listing.meetUpTime : null,
    status: listing.status,
    lockedRequestId: listing.lockedRequestId,
    lockedBuyerId: listing.lockedBuyerId,
    lockedAt: canSeePrivateContact ? listing.lockedAt || null : null,
    inspection: canSeePrivateContact ? listing.inspection || emptyInspection() : null,
    otpCode:
      viewerId === listing.lockedBuyerId && listing.status === 'Fixed/Locked'
        ? listing.otpCode
        : null,
    otpPending: Boolean(listing.otpCode) && listing.status === 'Fixed/Locked',
    otpExpiresAt: canSeePrivateContact ? listing.otpExpiresAt : null,
    otpAttempts: isSeller ? listing.otpAttempts : undefined,
    completedAt: listing.completedAt,
    createdAt: listing.createdAt,
  };
}

export function recordAuditEvent(
  db,
  {
    eventType,
    listingId = null,
    listingTitle = '',
    actorRegId = '',
    targetRegId = '',
    note = '',
    createdAt,
  }
) {
  if (!Array.isArray(db.auditEvents)) {
    db.auditEvents = [];
  }
  const entry = {
    id: generateId('aud'),
    eventType,
    listingId,
    listingTitle,
    actorRegId,
    targetRegId,
    note,
    createdAt: createdAt || new Date().toISOString(),
  };
  db.auditEvents.unshift(entry);
  return entry;
}

export function renumberQueue(db, listingId) {
  const active = db.requests
    .filter((r) => r.listingId === listingId && (r.status === 'pending' || r.status === 'locked'))
    .sort((a, b) => {
      if (a.status === 'locked' && b.status !== 'locked') return -1;
      if (b.status === 'locked' && a.status !== 'locked') return 1;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

  active.forEach((req, idx) => {
    req.position = idx + 1;
  });
}

export function advanceQueueOrReopen(db, listing) {
  const nowIso = new Date().toISOString();
  const nextPending = db.requests
    .filter((r) => r.listingId === listing.id && r.status === 'pending')
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0];

  listing.otpCode = null;
  listing.otpExpiresAt = null;
  listing.otpAttempts = 0;
  listing.inspection = emptyInspection();

  if (nextPending) {
    nextPending.status = 'locked';
    nextPending.updatedAt = nowIso;
    listing.status = 'Fixed/Locked';
    listing.lockedRequestId = nextPending.id;
    listing.lockedBuyerId = nextPending.buyerId;
    listing.lockedAt = nowIso;
    renumberQueue(db, listing.id);

    db.notifications.unshift({
      id: generateId('notif'),
      userId: nextPending.buyerId,
      type: 'queue',
      title: 'Item Fixed to You',
      message: `You moved up to #1 for ${listing.itemName}. Meet-up details are now unlocked.`,
      listingId: listing.id,
      otpCode: null,
      read: false,
      createdAt: nowIso,
    });
    return nextPending;
  }

  listing.status = 'Available';
  listing.lockedRequestId = null;
  listing.lockedBuyerId = null;
  listing.lockedAt = null;
  renumberQueue(db, listing.id);
  return null;
}

export function reconcileExpiredLocks(db, nowMs = Date.now()) {
  let changed = false;
  const nowIso = new Date(nowMs).toISOString();

  db.listings.forEach((listing) => {
    if (listing.status !== 'Fixed/Locked' || !listing.lockedRequestId) return;

    const lockedReq = db.requests.find((r) => r.id === listing.lockedRequestId);
    const lockAnchor = listing.lockedAt || lockedReq?.updatedAt || listing.createdAt;
    if (!lockAnchor) return;

    const elapsedMs = nowMs - new Date(lockAnchor).getTime();
    if (Number.isNaN(elapsedMs) || elapsedMs < LOCK_TIMEOUT_MS) return;

    changed = true;
    const expiredBuyerRegId = lockedReq?.buyerRegId || '';

    if (lockedReq) {
      lockedReq.status = 'expired';
      lockedReq.updatedAt = nowIso;
      db.notifications.unshift({
        id: generateId('notif'),
        userId: lockedReq.buyerId,
        type: 'queue',
        title: '48-Hour Lock Expired (No Penalty)',
        message: `Your 48-hour lock for ${listing.itemName} expired without a completed handover. No penalty was applied.`,
        listingId: listing.id,
        otpCode: null,
        read: false,
        createdAt: nowIso,
      });
    }

    const promotedReq = advanceQueueOrReopen(db, listing);

    db.notifications.unshift({
      id: generateId('notif'),
      userId: listing.sellerId,
      type: 'queue',
      title: '48-Hour Lock Auto-Released',
      message: promotedReq
        ? `No completed handover within 48 hours on ${listing.itemName}. Lock moved automatically to #2 (${promotedReq.buyerName}).`
        : `No completed handover within 48 hours on ${listing.itemName}. Listing reopened to Available.`,
      listingId: listing.id,
      otpCode: null,
      read: false,
      createdAt: nowIso,
    });

    recordAuditEvent(db, {
      eventType: 'LOCK_TIMEOUT_48H',
      listingId: listing.id,
      listingTitle: listing.itemName,
      actorRegId: 'SYSTEM_TIMEOUT',
      targetRegId: promotedReq
        ? `${expiredBuyerRegId} -> ${promotedReq.buyerRegId}`
        : expiredBuyerRegId,
      note: promotedReq
        ? `48-hour lock timeout auto-released ${expiredBuyerRegId} (no penalty) to #2 (${promotedReq.buyerRegId}).`
        : `48-hour lock timeout auto-released ${expiredBuyerRegId} (no penalty) and reopened listing.`,
      createdAt: nowIso,
    });
  });

  return changed;
}
