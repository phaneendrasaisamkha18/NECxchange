/**
 * @file Express routes for campus listings, history, notifications, FIFO queues, inspection, and OTP handover.
 * @description Imports only controllers and middleware respecting strict module boundaries.
 * @module @necxchange/backend/routes/listingRoutes
 */

import express from 'express';
import {
  createListingSchema,
  historyQuerySchema,
  idParamSchema,
  listingQuerySchema,
  queueActionParamsSchema,
} from '@necxchange/shared';
import { createRequireStudentOrAdmin } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';

function mountHistoryAndAlertRoutes(router, controller, authMiddleware) {
  router.get(
    '/history',
    authMiddleware.requireAuth,
    validateQuery(historyQuerySchema),
    controller.history
  );
  router.get('/notifications', authMiddleware.requireAuth, controller.notifications);
  router.post(
    '/notifications/:id/read',
    validateParams(idParamSchema),
    authMiddleware.requireAuth,
    controller.markRead
  );
}

function mountCatalogRoutes(router, controller, deps) {
  const { authMiddleware, requireStudentOrAdmin, limiters, idempotency } = deps;
  router.get(
    '/listings',
    requireStudentOrAdmin,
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
  router.get(
    '/listings/:id',
    validateParams(idParamSchema),
    requireStudentOrAdmin,
    controller.getById
  );
  router.get(
    '/listings/:id/image',
    validateParams(idParamSchema),
    requireStudentOrAdmin,
    controller.getImage
  );
  mountHistoryAndAlertRoutes(router, controller, authMiddleware);
}

function mountOtpRoutes(router, controller, { authMiddleware, limiters }) {
  router.post(
    '/listings/:id/inspection',
    validateParams(idParamSchema),
    authMiddleware.requireAuth,
    controller.submitInspection
  );
  router.post(
    '/listings/:id/otp/send',
    validateParams(idParamSchema),
    authMiddleware.requireAuth,
    limiters.otpLimiter,
    controller.sendOtp
  );
  router.post(
    '/listings/:id/otp/verify',
    validateParams(idParamSchema),
    authMiddleware.requireAuth,
    limiters.otpLimiter,
    controller.verifyOtp
  );
}

function mountQueueRoutes(router, controller, deps) {
  const { authMiddleware, limiters, idempotency } = deps;
  router.post(
    '/listings/:id/request',
    validateParams(idParamSchema),
    authMiddleware.requireAuth,
    limiters.writeLimiter,
    idempotency,
    controller.requestItem
  );
  router.post(
    '/listings/:id/requests/:reqId/cancel',
    validateParams(queueActionParamsSchema),
    authMiddleware.requireAuth,
    controller.cancelRequest
  );
  router.post(
    '/listings/:id/requests/:reqId/accept',
    validateParams(queueActionParamsSchema),
    authMiddleware.requireAuth,
    controller.acceptRequest
  );
  router.post(
    '/listings/:id/requests/:reqId/reject-noshow',
    validateParams(queueActionParamsSchema),
    authMiddleware.requireAuth,
    controller.rejectNoShow
  );
  mountOtpRoutes(router, controller, deps);
}

/**
 * Mount listing browse, history, queue lock, inspection checklist, and OTP verification routes.
 *
 * @param {{ controller: object, authMiddleware: object, adminGuard: object, limiters: object, idempotency: Function }} deps - Route dependencies.
 * @returns {import('express').Router} Configured router.
 */
export function createListingRouter({
  controller,
  authMiddleware,
  adminGuard,
  limiters,
  idempotency,
}) {
  const router = express.Router();
  const requireStudentOrAdmin = createRequireStudentOrAdmin({
    requireAuth: authMiddleware.requireAuth,
    adminGuard,
  });
  mountCatalogRoutes(router, controller, {
    authMiddleware,
    requireStudentOrAdmin,
    limiters,
    idempotency,
  });
  mountQueueRoutes(router, controller, { authMiddleware, limiters, idempotency });
  return router;
}
