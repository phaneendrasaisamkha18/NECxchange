/**
 * @file Hardened JWT bearer authentication with pinned HS256 claims and jti revocation denylist.
 * @description Verifies HS256 tokens, checks `jti` revocations and suspensions, and revokes on logout.
 * @module @necxchange/backend/middleware/auth
 */

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { JWT_AUDIENCE, JWT_ISSUER, JWT_STUDENT_TTL } from '../config/constants.js';
import { patchTokenRevocationIndexes } from '../db/incrementalIndexes.js';
import { AuthError, ForbiddenError } from '../utils/errors.js';

const BEARER_PREFIX = 'Bearer ';
const JWT_VERIFY_OPTS = {
  algorithms: ['HS256'],
  issuer: JWT_ISSUER,
  audience: JWT_AUDIENCE,
};

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith(BEARER_PREFIX)) {
    return null;
  }
  return header.slice(BEARER_PREFIX.length).trim();
}

function isTokenRevoked(repo, jti, nowMs) {
  if (!jti) {
    return false;
  }
  const entry = repo.snapshot().indexes.tokenRevocationsByJti.get(jti);
  return Boolean(entry && new Date(entry.expiresAt || 0).getTime() > nowMs);
}

function loadActiveUser(repo, clock, userId) {
  const user = repo.snapshot().indexes.usersById.get(userId);
  if (!user) {
    throw new AuthError('Session user no longer exists. Please sign in again.');
  }
  if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() > clock.nowMs()) {
    throw new ForbiddenError(
      `Account suspended until ${user.suspendedUntil}. Contact NEC Anti-Ragging Faculty Desk.`
    );
  }
  return user;
}

function decodeJwtUser(token, deps) {
  try {
    const payload = jwt.verify(token, deps.env.JWT_SECRET, JWT_VERIFY_OPTS);
    if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string') {
      throw new AuthError('Invalid authentication token.');
    }
    if (isTokenRevoked(deps.repo, payload.jti, deps.clock.nowMs())) {
      throw new AuthError('Session revoked. Sign in again.');
    }
    return loadActiveUser(deps.repo, deps.clock, payload.sub);
  } catch (err) {
    if (err instanceof AuthError || err instanceof ForbiddenError) {
      throw err;
    }
    throw new AuthError('Authentication session expired or invalid.');
  }
}

async function revokeJwtEntry(repo, clock, jti, expSeconds) {
  if (!jti) {
    return;
  }
  const MS_IN_SEC = 1000;
  const expiresAt = expSeconds ? new Date(expSeconds * MS_IN_SEC).toISOString() : clock.nowIso();
  const nowMs = clock.nowMs();
  await repo.mutate(
    ({ state }) => {
      const active = (state.tokenRevocations || []).filter(
        (entry) => new Date(entry.expiresAt || 0).getTime() > nowMs && entry.jti !== jti
      );
      active.push({ jti, expiresAt });
      Object.assign(state, { tokenRevocations: active });
    },
    [],
    null,
    patchTokenRevocationIndexes
  );
}

function signStudentJwt(user, secret) {
  return jwt.sign({ sub: user.id, regId: user.regId, role: 'student' }, secret, {
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    jwtid: crypto.randomUUID(),
    expiresIn: JWT_STUDENT_TTL,
  });
}

async function revokeBearerToken(req, deps) {
  const token = extractBearerToken(req);
  if (!token) {
    return;
  }
  try {
    const decoded = jwt.verify(token, deps.env.JWT_SECRET, JWT_VERIFY_OPTS);
    if (decoded && typeof decoded === 'object') {
      await revokeJwtEntry(deps.repo, deps.clock, decoded.jti, decoded.exp);
    }
  } catch {
    // Already expired or invalid token needs no revocation
  }
}

function buildRequireAuth(deps) {
  return (req, _res, next) => {
    const token = extractBearerToken(req);
    if (!token) {
      next(new AuthError('Sign in required.'));
      return;
    }
    try {
      req.user = decodeJwtUser(token, deps);
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Authorize a request bearing either a valid Faculty Admin credential or a valid Student JWT.
 *
 * @param {{ requireAuth: Function, adminGuard: { isAdminRequest: (req: object) => boolean } }} deps - Student & admin guards.
 * @returns {Function} Express middleware rejecting anonymous or invalid callers with HTTP 401.
 */
export function createRequireStudentOrAdmin({ requireAuth, adminGuard }) {
  return (req, res, next) => {
    if (adminGuard && adminGuard.isAdminRequest(req)) {
      req.user = null;
      req.isAdmin = true;
      next();
      return;
    }
    requireAuth(req, res, next);
  };
}

/**
 * Create pinned JWT auth middleware, token signer, and `jti` revocation handler.
 *
 * @param {{ env: object, repo: object, clock: { nowMs: () => number, nowIso: () => string } }} deps - Auth dependencies.
 * @returns {{ requireAuth: Function, signStudentToken: Function, revokeRequestToken: Function }} Middleware bundle.
 */
export function createAuthMiddleware(deps) {
  return {
    signStudentToken: (user) => signStudentJwt(user, deps.env.JWT_SECRET),
    revokeRequestToken: (req) => revokeBearerToken(req, deps),
    requireAuth: buildRequireAuth(deps),
  };
}
