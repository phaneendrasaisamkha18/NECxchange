/**
 * @file Framework-free normalization, date arithmetic, CSV neutralization, and currency helpers.
 * @description Shared pure formatters used across frontend UI, local storage fallback, and Express backend.
 * @module @necxchange/shared/format
 */

import {
  CATEGORY_ESTIMATED_SAVINGS,
  CATEGORY_LABEL_MAP,
  CSV_FORMULA_PREFIX_PATTERN,
  DEFAULT_ESTIMATED_SAVING,
  MASK_VISIBLE_TAIL_CHARS,
  MS_PER_DAY,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
} from './constants.js';
import { getSystemNowMs, IST_TIMEZONE } from './clock.js';

/**
 * Normalize a NEC Registration ID by trimming, collapsing spaces, and uppercasing.
 *
 * @param {string} value - Raw registration ID string.
 * @returns {string} Canonical uppercase Registration ID.
 */
export function normalizeRegId(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

/**
 * Normalize an academic Hall Ticket number or fallback verification ID.
 *
 * @param {string} value - Raw hall ticket or verification identifier.
 * @returns {string} Canonical uppercase Hall Ticket identifier.
 */
export function normalizeHallTicket(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

/**
 * Strip non-digit characters from a phone input string.
 *
 * @param {string} value - Raw phone string.
 * @returns {string} Digits-only string.
 */
export function normalizePhone(value) {
  return String(value || '')
    .trim()
    .replace(/\D/g, '');
}

/**
 * Neutralize CSV/Excel formula injection characters (`=`, `+`, `-`, `@`, tab, CR).
 *
 * @param {string|number} value - Cell value before CSV/display serialization.
 * @returns {string} Formula-safe string value.
 */
export function sanitizeCsvCell(value) {
  const text = String(value ?? '').trim();
  if (text && CSV_FORMULA_PREFIX_PATTERN.test(text)) {
    return `'${text}`;
  }
  return text;
}

/**
 * Format an amount in Indian Rupees (`Rs. 0` or `Rs. 1,250`).
 *
 * @param {number|string} value - Numeric rupee amount.
 * @returns {string} Formatted rupee display string.
 */
export function formatCurrency(value) {
  const num = Number(value || 0);
  if (Number.isNaN(num) || num <= 0) {
    return 'Rs. 0';
  }
  return `Rs. ${num.toLocaleString('en-IN')}`;
}

/**
 * Add an integer number of days to an ISO timestamp string.
 *
 * @param {string} isoString - Base ISO-8601 timestamp.
 * @param {number} days - Number of days to add.
 * @returns {string} Resulting ISO-8601 timestamp.
 */
export function addDaysIso(isoString, days) {
  const baseMs = new Date(isoString).getTime();
  return new Date(baseMs + days * MS_PER_DAY).toISOString();
}

/**
 * Add an integer number of calendar months (preserving UTC time) to an ISO timestamp string.
 *
 * @param {string} isoString - Base ISO-8601 timestamp.
 * @param {number} months - Number of months to add.
 * @returns {string} Resulting ISO-8601 timestamp.
 */
export function addMonthsIso(isoString, months) {
  const date = new Date(isoString);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString();
}

/**
 * Mask a sensitive Registration ID or Hall Ticket to only its trailing 4 characters (`****0501`).
 *
 * @param {string|null|undefined} value - Raw identity string.
 * @returns {string} Masked display string or empty fallback.
 */
export function maskIdentityCode(value) {
  const clean = String(value || '').trim();
  if (!clean) {
    return '';
  }
  if (clean.length <= MASK_VISIBLE_TAIL_CHARS) {
    return '****';
  }
  return `****${clean.slice(-MASK_VISIBLE_TAIL_CHARS)}`;
}

/**
 * Format a remaining millisecond window into `MMm SSs`.
 *
 * @param {string} expiresIso - Expiration ISO timestamp.
 * @param {number} [nowMs=getSystemNowMs()] - Current epoch milliseconds.
 * @returns {string} Remaining countdown string.
 */
export function formatCountdown(expiresIso, nowMs = getSystemNowMs()) {
  if (!expiresIso) {
    return '00m 00s';
  }
  const diffMs = Math.max(0, new Date(expiresIso).getTime() - nowMs);
  const totalSeconds = Math.floor(diffMs / MS_PER_SECOND);
  const mins = String(Math.floor(totalSeconds / SECONDS_PER_MINUTE)).padStart(2, '0');
  const secs = String(totalSeconds % SECONDS_PER_MINUTE).padStart(2, '0');
  return `${mins}m ${secs}s`;
}

/**
 * Calculate minutes elapsed since a timestamp, defaulting to zero if invalid.
 *
 * @param {string} isoString - ISO timestamp.
 * @param {number} [nowMs=getSystemNowMs()] - Current epoch milliseconds.
 * @returns {number} Elapsed whole minutes.
 */
export function elapsedMinutesSince(isoString, nowMs = getSystemNowMs()) {
  if (!isoString) {
    return 0;
  }
  const diff = nowMs - new Date(isoString).getTime();
  if (Number.isNaN(diff) || diff <= 0) {
    return 0;
  }
  return Math.floor(diff / MS_PER_MINUTE);
}

/**
 * Format an ISO-8601 or epoch timestamp in Asia/Kolkata (`IST`) for consistent student/faculty display.
 *
 * @param {string|number} isoOrMs - UTC ISO timestamp or epoch milliseconds.
 * @returns {string} Formatted `Asia/Kolkata` timestamp string.
 */
export function formatTimestampIst(isoOrMs) {
  if (!isoOrMs) {
    return '';
  }
  const ms = typeof isoOrMs === 'number' ? isoOrMs : new Date(isoOrMs).getTime();
  if (Number.isNaN(ms)) {
    return '';
  }
  return new Date(ms).toLocaleString('en-IN', { timeZone: IST_TIMEZONE, hour12: true });
}

/**
 * Resolve human-readable label for a canonical category tag.
 *
 * @param {string} categoryId - Canonical category key.
 * @returns {string} Display label.
 */
export function getCategoryLabel(categoryId) {
  return CATEGORY_LABEL_MAP.get(categoryId) || 'Other Academic Gear';
}

/**
 * Resolve estimated baseline retail savings in INR for a category tag.
 *
 * @param {string} categoryId - Canonical category key.
 * @returns {number} Estimated retail value in INR.
 */
export function getEstimatedSavings(categoryId) {
  return CATEGORY_ESTIMATED_SAVINGS.get(categoryId) || DEFAULT_ESTIMATED_SAVING;
}
