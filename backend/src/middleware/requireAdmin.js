/**
 * @file Faculty Governance PIN and 30-minute signed HS256 admin token verification middleware.
 * @description Validates admin access in constant time, honors `jti` revocation, and pins short TTL.
 * @module @necxchange/backend/middleware/requireAdmin
 */

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { JWT_ADMIN_TTL, JWT_AUDIENCE, JWT_ISSUER } from '../config/constants.js';
import { patchTokenRevocationIndexes } from '../db/incrementalIndexes.js';
import { ForbiddenError } from '../utils/errors.js';
import { safeCompareSecrets } from '../utils/timingSafe.js';

const ADMIN_VERIFY_OPTS = {
  algorithms: ['HS256'],
  issuer: JWT_ISSUER,
  audience: JWT_AUDIENCE,
};

function isAdminTokenRevoked(repo, clock, jti) {
  if (!repo || !clock || !jti) {
    return false;
  }
  const entry = repo.snapshot().indexes.tokenRevocationsByJti.get(jti);
  return Boolean(entry && new Date(entry.expiresAt || 0).getTime() > clock.nowMs());
}

function hasValidAdminJwt(headerVal, { env, repo, clock }) {
  if (typeof headerVal !== 'string' || !headerVal.trim()) {
    return false;
  }
  try {
    const decoded = jwt.verify(headerVal.trim(), env.JWT_SECRET, ADMIN_VERIFY_OPTS);
    if (!decoded || typeof decoded !== 'object' || decoded.role !== 'faculty_admin') {
      return false;
    }
    return !isAdminTokenRevoked(repo, clock, decoded.jti);
  } catch {
    return false;
  }
}

function checkAdminCredentials(req, deps) {
  if (hasValidAdminJwt(req.headers['x-admin-token'], deps)) {
    return true;
  }
  const adminPin = req.headers['x-admin-pin'];
  return typeof adminPin === 'string' && safeCompareSecrets(adminPin.trim(), deps.env.ADMIN_PIN);
}

function extractValidAdminJti(headerVal, secret) {
  if (typeof headerVal !== 'string' || !headerVal.trim()) {
    return null;
  }
  try {
    const decoded = jwt.verify(headerVal.trim(), secret, ADMIN_VERIFY_OPTS);
    if (!decoded || typeof decoded !== 'object' || !decoded.jti) {
      return null;
    }
    return { jti: decoded.jti, exp: decoded.exp };
  } catch {
    return null;
  }
}

async function revokeAdminJwtEntry(req, deps) {
  const tokenMeta = deps.repo
    ? extractValidAdminJti(req.headers['x-admin-token'], deps.env.JWT_SECRET)
    : null;
  if (!tokenMeta) {
    return;
  }
  const MS_IN_SEC = 1000;
  const expiresAt = tokenMeta.exp
    ? new Date(tokenMeta.exp * MS_IN_SEC).toISOString()
    : deps.clock.nowIso();
  const nowMs = deps.clock.nowMs();
  await deps.repo.mutate(
    ({ state }) => {
      const active = (state.tokenRevocations || []).filter(
        (item) => new Date(item.expiresAt || 0).getTime() > nowMs && item.jti !== tokenMeta.jti
      );
      active.push({ jti: tokenMeta.jti, expiresAt });
      Object.assign(state, { tokenRevocations: active });
    },
    [],
    null,
    patchTokenRevocationIndexes
  );
}

/**
 * Create admin verification, 30-min HS256 token signer, and revocation helpers.
 *
 * @param {{ env: object, repo?: object, clock?: { nowMs: () => number, nowIso: () => string } }} deps - Dependencies.
 * @returns {{ requireAdmin: Function, signAdminToken: () => string, isAdminRequest: (req: object) => boolean, revokeAdminRequest: (req: object) => Promise<void> }} Admin guard helpers.
 */
export function createAdminGuard(deps) {
  return {
    signAdminToken: () =>
      jwt.sign({ role: 'faculty_admin' }, deps.env.JWT_SECRET, {
        algorithm: 'HS256',
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
        jwtid: crypto.randomUUID(),
        expiresIn: JWT_ADMIN_TTL,
      }),
    isAdminRequest: (req) => checkAdminCredentials(req, deps),
    hasValidAdminToken: (req) => hasValidAdminJwt(req?.headers?.['x-admin-token'], deps),
    revokeAdminRequest: (req) => revokeAdminJwtEntry(req, deps),
    requireAdmin(req, _res, next) {
      if (!checkAdminCredentials(req, deps)) {
        next(new ForbiddenError('Faculty admin authorization required.'));
        return;
      }
      next();
    },
  };
}
