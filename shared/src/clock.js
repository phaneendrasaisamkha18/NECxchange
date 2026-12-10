/**
 * @file Deterministic-safe default system clock adapter and runtime operational limits.
 * @description Keeps `shared/src/rules/` free of direct `Date.now()` and keeps `constants.js` under strict line caps.
 * @module @necxchange/shared/clock
 */

import { MS_PER_MINUTE } from './constants.js';

export const IST_TIMEZONE = 'Asia/Kolkata';
export const IDEMPOTENCY_TTL_MS = 10 * MS_PER_MINUTE;
export const MAX_CACHE_BYTES = 16 * 1024 * 1024;
export const DEFAULT_LIST_PAGE_SIZE = 20;
export const MAX_LIST_PAGE_SIZE = 50;
export const MAX_SWEEP_BATCH = 200;

/**
 * Read current UTC epoch milliseconds from the runtime clock.
 *
 * @returns {number} Epoch milliseconds.
 */
export function getSystemNowMs() {
  return Date.now();
}

/**
 * Read current UTC ISO-8601 timestamp string from the runtime clock.
 *
 * @returns {string} UTC ISO timestamp.
 */
export function getSystemNowIso() {
  return new Date(getSystemNowMs()).toISOString();
}
