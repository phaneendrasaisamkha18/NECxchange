/**
 * @file HTTP controllers for listings, history, notifications, FIFO queue actions, and OTP handover.
 * @description Validates path + body composites cleanly and formats standard JSON envelopes.
 * @module @necxchange/backend/controllers/listingController
 */

import crypto from 'node:crypto';
import { inspectionSchema, requestItemSchema, verifyOtpSchema } from '@necxchange/shared';
import { HTTP_BAD_REQUEST, HTTP_CREATED, HTTP_NOT_FOUND, HTTP_OK } from '../config/constants.js';

const HTTP_NOT_MODIFIED = 304;
const ETAG_HASH_LEN = 24;
const IMAGE_CACHE_HEADER = 'private, no-cache';
const LISTINGS_CACHE_HEADER = 'private, no-cache';
const BASE64_IMAGE_REGEX = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

function computeStrongJsonEtag(payload) {
  const digest = crypto
    .createHash('sha256')
    .update(JSON.stringify(payload))
    .digest('hex')
    .slice(0, ETAG_HASH_LEN);
  return `"lst-${digest}"`;
}

function okJson(res, data, status = HTTP_OK) {
  res.status(status).json({ ok: true, data, error: null });
}

function badRequest(res, error) {
  res.status(HTTP_BAD_REQUEST).json({ ok: false, data: null, error });
}

function wrapAsync(fn) {
  return function asyncController(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function applyImageCacheHeaders(res, etag) {
  res.set('Cache-Control', IMAGE_CACHE_HEADER);
  res.set('ETag', etag);
  res.vary('Authorization');
}

function sendListingImage(listingService, adminGuard) {
  return (req, res) => {
    const { photoDataUrl, etag } = listingService.getListingImage({
      listingId: req.params.id,
      actor: req.user,
      adminVerified: adminGuard.isAdminRequest(req),
    });
    if (req.get('If-None-Match') === etag) {
      applyImageCacheHeaders(res, etag);
      res.status(HTTP_NOT_MODIFIED).end();
      return;
    }
    const match = BASE64_IMAGE_REGEX.exec(photoDataUrl);
    if (!match) {
      res.status(HTTP_NOT_FOUND).json({ ok: false, data: null, error: 'Image unavailable.' });
      return;
    }
    applyImageCacheHeaders(res, etag);
    res.set('Content-Type', match[1]);
    res.send(Buffer.from(match[2], 'base64'));
  };
}

function sendListingsPage(listingService, adminGuard) {
  return wrapAsync(async (req, res) => {
    const result = await listingService.getListings({
      actor: req.user,
      filters: req.validatedQuery,
      adminVerified: adminGuard.isAdminRequest(req),
    });
    const etag = computeStrongJsonEtag(result);
    res.setHeader('Cache-Control', LISTINGS_CACHE_HEADER);
    res.setHeader('Vary', 'Authorization, Origin');
    res.setHeader('ETag', etag);
    if (req.get('If-None-Match') === etag) {
      res.status(HTTP_NOT_MODIFIED).end();
      return;
    }
    okJson(res, result);
  });
}

function buildListingReadHandlers(listingService, adminGuard) {
  return {
    list: sendListingsPage(listingService, adminGuard),
    getById: wrapAsync(async (req, res) =>
      okJson(
        res,
        await listingService.getListingById({
          listingId: req.params.id,
          actor: req.user,
          adminVerified: adminGuard.isAdminRequest(req),
        })
      )
    ),
    getImage: sendListingImage(listingService, adminGuard),
  };
}

function buildCatalogHandlers(listingService, adminGuard) {
  return {
    ...buildListingReadHandlers(listingService, adminGuard),
    create: wrapAsync(async (req, res) =>
      okJson(res, await listingService.createListing(req.user, req.validatedBody), HTTP_CREATED)
    ),
    history: wrapAsync(async (req, res) =>
      okJson(res, await listingService.getMyHistory(req.user))
    ),
    notifications: (req, res) => okJson(res, listingService.getNotifications(req.user)),
    markRead: wrapAsync(async (req, res) =>
      okJson(res, await listingService.markNotificationRead(req.user, req.params.id))
    ),
  };
}

function handlePostInspection(queueService) {
  return wrapAsync(async (req, res) => {
    const parsed = inspectionSchema.safeParse({
      listingId: req.params.id,
      matchesPhoto: req.body?.matchesPhoto,
      working: req.body?.working,
      noDamage: req.body?.noDamage,
      buyer: req.body?.buyer,
      seller: req.body?.seller,
    });
    if (!parsed.success) {
      badRequest(res, 'Confirm all three checks (matches photo, working, and no damage).');
      return;
    }
    okJson(res, await queueService.submitInspection(req.user, parsed.data));
  });
}

function handlePostVerifyOtp(queueService) {
  return wrapAsync(async (req, res) => {
    const parsed = verifyOtpSchema.safeParse({ listingId: req.params.id, otp: req.body?.otp });
    if (!parsed.success) {
      badRequest(res, parsed.error.issues[0]?.message || 'Enter the 4-digit OTP.');
      return;
    }
    okJson(res, await queueService.verifyOtp(req.user, parsed.data, req.ip));
  });
}

function buildOtpAndInspectionHandlers(queueService) {
  return {
    submitInspection: handlePostInspection(queueService),
    sendOtp: wrapAsync(async (req, res) =>
      okJson(res, await queueService.sendOtp(req.user, { listingId: req.params.id }))
    ),
    verifyOtp: handlePostVerifyOtp(queueService),
  };
}

function buildQueueHandlers(queueService) {
  const byReqParams = (method) =>
    wrapAsync(async (req, res) =>
      okJson(res, await method(req.user, { listingId: req.params.id, requestId: req.params.reqId }))
    );

  return {
    requestItem: wrapAsync(async (req, res) => {
      const parsed = requestItemSchema.safeParse({
        listingId: req.params.id,
        verificationId: req.body?.verificationId,
      });
      if (!parsed.success) {
        badRequest(res, parsed.error.issues[0]?.message || 'Invalid verification ID.');
        return;
      }
      okJson(res, await queueService.requestItem(req.user, parsed.data), HTTP_CREATED);
    }),
    cancelRequest: byReqParams(queueService.cancelRequest),
    acceptRequest: byReqParams(queueService.acceptRequest),
    rejectNoShow: byReqParams(queueService.rejectNoShow),
    ...buildOtpAndInspectionHandlers(queueService),
  };
}

/**
 * Create listing and FIFO queue HTTP controller handlers.
 *
 * @param {{ listingService: object, queueService: object, adminGuard: object }} deps - Services and admin guard.
 * @returns {object} Controller handler map.
 */
export function createListingController({ listingService, queueService, adminGuard }) {
  return {
    ...buildCatalogHandlers(listingService, adminGuard),
    ...buildQueueHandlers(queueService),
  };
}
