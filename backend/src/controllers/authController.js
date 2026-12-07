/**
 * @file HTTP controllers for auth, roster, passkey reset, and faculty PIN unlock endpoints.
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
      okJson(res, await authService.login(req.validatedBody));
    }),
    me: (req, res) => okJson(res, { user: sanitizeUser(req.user) }),
    logout: (_req, res) => okJson(res, { loggedOut: true }),
    demoUsers: (_req, res) => okJson(res, authService.getDemoUsers()),
    demoSwitch: (req, res) => okJson(res, authService.switchDemoUser(req.validatedBody.userId)),
    resetRequest: wrapAsync(async (req, res) => {
      okJson(res, await authService.requestPasswordReset(req.validatedBody));
    }),
    resetVerify: (req, res) => okJson(res, authService.verifyPasswordResetOtp(req.validatedBody)),
    resetComplete: wrapAsync(async (req, res) => {
      okJson(res, await authService.completePasswordReset(req.validatedBody));
    }),
    unlockAdmin: (req, res) => okJson(res, authService.unlockAdminPin(req.validatedBody.pin)),
    lockAdmin: (_req, res) => okJson(res, { unlocked: false }),
  };
}
