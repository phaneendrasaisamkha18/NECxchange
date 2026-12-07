/**
 * @file View-scoped projection helpers for listing detail queues and student history tabs.
 * @description Shapes `/api/listings/:id` and `/api/history` identically to offline fallback contracts.
 * @module @necxchange/backend/services/listingProjections
 */

import { sanitizeListingForViewer } from './serializers.js';

function projectQueueEntry(req, listing, viewerId, adminVerified) {
  const isSelfOrSeller = listing.sellerId === viewerId || req.buyerId === viewerId || adminVerified;
  return {
    id: req.id,
    listingId: req.listingId,
    buyerId: req.buyerId,
    buyerName: req.buyerName,
    buyerYear: req.buyerYear,
    buyerBranch: req.buyerBranch,
    buyerRegId: isSelfOrSeller ? req.buyerRegId : undefined,
    buyerHallTicket: isSelfOrSeller ? req.buyerHallTicket : undefined,
    verificationIdUsed: isSelfOrSeller ? req.verificationIdUsed : 'Verified',
    position: req.position,
    status: req.status,
    createdAt: req.createdAt,
  };
}

function resolveReportableTarget(params) {
  const { isSeller, allRequests, myRequests, listing, indexes } = params;
  if (isSeller) {
    const picked =
      allRequests.find((req) => req.status === 'locked' || req.status === 'completed') ||
      allRequests[0];
    if (!picked) {
      return null;
    }
    return {
      id: picked.buyerId,
      name: picked.buyerName,
      regId: picked.buyerRegId,
      hallTicketNo: picked.buyerHallTicket,
    };
  }
  if (myRequests.length === 0) {
    return null;
  }
  const sellerUser = indexes.usersById.get(listing.sellerId);
  return {
    id: listing.sellerId,
    name: listing.sellerName,
    regId: listing.sellerRegId,
    hallTicketNo: sellerUser ? sellerUser.hallTicketNo || '' : '',
  };
}

/**
 * Project listing detail, active queue, buyer requests, and reportable counterparty target.
 *
 * @param {object} ctx - Repository snapshot and viewer parameters.
 * @returns {object} Listing detail response bundle.
 */
export function buildListingDetailProjection(ctx) {
  const { state, indexes, listing, viewerId, adminVerified } = ctx;
  const isSeller = Boolean(viewerId) && listing.sellerId === viewerId;
  const allReqs = [...(indexes.requestsByListing.get(listing.id) || [])].sort(
    (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
  );
  const queue = allReqs
    .filter((req) => req.status === 'pending' || req.status === 'locked')
    .sort((first, second) => first.position - second.position)
    .map((req) => projectQueueEntry(req, listing, viewerId, adminVerified));

  const myRequests = viewerId ? allReqs.filter((req) => req.buyerId === viewerId) : [];
  const myActiveRequest = viewerId ? queue.find((req) => req.buyerId === viewerId) || null : null;
  const alreadyReported =
    Boolean(viewerId) &&
    state.reports.some((rep) => rep.listingId === listing.id && rep.reporterId === viewerId);

  return {
    listing: sanitizeListingForViewer(listing, viewerId, adminVerified),
    queue,
    myActiveRequest,
    myRequests,
    reportableTarget: viewerId
      ? resolveReportableTarget({ isSeller, allRequests: allReqs, myRequests, listing, indexes })
      : null,
    alreadyReported,
  };
}

function projectSellerListingItem(item, actorId, indexes) {
  const reqs = indexes.requestsByListing.get(item.id) || [];
  const activeQueue = reqs.filter((req) => req.status === 'pending' || req.status === 'locked');
  const completedReq = reqs.find((req) => req.status === 'completed') || null;
  const lockedReq = activeQueue.find((req) => req.status === 'locked') || null;

  return {
    ...sanitizeListingForViewer(item, actorId),
    queueCount: activeQueue.length,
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
}

function buildBuyerRequestProjections(indexes, actor) {
  return [...(indexes.requestsByBuyer.get(actor.id) || [])]
    .map((req) => {
      const parent = indexes.listingsById.get(req.listingId);
      if (!parent) {
        return null;
      }
      const sellerUser = indexes.usersById.get(parent.sellerId);
      return {
        request: req,
        listing: sanitizeListingForViewer(parent, actor.id),
        sellerReportInfo: {
          id: parent.sellerId,
          name: parent.sellerName,
          regId: parent.sellerRegId,
          hallTicketNo: sellerUser ? sellerUser.hallTicketNo || '' : '',
        },
      };
    })
    .filter(Boolean)
    .sort(
      (first, second) => Date.parse(second.request.createdAt) - Date.parse(first.request.createdAt)
    );
}

/**
 * Project complete student activity history (listings, active queues, locked meetups, reports).
 *
 * @param {object} ctx - Repository snapshot and actor.
 * @returns {object} History buckets matching UI expectations.
 */
export function buildStudentHistoryProjection(ctx) {
  const { state, indexes, actor } = ctx;
  const myListings = [...(indexes.listingsBySeller.get(actor.id) || [])]
    .sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt))
    .map((item) => projectSellerListingItem(item, actor.id, indexes));
  const myRequests = buildBuyerRequestProjections(indexes, actor);

  return {
    myListings,
    myActiveListings: myListings.filter(
      (item) => item.status === 'Available' || item.status === 'Fixed/Locked'
    ),
    myCompletedSales: myListings.filter(
      (item) => item.status === 'Sold' || item.status === 'Donated'
    ),
    activeQueues: myRequests.filter(
      (entry) => entry.request.status === 'pending' && entry.listing.status !== 'Removed'
    ),
    lockedMeetups: myRequests.filter(
      (entry) => entry.request.status === 'locked' && entry.listing.status === 'Fixed/Locked'
    ),
    completedPurchases: myRequests.filter((entry) => entry.request.status === 'completed'),
    myReports: state.reports.filter((rep) => rep.reporterId === actor.id),
  };
}
