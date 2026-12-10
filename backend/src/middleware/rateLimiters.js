/**
 * @file Express route-level rate limiters protecting auth, OTP checks, and mutating writes.
 * @description Prevents brute-force passkey/OTP guessing and automated spam submissions.
 * @module @necxchange/backend/middleware/rateLimiters
 */

import rateLimit from 'express-rate-limit';
import { HEALTH_RATE_LIMIT_MAX } from '../config/constants.js';

const DEFAULT_AUTH_MAX = 40;
const DEFAULT_OTP_MAX = 25;
const ROSTER_LOOKUP_MAX = 20;
const TEST_PASS_MULTIPLIER = 100;
const HTTP_TOO_MANY = 429;
const MS_IN_SEC = 1000;

function makeLimiter({ windowMs, max, message, skipInTests }) {
  return rateLimit({
    windowMs,
    max: skipInTests ? max * TEST_PASS_MULTIPLIER : max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res, _next, options) => {
      const retrySec = Math.max(1, Math.ceil((options.windowMs || windowMs) / MS_IN_SEC));
      res.set('Retry-After', String(retrySec));
      res.status(HTTP_TOO_MANY).json(options.message);
    },
    message: {
      ok: false,
      data: null,
      error: message,
      code: 'ERR_RATE_LIMIT',
    },
  });
}

/**
 * Build auth, OTP, and general write rate limiters parameterized by environment config.
 *
 * @param {{ env: object, forceEnable?: boolean }} options - Environment and test override flag.
 * @returns {{ authLimiter: Function, otpLimiter: Function, writeLimiter: Function }} Rate-limit middlewares.
 */
export function createRateLimiters({ env, forceEnable = false }) {
  const skipInTests = env.NODE_ENV === 'test' && !forceEnable;
  const build = (max, message) =>
    makeLimiter({ windowMs: env.RATE_LIMIT_WINDOW_MS, max, message, skipInTests });

  return {
    authLimiter: build(
      DEFAULT_AUTH_MAX,
      'Too many authentication attempts. Wait a few minutes and try again.'
    ),
    otpLimiter: build(
      DEFAULT_OTP_MAX,
      'Too many OTP verification requests. Please wait before retrying.'
    ),
    writeLimiter: build(
      env.RATE_LIMIT_MAX_REQUESTS,
      'Rate limit exceeded. Slow down and retry shortly.'
    ),
    healthLimiter: build(HEALTH_RATE_LIMIT_MAX, 'Health check rate limit exceeded.'),
    rosterLookupLimiter: build(
      ROSTER_LOOKUP_MAX,
      'Too many roster lookup requests. Wait a few minutes before retrying.'
    ),
  };
}
