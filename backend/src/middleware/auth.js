/**
 * @file JWT bearer authentication and suspension-enforcement middleware.
 * @description Verifies signed HS256 tokens, looks up users in O(1), and enforces 2-month suspension blocks.
 * @module @necxchange/backend/middleware/auth
 */

import jwt from 'jsonwebtoken';
import { AuthError, ForbiddenError } from '../utils/errors.js';

const BEARER_PREFIX = 'Bearer ';

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith(BEARER_PREFIX)) {
    return null;
  }
  return header.slice(BEARER_PREFIX.length).trim();
}

function loadActiveUser(repo, clock, userId) {
  const { indexes } = repo.snapshot();
  const user = indexes.usersById.get(userId);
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
    const payload = jwt.verify(token, deps.env.JWT_SECRET);
    if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string') {
      throw new AuthError('Invalid authentication token.');
    }
    return loadActiveUser(deps.repo, deps.clock, payload.sub);
  } catch (err) {
    if (err instanceof AuthError || err instanceof ForbiddenError) {
      throw err;
    }
    throw new AuthError('Authentication session expired or invalid.');
  }
}

/**
 * Create required and optional JWT authentication middleware bound to `env`, `repo`, and `clock`.
 *
 * @param {{ env: object, repo: object, clock: { nowMs: () => number } }} deps - Auth dependencies.
 * @returns {{ requireAuth: Function, optionalAuth: Function, signStudentToken: (user: object) => string }} Middleware helpers.
 */
export function createAuthMiddleware(deps) {
  return {
    signStudentToken: (user) =>
      jwt.sign({ sub: user.id, regId: user.regId, role: 'student' }, deps.env.JWT_SECRET, {
        expiresIn: '7d',
      }),
    requireAuth(req, _res, next) {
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
    },
    optionalAuth(req, _res, next) {
      const token = extractBearerToken(req);
      try {
        req.user = token ? decodeJwtUser(token, deps) : null;
      } catch {
        req.user = null;
      }
      next();
    },
  };
}
