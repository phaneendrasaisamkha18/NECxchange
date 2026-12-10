/**
 * @file Express routes for campus listings, history, notifications, FIFO queues, inspection, and OTP handover.
 * @description Imports only controllers and middleware respecting strict module boundaries.
 * @module @necxchange/backend/routes/listingRoutes
 */

import express from 'express';
import { createListingSchema, listingQuerySchema } from '@necxchange/shared';
import { validateBody, validateQuery } from '../middleware/validate.js';

function mountCatalogRoutes(router, controller, { authMiddleware, limiters, idempotency }) {
  router.get(
    '/listings',
    authMiddleware.optionalAuth,
    validateQuery(listingQuerySchema),
    controller.list
  );
  router.post(
    '/listings',
    authMiddleware.requireAuth,
    limiters.writeLimiter,
    idempotency,
    validateBody(createListingSchema),
    controller.create
  );
  router.get('/listings/:id', authMiddleware.optionalAuth, controller.getById);
  router.get('/listings/:id/image', authMiddleware.optionalAuth, controller.getImage);
  router.get('/history', authMiddleware.requireAuth, controller.history);
  router.get('/notifications', authMiddleware.requireAuth, controller.notifications);
  router.post('/notifications/:id/read', authMiddleware.requireAuth, controller.markRead);
}

function mountOtpRoutes(router, controller, { authMiddleware, limiters }) {
  router.post('/listings/:id/inspection', authMiddleware.requireAuth, controller.submitInspection);
  router.post(
    '/listings/:id/otp/send',
    authMiddleware.requireAuth,
    limiters.otpLimiter,
    controller.sendOtp
  );
  router.post(
    '/listings/:id/otp/verify',
    authMiddleware.requireAuth,
    limiters.otpLimiter,
    controller.verifyOtp
  );
}

function mountQueueRoutes(router, controller, deps) {
  const { authMiddleware, limiters, idempotency } = deps;
  router.post(
    '/listings/:id/request',
    authMiddleware.requireAuth,
    limiters.writeLimiter,
    idempotency,
    controller.requestItem
  );
  router.post(
    '/listings/:id/requests/:reqId/cancel',
    authMiddleware.requireAuth,
    controller.cancelRequest
  );
  router.post(
    '/listings/:id/requests/:reqId/accept',
    authMiddleware.requireAuth,
    controller.acceptRequest
  );
  router.post(
    '/listings/:id/requests/:reqId/reject-noshow',
    authMiddleware.requireAuth,
    controller.rejectNoShow
  );
  mountOtpRoutes(router, controller, deps);
}

/**
 * Mount listing browse, history, queue lock, inspection checklist, and OTP verification routes.
 *
 * @param {{ controller: object, authMiddleware: object, limiters: object }} deps - Route dependencies.
 * @returns {import('express').Router} Configured router.
 */
export function createListingRouter({ controller, authMiddleware, limiters, idempotency }) {
  const router = express.Router();
  mountCatalogRoutes(router, controller, { authMiddleware, limiters, idempotency });
  mountQueueRoutes(router, controller, { authMiddleware, limiters, idempotency });
  return router;
}
