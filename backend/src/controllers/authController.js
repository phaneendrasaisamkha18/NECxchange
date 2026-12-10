/**
 * @file HTTP controllers for auth, roster, passkey reset, session revocation, and faculty PIN unlock endpoints.
 * @description Adapts Express requests cleanly to `authService` and standard `{ ok, data, error }` JSON.
 * @module @necxchange/backend/controllers/authController
 */

import { HTTP_CREATED, HTTP_OK } from '../config/constants.js';
import { sanitizeUser } from '../services/serializers.js';

function okJson(res, data, status = HTTP_OK) {
  res.status(status).json({ ok: true, data, error: null });
}

function wrapAsync(fn) {
  return function asyncController(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function buildResetAndAdminHandlers(authService) {
  return {
    resetRequest: wrapAsync(async (req, res) => {
      okJson(res, await authService.requestPasswordReset(req.validatedBody));
    }),
    resetVerify: wrapAsync(async (req, res) => {
      okJson(res, await authService.verifyPasswordResetOtp(req.validatedBody, req.ip));
    }),
    resetComplete: wrapAsync(async (req, res) => {
      okJson(res, await authService.completePasswordReset(req.validatedBody, req.ip));
    }),
    unlockAdmin: wrapAsync(async (req, res) => {
      okJson(res, await authService.unlockAdminPin(req.validatedBody.pin, req.ip));
    }),
    lockAdmin: wrapAsync(async (req, res) => {
      await authService.lockAdminSession(req);
      okJson(res, { unlocked: false });
    }),
  };
}

/**
 * Create auth HTTP controller handlers.
 *
 * @param {object} authService - Auth service instance.
 * @returns {object} Controller handler map.
 */
export function createAuthController(authService) {
  return {
    lookupRoster: (req, res) => okJson(res, authService.lookupRoster(req.params.regId)),
    getRoster: (_req, res) => okJson(res, authService.getRoster()),
    uploadRoster: wrapAsync(async (req, res) => {
      okJson(res, await authService.uploadRosterCsv(req.validatedBody.csvText));
    }),
    signUp: wrapAsync(async (req, res) => {
      okJson(res, await authService.signUp(req.validatedBody), HTTP_CREATED);
    }),
    login: wrapAsync(async (req, res) => {
      okJson(res, await authService.login(req.validatedBody, req.ip));
    }),
    me: (req, res) => okJson(res, { user: sanitizeUser(req.user) }),
    logout: wrapAsync(async (req, res) => {
      await authService.logoutSession(req);
      okJson(res, { loggedOut: true });
    }),
    demoUsers: (_req, res) => okJson(res, authService.getDemoUsers()),
    demoSwitch: (req, res) => okJson(res, authService.switchDemoUser(req.validatedBody.userId)),
    ...buildResetAndAdminHandlers(authService),
  };
}
