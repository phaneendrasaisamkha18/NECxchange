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

function capitalizeSegment(segment) {
  if (!segment) {
    return '';
  }
  return segment.charAt(0).toUpperCase() + segment.slice(1).toLowerCase();
}

function formatNameToken(token) {
  return token
    .split('.')
    .map((dotPart) =>
      dotPart
        .split('-')
        .map((dashPart) => dashPart.split("'").map(capitalizeSegment).join("'"))
        .join('-')
    )
    .join('.');
}

/**
 * Format a student or contact name into Title Case for display without mutating stored data.
 * Handles extra whitespace, hyphens, apostrophes (`O'Brien`), dotted initials (`K. Ravi`), and all-caps input.
 *
 * @param {string|null|undefined} rawName - Raw name string.
 * @returns {string} Clean Title-Case display name.
 */
export function formatPersonName(rawName) {
  const clean = String(rawName || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!clean) {
    return '';
  }
  return clean.split(' ').map(formatNameToken).join(' ');
}

export const AUDIT_EVENT_LABELS = Object.freeze({
  LOCK_TIMEOUT_48H: '48h Lock Expired',
  ROSTER_UPLOADED: 'Roster Uploaded',
  INSPECTION_CONFIRMED: 'Buyer Inspection',
  OTP_SENT: 'OTP Sent',
  OTP_WRONG_ATTEMPT: 'Wrong OTP Attempt',
  LISTING_CREATED: 'Listing Created',
  QUEUE_JOINED: 'Request Joined',
  QUEUE_LOCKED: 'Buyer #1 Locked',
  HANDOVER_COMPLETED: 'Handover Completed',
  OTP_3_STRIKE_BLOCK: '7-Day Wrong OTP Block',
  REQUEST_CANCELLED: 'Request Cancelled',
  NO_SHOW_RELEASED: 'No-Show Released',
  USER_SUSPENDED_2M: '2-Month Suspension',
  REPORT_RESOLVED: 'Report Resolved',
  REPORT_FILED: 'Report Filed',
  NEED_HELP_ESCALATED: 'Need Help Escalated',
});

const AUDIT_EVENT_MAP = new Map(Object.entries(AUDIT_EVENT_LABELS));

/**
 * Convert an internal uppercase audit event code into a human-friendly Sentence/Title label.
 *
 * @param {string|null|undefined} code - Raw audit event code.
 * @returns {string} Friendly display label (never raw UPPER_SNAKE_CASE).
 */
export function mapAuditEventLabel(code) {
  const key = String(code || '')
    .trim()
    .toUpperCase();
  if (!key) {
    return 'System Event';
  }
  if (AUDIT_EVENT_MAP.has(key)) {
    return AUDIT_EVENT_MAP.get(key);
  }
  const lower = key.replace(/_/g, ' ').toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
