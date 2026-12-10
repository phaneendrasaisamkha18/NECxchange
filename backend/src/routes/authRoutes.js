/**
 * @file Express routes for authentication, student roster lookup/upload, passkey resets, and admin PIN unlock.
 * @description Imports only controllers and middleware cleanly respecting module boundary rules.
 * @module @necxchange/backend/routes/authRoutes
 */

import express from 'express';
import {
  adminPinSchema,
  demoSwitchSchema,
  loginSchema,
  regIdParamSchema,
  resetPasskeySchema,
  resetRequestSchema,
  resetVerifySchema,
  rosterCsvSchema,
  signUpSchema,
} from '@necxchange/shared';
import { validateBody, validateParams } from '../middleware/validate.js';

function mountSessionRoutes(router, controller, { authMiddleware, limiters }) {
  router.post('/auth/signup', limiters.authLimiter, validateBody(signUpSchema), controller.signUp);
  router.post('/auth/login', limiters.authLimiter, validateBody(loginSchema), controller.login);
  router.get('/auth/me', authMiddleware.requireAuth, controller.me);
  router.post('/auth/logout', controller.logout);
  router.get('/auth/demo-users', controller.demoUsers);
  router.post('/auth/demo-switch', validateBody(demoSwitchSchema), controller.demoSwitch);
}

function mountResetRoutes(router, controller, limiters) {
  router.post(
    '/auth/reset/request',
    limiters.authLimiter,
    validateBody(resetRequestSchema),
    controller.resetRequest
  );
  router.post(
    '/auth/reset/verify',
    limiters.otpLimiter,
    validateBody(resetVerifySchema),
    controller.resetVerify
  );
  router.post(
    '/auth/reset/complete',
    limiters.otpLimiter,
    validateBody(resetPasskeySchema),
    controller.resetComplete
  );
}

function mountRecoveryAndAdminRoutes(router, controller, { adminGuard, limiters }) {
  router.get(
    '/auth/roster/:regId',
    limiters.rosterLookupLimiter,
    validateParams(regIdParamSchema),
    controller.lookupRoster
  );
  router.get('/auth/roster', adminGuard.requireAdmin, controller.getRoster);
  router.post(
    '/auth/roster',
    adminGuard.requireAdmin,
    validateBody(rosterCsvSchema),
    controller.uploadRoster
  );
  mountResetRoutes(router, controller, limiters);
  router.post(
    '/admin/unlock',
    limiters.authLimiter,
    validateBody(adminPinSchema),
    controller.unlockAdmin
  );
  router.post('/admin/lock', controller.lockAdmin);
}

/**
 * Mount authentication, passkey-reset, and roster routes onto an Express Router.
 *
 * @param {{ controller: object, authMiddleware: object, adminGuard: object, limiters: object }} deps - Route dependencies.
 * @returns {import('express').Router} Configured router.
 */
export function createAuthRouter({ controller, authMiddleware, adminGuard, limiters }) {
  const router = express.Router();
  mountSessionRoutes(router, controller, { authMiddleware, limiters });
  mountRecoveryAndAdminRoutes(router, controller, { adminGuard, limiters });
  return router;
}
