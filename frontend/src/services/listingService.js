import { normalizeHallTicket, normalizePhone, normalizeRegId } from '../lib/format';
import { getSampleGearPhoto } from '../lib/image';
import { validateListingForm } from '../lib/validation';
import { reconcileSuspension, sanitizeUser } from './authService';
import { generateId } from './cryptoService';
import { readDb, writeDb } from './storage';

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

export async function createListing(actorId, payload) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'You must be signed in to post a listing.' };
  }
  if (reconcileSuspension(db, actor)) {
    return { ok: false, data: null, error: 'Suspended accounts cannot post listings.' };
  }
  if (actor.year === '1st') {
    return {
      ok: false,
      data: null,
      error: 'Only 2nd, 3rd, and 4th year students are eligible to sell or donate gear.',
    };
  }

  const effectiveHallTicket = actor.hallTicketLocked
    ? actor.hallTicketNo
    : normalizeHallTicket(payload.hallTicketNo);

  const normalizedPayload = {
    ...payload,
    sellerRegId: normalizeRegId(payload.sellerRegId),
    hallTicketNo: effectiveHallTicket,
    sellerName: String(payload.sellerName || '').trim(),
    sellerBlock: String(payload.sellerBlock || '').trim(),
    sellerClassNo: String(payload.sellerClassNo || '').trim(),
    sellerSection: String(payload.sellerSection || '')
      .trim()
      .toUpperCase(),
    sellerPhone: normalizePhone(payload.sellerPhone),
    itemName: String(payload.itemName || '').trim(),
    description: String(payload.description || '').trim(),
    meetUpTime: String(payload.meetUpTime || '').trim(),
    price: payload.mode === 'Donate' ? 0 : Number(payload.price),
    originalPrice:
      payload.originalPrice !== '' &&
      payload.originalPrice !== null &&
      payload.originalPrice !== undefined
        ? Number(payload.originalPrice)
        : null,
  };

  const errors = validateListingForm(normalizedPayload);
  if (Object.keys(errors).length > 0) {
    return { ok: false, data: { errors }, error: Object.values(errors)[0] };
  }

  if (normalizedPayload.sellerRegId !== actor.regId) {
    return {
      ok: false,
      data: {
        errors: {
          sellerRegId: `Registration ID must match your logged-in account (${actor.regId}).`,
        },
      },
      error: `Registration ID must match your logged-in account (${actor.regId}).`,
    };
  }

  // Save and lock Hall Ticket on first listing if it was previously blank
  if (!actor.hallTicketLocked) {
    actor.hallTicketNo = effectiveHallTicket;
    actor.hallTicketLocked = true;
  }

  const newListing = {
    id: generateId('lst'),
    sellerId: actor.id,
    sellerRegId: actor.regId,
    sellerName: normalizedPayload.sellerName,
    sellerGender: actor.gender,
    sellerYear: actor.year,
    sellerBranch: actor.branch,
    sellerBlock: normalizedPayload.sellerBlock,
    sellerClassNo: normalizedPayload.sellerClassNo,
    sellerSection: normalizedPayload.sellerSection,
    sellerPhone: normalizedPayload.sellerPhone,
    itemName: normalizedPayload.itemName,
    category: normalizedPayload.category,
    description: normalizedPayload.description,
    originalPrice: normalizedPayload.originalPrice,
    price: normalizedPayload.mode === 'Donate' ? 0 : normalizedPayload.price,
    mode: normalizedPayload.mode,
    usage: normalizedPayload.usage,
    photoDataUrl: normalizedPayload.photoDataUrl || getSampleGearPhoto(normalizedPayload.category),
    meetUpSpot: normalizedPayload.meetUpSpot,
    meetUpTime: normalizedPayload.meetUpTime,
    status: 'Available',
    lockedRequestId: null,
    lockedBuyerId: null,
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
    completedAt: null,
    createdAt: new Date().toISOString(),
  };

  db.listings.unshift(newListing);
  writeDb(db);

  return {
    ok: true,
    data: {
      listing: sanitizeListingForViewer(newListing, actor.id),
      user: sanitizeUser(actor),
    },
    error: null,
  };
}

export async function getListings(actorId, filters = {}) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required to browse campus listings.' };
  }

  const {
    mode = 'all',
    branch = 'all',
    category = 'all',
    status = 'active',
    search = '',
  } = filters;

  const q = String(search || '')
    .trim()
    .toLowerCase();

  const matching = db.listings.filter((l) => {
    if (l.sellerGender !== actor.gender) return false;
    if (l.status === 'Removed') return false;
    if (mode !== 'all' && l.mode !== mode) return false;
    if (branch !== 'all' && l.sellerBranch !== branch) return false;
    if (category !== 'all' && l.category !== category) return false;

    if (status === 'active') {
      if (l.status !== 'Available' && l.status !== 'Fixed/Locked') return false;
    } else if (status !== 'all' && l.status !== status) {
      return false;
    }

    if (q) {
      const hay =
        `${l.itemName} ${l.description} ${l.category} ${l.sellerBranch} ${l.sellerName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const enriched = matching.map((l) => {
    const activeQueue = db.requests.filter(
      (r) => r.listingId === l.id && (r.status === 'pending' || r.status === 'locked')
    );
    const myRequest = activeQueue.find((r) => r.buyerId === actor.id) || null;
    return {
      ...sanitizeListingForViewer(l, actor.id),
      queueCount: activeQueue.length,
      myRequest,
    };
  });

  return {
    ok: true,
    data: { listings: enriched },
    error: null,
  };
}

export async function getListingById(actorId, listingId) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required to view this item.' };
  }

  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing || listing.status === 'Removed') {
    return { ok: false, data: null, error: 'Listing not found or no longer available.' };
  }

  if (listing.sellerGender !== actor.gender) {
    return {
      ok: false,
      data: null,
      error: `Access denied: this listing belongs to the ${listing.sellerGender} portal.`,
    };
  }

  const isSeller = listing.sellerId === actor.id;
  const allRequests = db.requests
    .filter((r) => r.listingId === listing.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const activeQueue = allRequests
    .filter((r) => r.status === 'pending' || r.status === 'locked')
    .map((r) => ({
      id: r.id,
      listingId: r.listingId,
      buyerId: r.buyerId,
      buyerName: r.buyerName,
      buyerYear: r.buyerYear,
      buyerBranch: r.buyerBranch,
      buyerRegId: isSeller || r.buyerId === actor.id ? r.buyerRegId : undefined,
      buyerHallTicket: isSeller || r.buyerId === actor.id ? r.buyerHallTicket : undefined,
      verificationIdUsed: isSeller || r.buyerId === actor.id ? r.verificationIdUsed : undefined,
      position: r.position,
      status: r.status,
      createdAt: r.createdAt,
    }));

  const myRequests = allRequests.filter((r) => r.buyerId === actor.id);
  const myActiveRequest = activeQueue.find((r) => r.buyerId === actor.id) || null;

  const existingReport = db.reports.find(
    (rep) => rep.listingId === listing.id && rep.reporterId === actor.id
  );

  // Determine who can be reported on this listing by actor
  let reportableTarget = null;
  if (isSeller) {
    const lockedOrCompleted =
      allRequests.find((r) => r.status === 'locked' || r.status === 'completed') || allRequests[0];
    if (lockedOrCompleted) {
      reportableTarget = {
        id: lockedOrCompleted.buyerId,
        name: lockedOrCompleted.buyerName,
        regId: lockedOrCompleted.buyerRegId,
        hallTicketNo: lockedOrCompleted.buyerHallTicket,
      };
    }
  } else if (myRequests.length > 0) {
    const sellerUser = db.users.find((u) => u.id === listing.sellerId);
    reportableTarget = {
      id: listing.sellerId,
      name: listing.sellerName,
      regId: listing.sellerRegId,
      hallTicketNo: sellerUser?.hallTicketNo || '',
    };
  }

  return {
    ok: true,
    data: {
      listing: sanitizeListingForViewer(listing, actor.id),
      queue: activeQueue,
      myActiveRequest,
      myRequests,
      reportableTarget,
      alreadyReported: Boolean(existingReport),
    },
    error: null,
  };
}

export async function getMyHistory(actorId) {
  const db = readDb();
  const actor = db.users.find((u) => u.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required.' };
  }

  const myListings = db.listings
    .filter((l) => l.sellerId === actor.id && l.sellerGender === actor.gender)
    .map((l) => {
      const queue = db.requests.filter(
        (r) => r.listingId === l.id && (r.status === 'pending' || r.status === 'locked')
      );
      const completedReq = db.requests.find(
        (r) => r.listingId === l.id && r.status === 'completed'
      );
      const lockedReq = queue.find((r) => r.status === 'locked') || null;
      return {
        ...sanitizeListingForViewer(l, actor.id),
        queueCount: queue.length,
        lockedBuyer: lockedReq
          ? {
              id: lockedReq.buyerId,
              name: lockedReq.buyerName,
              regId: lockedReq.buyerRegId,
              hallTicketNo: lockedReq.buyerHallTicket,
              year: lockedReq.buyerYear,
              branch: lockedReq.buyerBranch,
            }
          : null,
        completedBuyer: completedReq
          ? {
              id: completedReq.buyerId,
              name: completedReq.buyerName,
              regId: completedReq.buyerRegId,
              hallTicketNo: completedReq.buyerHallTicket,
            }
          : null,
      };
    });

  const myRequests = db.requests
    .filter((r) => r.buyerId === actor.id && r.buyerGender === actor.gender)
    .map((r) => {
      const listing = db.listings.find((l) => l.id === r.listingId);
      if (!listing) return null;
      const sellerUser = db.users.find((u) => u.id === listing.sellerId);
      return {
        request: r,
        listing: sanitizeListingForViewer(listing, actor.id),
        sellerReportInfo: {
          id: listing.sellerId,
          name: listing.sellerName,
          regId: listing.sellerRegId,
          hallTicketNo: sellerUser?.hallTicketNo || '',
        },
      };
    })
    .filter(Boolean)
    .sort(
      (a, b) => new Date(b.request.createdAt).getTime() - new Date(a.request.createdAt).getTime()
    );

  const activeQueues = myRequests.filter(
    (x) => x.request.status === 'pending' && x.listing.status !== 'Removed'
  );
  const lockedMeetups = myRequests.filter(
    (x) => x.request.status === 'locked' && x.listing.status === 'Fixed/Locked'
  );
  const completedPurchases = myRequests.filter((x) => x.request.status === 'completed');

  const myCompletedSales = myListings.filter((l) => l.status === 'Sold' || l.status === 'Donated');
  const myActiveListings = myListings.filter(
    (l) => l.status === 'Available' || l.status === 'Fixed/Locked'
  );

  const myReports = db.reports.filter((rep) => rep.reporterId === actor.id);

  return {
    ok: true,
    data: {
      myListings,
      myActiveListings,
      myCompletedSales,
      activeQueues,
      lockedMeetups,
      completedPurchases,
      myReports,
    },
    error: null,
  };
}

export async function getNotifications(actorId) {
  const db = readDb();
  const list = db.notifications
    .filter((n) => n.userId === actorId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return { ok: true, data: { notifications: list }, error: null };
}

export async function markNotificationRead(actorId, notificationId) {
  const db = readDb();
  const item = db.notifications.find((n) => n.id === notificationId && n.userId === actorId);
  if (item) {
    item.read = true;
    writeDb(db);
  }
  return { ok: true, data: { updated: true }, error: null };
}
