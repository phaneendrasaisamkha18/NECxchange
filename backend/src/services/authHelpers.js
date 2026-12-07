/**
 * @file Auth helper bridge re-exporting shared roster parser and reset-window timestamp helper.
 * @description Keeps authService under the 250-line / 30-line-per-function quality caps.
 * @module @necxchange/backend/services/authHelpers
 */

import { MS_PER_MINUTE, parseRosterCsvText, RESET_OTP_EXPIRY_MINUTES } from '@necxchange/shared';

/**
 * Compute an expiration ISO string `minutes` ahead of `nowMs`.
 *
 * @param {number} nowMs - Current epoch milliseconds.
 * @param {number} minutes - Minutes until expiration.
 * @returns {string} Future ISO-8601 timestamp.
 */
export function addMinutesToIsoFallback(nowMs, minutes) {
  return new Date(nowMs + minutes * MS_PER_MINUTE).toISOString();
}

export { parseRosterCsvText, RESET_OTP_EXPIRY_MINUTES };
