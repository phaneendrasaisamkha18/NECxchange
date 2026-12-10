/**
 * @file Browser display formatters bridging `@necxchange/shared` with `en-IN` locale dates.
 * @description Formats Registration IDs, dates, currencies, countdowns, and category labels.
 * @module @necxchange/frontend/lib/format
 */

import {
  addDaysIso,
  addMonthsIso,
  formatCountdown,
  formatCurrency,
  getCategoryLabel,
  inferCategoryTag,
  maskIdentityCode,
  normalizeHallTicket,
  normalizePhone,
  normalizeRegId,
} from '@necxchange/shared';

export {
  addDaysIso,
  addMonthsIso,
  formatCountdown,
  formatCurrency,
  getCategoryLabel,
  inferCategoryTag,
  maskIdentityCode,
  normalizeHallTicket,
  normalizePhone,
  normalizeRegId,
};

/**
 * Format an ISO-8601 timestamp into short Indian English calendar date (`07 Dec 2026`).
 *
 * @param {string|null|undefined} isoString - ISO-8601 date string.
 * @returns {string} Formatted date string or dash fallback.
 */
export function formatDate(isoString) {
  if (!isoString) {
    return '-';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format an ISO-8601 timestamp into short date plus 12-hour clock (`07 Dec, 06:15 pm`).
 *
 * @param {string|null|undefined} isoString - ISO-8601 date string.
 * @returns {string} Formatted date-time string or dash fallback.
 */
export function formatDateTime(isoString) {
  if (!isoString) {
    return '-';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
