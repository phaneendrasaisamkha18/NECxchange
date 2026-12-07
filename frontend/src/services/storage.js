/**
 * @file Browser storage adapter (sole direct accessor for `window.localStorage` across UI & services).
 * @description Persists campus database fallback state, JWT tokens, reset OTPs, and admin lock status.
 * @module @necxchange/frontend/services/storage
 */

import { createSeedData } from '../data/seed';

const DB_KEY = 'nec_gear_db_v2';
const SESSION_KEY = 'nec_gear_session_v2';
const RESET_OTP_KEY = 'nec_gear_reset_otp_v2';
const ADMIN_SESSION_KEY = 'nec_gear_admin_unlocked_v2';
const API_TOKEN_KEY = 'nec_gear_api_token_v2';
const ADMIN_TOKEN_KEY = 'nec_gear_admin_token_v2';

function arrOrEmpty(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeParsedDb(parsed) {
  const roster = Array.isArray(parsed.roster) ? parsed.roster : createSeedData().roster;
  return {
    users: arrOrEmpty(parsed.users),
    roster,
    listings: arrOrEmpty(parsed.listings),
    requests: arrOrEmpty(parsed.requests),
    reports: arrOrEmpty(parsed.reports),
    wrongOtpFlags: arrOrEmpty(parsed.wrongOtpFlags),
    notifications: arrOrEmpty(parsed.notifications),
    auditEvents: arrOrEmpty(parsed.auditEvents),
  };
}

/**
 * Read persisted local fallback database, seeding cleanly when empty or malformed.
 *
 * @returns {object} Normalized local database snapshot.
 */
export function readDb() {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) {
      const seed = createSeedData();
      window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
      return seed;
    }
    return normalizeParsedDb(JSON.parse(raw));
  } catch {
    const seed = createSeedData();
    window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
    return seed;
  }
}

/**
 * Persist updated local database snapshot synchronously.
 *
 * @param {object} db - Updated local database object.
 * @returns {object} Persisted snapshot.
 */
export function writeDb(db) {
  window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  return db;
}

/**
 * Reset local database back to initial deterministic seed, optionally clearing auth tokens/sessions.
 *
 * @param {boolean} [clearSessions=false] - Whether to sign out student and faculty admin sessions.
 * @returns {object} Fresh seed database snapshot.
 */
export function resetDbToSeed(clearSessions = false) {
  const seed = createSeedData();
  window.localStorage.setItem(DB_KEY, JSON.stringify(seed));
  window.localStorage.removeItem(RESET_OTP_KEY);
  if (clearSessions) {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    window.localStorage.removeItem(API_TOKEN_KEY);
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
  }
  return seed;
}

/** @returns {string|null} Current local signed-in user ID. */
export function readSessionUserId() {
  return window.localStorage.getItem(SESSION_KEY) || null;
}

/** @param {string|null} userId - Store or clear active session user ID. @returns {void} */
export function writeSessionUserId(userId) {
  if (!userId) {
    window.localStorage.removeItem(SESSION_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_KEY, userId);
}

/** @returns {Record<string, object>} Temporary password reset OTP map. */
export function readResetOtpMap() {
  try {
    const raw = window.localStorage.getItem(RESET_OTP_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** @param {Record<string, object>} map - Reset OTP map to store. @returns {void} */
export function writeResetOtpMap(map) {
  window.localStorage.setItem(RESET_OTP_KEY, JSON.stringify(map));
}

/** @returns {boolean} True when Faculty Admin PIN unlock flag is active locally. */
export function readAdminUnlocked() {
  return window.localStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}

/** @param {boolean} unlocked - Admin session unlock state. @returns {void} */
export function writeAdminUnlocked(unlocked) {
  if (unlocked) {
    window.localStorage.setItem(ADMIN_SESSION_KEY, 'true');
    return;
  }
  window.localStorage.removeItem(ADMIN_SESSION_KEY);
}

/** @returns {string|null} Stored API JWT bearer token when running in backend mode. */
export function readApiToken() {
  return window.localStorage.getItem(API_TOKEN_KEY) || null;
}

/** @param {string|null} token - Persist or remove API JWT bearer token. @returns {void} */
export function writeApiToken(token) {
  if (!token) {
    window.localStorage.removeItem(API_TOKEN_KEY);
    return;
  }
  window.localStorage.setItem(API_TOKEN_KEY, token);
}

/** @returns {string|null} Stored signed admin token for faculty Governance endpoints. */
export function readAdminToken() {
  return window.localStorage.getItem(ADMIN_TOKEN_KEY) || null;
}

/** @param {string|null} token - Persist or clear admin JWT token. @returns {void} */
export function writeAdminToken(token) {
  if (!token) {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    return;
  }
  window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
}
