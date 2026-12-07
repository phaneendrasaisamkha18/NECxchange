/**
 * @file Faculty Governance PIN and signed admin-token verification middleware.
 * @description Validates admin access in constant time before exposing moderation queues or case files.
 * @module @necxchange/backend/middleware/requireAdmin
 */

import jwt from 'jsonwebtoken';
import { ForbiddenError } from '../utils/errors.js';
import { safeCompareSecrets } from '../utils/timingSafe.js';

function hasValidAdminJwt(headerVal, jwtSecret) {
  if (typeof headerVal !== 'string' || !headerVal.trim()) {
    return false;
  }
  try {
    const decoded = jwt.verify(headerVal.trim(), jwtSecret);
    return Boolean(decoded && typeof decoded === 'object' && decoded.role === 'faculty_admin');
  } catch {
    return false;
  }
}

function checkAdminCredentials(req, env) {
  if (hasValidAdminJwt(req.headers['x-admin-token'], env.JWT_SECRET)) {
    return true;
  }
  const adminPin = req.headers['x-admin-pin'];
  return typeof adminPin === 'string' && safeCompareSecrets(adminPin.trim(), env.ADMIN_PIN);
}

/**
 * Create admin verification and token-signing helpers.
 *
 * @param {{ env: object }} deps - Environment configuration.
 * @returns {{ requireAdmin: Function, signAdminToken: () => string, isAdminRequest: (req: object) => boolean }} Admin guard helpers.
 */
export function createAdminGuard({ env }) {
  return {
    signAdminToken: () => jwt.sign({ role: 'faculty_admin' }, env.JWT_SECRET, { expiresIn: '12h' }),
    isAdminRequest: (req) => checkAdminCredentials(req, env),
    requireAdmin(req, _res, next) {
      if (!checkAdminCredentials(req, env)) {
        next(new ForbiddenError('Faculty admin authorization required.'));
        return;
      }
      next();
    },
  };
}
