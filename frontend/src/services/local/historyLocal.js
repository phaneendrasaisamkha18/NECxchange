/**
 * @file Local offline-mode student history & notifications projections.
 * @description Split cleanly from listingLocal to stay modular under line and complexity caps.
 * @module @necxchange/frontend/services/local/historyLocal
 */

import { readDb, writeDb } from '../storage';
import { reconcileExpiredLocks, sanitizeListingForViewer } from './queueHelpers';

function projectSellerHistoryRow(db, item, actorId) {
  const queue = db.requests.filter(
    (req) => req.listingId === item.id && (req.status === 'pending' || req.status === 'locked')
  );
  const lockedReq = queue.find((req) => req.status === 'locked') || null;
  const doneReq =
    db.requests.find((req) => req.listingId === item.id && req.status === 'completed') || null;
  return {
    ...sanitizeListingForViewer(item, actorId),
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
    completedBuyer: doneReq
      ? {
          id: doneReq.buyerId,
          name: doneReq.buyerName,
          regId: doneReq.buyerRegId,
          hallTicketNo: doneReq.buyerHallTicket,
        }
      : null,
  };
}

function projectBuyerHistoryRow(db, req, actorId) {
  const listing = db.listings.find((item) => item.id === req.listingId);
  if (!listing) {
    return null;
  }
  const seller = db.users.find((usr) => usr.id === listing.sellerId);
  return {
    request: req,
    listing: sanitizeListingForViewer(listing, actorId),
    sellerReportInfo: {
      id: listing.sellerId,
      name: listing.sellerName,
      regId: listing.sellerRegId,
      hallTicketNo: seller ? seller.hallTicketNo || '' : '',
    },
  };
}

function assembleHistoryBuckets(db, myListings, myRequests, actorId) {
  return {
    myListings,
    myActiveListings: myListings.filter(
      (item) => item.status === 'Available' || item.status === 'Fixed/Locked'
    ),
    myCompletedSales: myListings.filter(
      (item) => item.status === 'Sold' || item.status === 'Donated'
    ),
    activeQueues: myRequests.filter(
      (row) => row.request.status === 'pending' && row.listing.status !== 'Removed'
    ),
    lockedMeetups: myRequests.filter(
      (row) => row.request.status === 'locked' && row.listing.status === 'Fixed/Locked'
    ),
    completedPurchases: myRequests.filter((row) => row.request.status === 'completed'),
    myReports: db.reports.filter((rep) => rep.reporterId === actorId),
  };
}

/**
 * Build activity history buckets for the signed-in student.
 *
 * @param {string} actorId - Signed-in student ID.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Student history summary.
 */
export async function getMyHistory(actorId) {
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  const actor = db.users.find((usr) => usr.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required.' };
  }
  const myListings = db.listings
    .filter((item) => item.sellerId === actor.id)
    .map((item) => projectSellerHistoryRow(db, item, actor.id));
  const myRequests = db.requests
    .filter((req) => req.buyerId === actor.id)
    .map((req) => projectBuyerHistoryRow(db, req, actor.id))
    .filter(Boolean)
    .sort(
      (first, second) => Date.parse(second.request.createdAt) - Date.parse(first.request.createdAt)
    );

  return {
    ok: true,
    data: assembleHistoryBuckets(db, myListings, myRequests, actor.id),
    error: null,
  };
}

/**
 * Retrieve all notifications for `actorId` sorted newest first.
 *
 * @param {string} actorId - Signed-in user ID.
 * @returns {Promise<{ ok: true, data: { notifications: Array<object> }, error: null }>} Notification list envelope.
 */
export async function getNotifications(actorId) {
  const list = readDb()
    .notifications.filter((item) => item.userId === actorId)
    .sort(
      (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
    );
  return { ok: true, data: { notifications: list }, error: null };
}

/**
 * Mark a user notification as read in local storage.
 *
 * @param {string} actorId - Signed-in user ID.
 * @param {string} notificationId - Target notification ID.
 * @returns {Promise<{ ok: true, data: { updated: boolean }, error: null }>} Acknowledgement envelope.
 */
export async function markNotificationRead(actorId, notificationId) {
  const db = readDb();
  const item = db.notifications.find(
    (entry) => entry.id === notificationId && entry.userId === actorId
  );
  if (item) {
    Object.assign(item, { read: true });
    writeDb(db);
  }
  return { ok: true, data: { updated: true }, error: null };
}
