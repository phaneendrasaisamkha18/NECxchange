/**
 * @file Express route-level rate limiters protecting auth, OTP checks, and mutating writes.
 * @description Prevents brute-force passkey/OTP guessing and automated spam submissions.
 * @module @necxchange/backend/middleware/rateLimiters
 */

import rateLimit from 'express-rate-limit';
import { HEALTH_RATE_LIMIT_MAX } from '../config/constants.js';

const DEFAULT_AUTH_MAX = 40;
const DEFAULT_OTP_MAX = 25;
const TEST_PASS_MULTIPLIER = 100;

function makeLimiter({ windowMs, max, message, skipInTests }) {
  return rateLimit({
    windowMs,
    max: skipInTests ? max * TEST_PASS_MULTIPLIER : max,
    standardHeaders: true,
    legacyHeaders: false,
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

  return {
    authLimiter: makeLimiter({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: DEFAULT_AUTH_MAX,
      message: 'Too many authentication attempts. Wait a few minutes and try again.',
      skipInTests,
    }),
    otpLimiter: makeLimiter({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: DEFAULT_OTP_MAX,
      message: 'Too many OTP verification requests. Please wait before retrying.',
      skipInTests,
    }),
    writeLimiter: makeLimiter({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX_REQUESTS,
      message: 'Rate limit exceeded. Slow down and retry shortly.',
      skipInTests,
    }),
    healthLimiter: makeLimiter({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: HEALTH_RATE_LIMIT_MAX,
      message: 'Health check rate limit exceeded.',
      skipInTests,
    }),
  };
}
