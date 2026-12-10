/**
 * @file Local offline-mode authentication, roster CSV ingestion, and demo-switcher handlers.
 * @description Executes strict college roster verification and 2-month suspension checks via storage.js.
 * @module @necxchange/frontend/services/local/authLocal
 */

import { parseRosterCsvText } from '@necxchange/shared';
import { nowIso, nowMs } from '../../lib/clock';
import { formatDate, normalizeHallTicket, normalizePhone, normalizeRegId } from '../../lib/format';
import { validatePasskey, validateRegId, validateSignUpForm } from '../../lib/validation';
import { generateId, sha256 } from '../cryptoService';
import {
  readAdminUnlocked,
  readDb,
  readSessionUserId,
  writeAdminUnlocked,
  writeDb,
  writeSessionUserId,
} from '../storage';
import { recordAuditEvent, reconcileExpiredLocks } from './queueHelpers';
import { requestOtpForReset, resetPasskey, verifyResetOtp } from './resetLocal';

export { requestOtpForReset, resetPasskey, verifyResetOtp };

/**
 * Strip `passkeyHash` from a stored student user object.
 *
 * @param {object|null} user - User entity.
 * @returns {object|null} Safe user record.
 */
export function sanitizeUser(user) {
  if (!user) {
    return null;
  }
  const { passkeyHash: _removed, ...rest } = user;
  return rest;
}

/**
 * Reconcile expired 2-month suspension timestamps on a student record.
 *
 * @param {object} db - Local database snapshot.
 * @param {object|null} user - Student account record.
 * @returns {boolean} True while actively suspended.
 */
export function reconcileSuspension(db, user) {
  if (!user || !user.suspendedUntil) {
    return false;
  }
  if (new Date(user.suspendedUntil).getTime() <= nowMs()) {
    Object.assign(user, { suspendedUntil: null });
    writeDb(db);
    return false;
  }
  return true;
}

/**
 * Look up a student's official gender, year, and branch from the local NEC roster.
 *
 * @param {string} regId - Candidate Registration ID.
 * @returns {Promise<{ ok: boolean, data: { entry: object|null }, error: null }>} Roster match.
 */
export async function lookupRosterByRegId(regId) {
  const cleanId = normalizeRegId(regId);
  const entry = readDb().roster.find((row) => row.regId === cleanId) || null;
  return { ok: true, data: { entry }, error: null };
}

/**
 * Retrieve the full college roster list (faculty admin unlocked required).
 *
 * @param {object} [opts={}] - Admin permission options (`adminVerified`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Roster response.
 */
export async function getRoster(opts = {}) {
  if (!opts.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  return { ok: true, data: { roster: [...readDb().roster] }, error: null };
}

function mergeRosterRows(db, entries) {
  let addedCount = 0;
  let updatedCount = 0;
  for (const entry of entries) {
    const existing = db.roster.find((row) => row.regId === entry.regId);
    if (existing) {
      Object.assign(existing, entry);
      updatedCount += 1;
    } else {
      db.roster.push(entry);
      addedCount += 1;
    }
  }
  return { addedCount, updatedCount };
}

/**
 * Parse and import faculty CSV roster updates into local storage.
 *
 * @param {object} [params={}] - CSV payload and admin permission (`csvText`, `adminVerified`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Import summary.
 */
export async function uploadRosterCsv(params = {}) {
  if (!params.adminVerified && !readAdminUnlocked()) {
    return { ok: false, data: null, error: 'Admin authorization required.' };
  }
  const parsed = parseRosterCsvText(params.csvText);
  if (!parsed.ok) {
    return { ok: false, data: null, error: parsed.error };
  }
  const db = readDb();
  const counts = mergeRosterRows(db, parsed.entries);
  recordAuditEvent(db, {
    eventType: 'ROSTER_UPLOADED',
    listingTitle: 'College Student Roster',
    actorRegId: 'FACULTY_ADMIN',
    targetRegId: `${counts.addedCount} added / ${counts.updatedCount} updated`,
    note: `Roster CSV uploaded cleanly (${counts.addedCount} new, ${counts.updatedCount} updated).`,
  });
  writeDb(db);
  return { ok: true, data: { roster: [...db.roster], ...counts }, error: null };
}

function buildLocalStudentRecord(rosterEntry, payload, passkeyHash) {
  const isFirstYear = rosterEntry.year === '1st';
  const ht = isFirstYear ? '' : normalizeHallTicket(payload.hallTicketNo);
  return {
    id: generateId('usr'),
    regId: rosterEntry.regId,
    phone: normalizePhone(payload.phone),
    passkeyHash,
    fullName: String(payload.fullName || '').trim(),
    gender: rosterEntry.gender,
    year: rosterEntry.year,
    branch: rosterEntry.branch,
    block: String(payload.block || '').trim(),
    classNo: String(payload.classNo || '').trim(),
    section: String(payload.section || '')
      .trim()
      .toUpperCase(),
    hallTicketNo: ht,
    hallTicketLocked: !isFirstYear && Boolean(ht),
    suspendedUntil: null,
    requestBlockedUntil: null,
    createdAt: nowIso(),
  };
}

function validateSignUpCandidate(db, payload) {
  const regId = normalizeRegId(payload.regId);
  const rosterEntry = db.roster.find((row) => row.regId === regId);
  if (!rosterEntry) {
    return {
      error: `Registration ID ${regId || '(blank)'} is not on the NEC Student Roster. Ask Faculty Admin to upload your CSV record.`,
    };
  }
  const enriched = {
    ...payload,
    regId: rosterEntry.regId,
    gender: rosterEntry.gender,
    year: rosterEntry.year,
    branch: rosterEntry.branch,
  };
  const fieldErrors = validateSignUpForm(enriched);
  if (Object.keys(fieldErrors).length > 0) {
    return { error: Object.values(fieldErrors)[0], errors: fieldErrors };
  }
  const phone = normalizePhone(payload.phone);
  if (db.users.some((usr) => usr.regId === regId)) {
    return { error: 'An account with this Registration ID already exists.' };
  }
  if (db.users.some((usr) => usr.phone === phone)) {
    return { error: 'This phone number is already linked to an account.' };
  }
  return { error: null, rosterEntry };
}

/**
 * Register a new rostered student account and start their portal session.
 *
 * @param {object} payload - Controlled sign-up fields.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Signed-up user payload.
 */
export async function signUp(payload) {
  const db = readDb();
  const check = validateSignUpCandidate(db, payload);
  if (check.error) {
    return { ok: false, data: check.errors ? { errors: check.errors } : null, error: check.error };
  }
  const newUser = buildLocalStudentRecord(
    check.rosterEntry,
    payload,
    await sha256(payload.passkey)
  );
  db.users.push(newUser);
  writeDb(db);
  writeSessionUserId(newUser.id);
  return { ok: true, data: { user: sanitizeUser(newUser) }, error: null };
}

/**
 * Authenticate a student via Registration ID and SHA-256 passkey.
 *
 * @param {object} creds - Login credentials (`regId`, `passkey`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Authenticated session result.
 */
export async function login(creds) {
  const cleanId = normalizeRegId(creds.regId);
  const inputErr = validateRegId(cleanId) || validatePasskey(creds.passkey);
  if (inputErr) {
    return { ok: false, data: null, error: inputErr };
  }
  const db = readDb();
  const user = db.users.find((usr) => usr.regId === cleanId);
  if (!user) {
    return { ok: false, data: null, error: 'Invalid Registration ID or passkey.' };
  }
  if (reconcileSuspension(db, user)) {
    return {
      ok: false,
      data: { suspendedUntil: user.suspendedUntil },
      error: `Account suspended until ${formatDate(user.suspendedUntil)}. Contact NEC Anti-Ragging Faculty Desk.`,
    };
  }
  if ((await sha256(creds.passkey)) !== user.passkeyHash) {
    return { ok: false, data: null, error: 'Invalid Registration ID or passkey.' };
  }
  writeSessionUserId(user.id);
  return { ok: true, data: { user: sanitizeUser(user) }, error: null };
}

/**
 * Clear local student session.
 *
 * @returns {Promise<{ ok: true, data: { user: null }, error: null }>} Logout acknowledgement.
 */
export async function logout() {
  writeSessionUserId(null);
  return { ok: true, data: { user: null }, error: null };
}

/**
 * Restore the currently signed-in student profile from local session storage.
 *
 * @returns {Promise<{ ok: boolean, data: object, error: string|null }>} Current session status.
 */
export async function getSessionUser() {
  const userId = readSessionUserId();
  if (!userId) {
    return { ok: true, data: { user: null }, error: null };
  }
  const db = readDb();
  if (reconcileExpiredLocks(db)) {
    writeDb(db);
  }
  const user = db.users.find((usr) => usr.id === userId);
  if (!user) {
    writeSessionUserId(null);
    return { ok: true, data: { user: null }, error: null };
  }
  if (reconcileSuspension(db, user)) {
    writeSessionUserId(null);
    return {
      ok: false,
      data: { user: null },
      error: `Your account is suspended until ${formatDate(user.suspendedUntil)}.`,
    };
  }
  return { ok: true, data: { user: sanitizeUser(user) }, error: null };
}

/**
 * Return demo student accounts with any expired suspensions cleared.
 *
 * @returns {Promise<{ ok: true, data: { users: Array<object> }, error: null }>} Demo student list.
 */
export async function getDemoUsers() {
  const db = readDb();
  return {
    ok: true,
    data: { users: db.users.map((usr) => (reconcileSuspension(db, usr), sanitizeUser(usr))) },
    error: null,
  };
}

/**
 * Switch active demo student session directly.
 *
 * @param {string} userId - Target demo user ID.
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Switched session.
 */
export async function quickSwitchUser(userId) {
  const db = readDb();
  const user = db.users.find((usr) => usr.id === userId);
  if (!user) {
    return { ok: false, data: null, error: 'Demo user not found.' };
  }
  if (reconcileSuspension(db, user)) {
    return {
      ok: false,
      data: null,
      error: `Account suspended until ${formatDate(user.suspendedUntil)}.`,
    };
  }
  writeSessionUserId(user.id);
  return { ok: true, data: { user: sanitizeUser(user) }, error: null };
}

const LOCAL_FALLBACK_PIN = import.meta.env?.VITE_ADMIN_PIN || 'test-faculty-9481';

/**
 * Unlock local Faculty Portal using configured test/local PIN.
 *
 * @param {object} params - PIN payload (`pin`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Unlock status.
 */
export async function verifyAdminPin(params) {
  if (String(params.pin || '').trim() !== LOCAL_FALLBACK_PIN) {
    return { ok: false, data: null, error: 'Invalid Faculty Admin PIN.' };
  }
  writeAdminUnlocked(true);
  return { ok: true, data: { unlocked: true }, error: null };
}

/**
 * Read current local Faculty Governance unlock flag.
 *
 * @returns {Promise<{ ok: true, data: { unlocked: boolean }, error: null }>} Admin lock status.
 */
export async function getAdminSession() {
  return { ok: true, data: { unlocked: readAdminUnlocked() }, error: null };
}

/**
 * Lock local Faculty Governance session.
 *
 * @returns {Promise<{ ok: true, data: { unlocked: false }, error: null }>} Admin lock acknowledgement.
 */
export async function lockAdminSession() {
  writeAdminUnlocked(false);
  return { ok: true, data: { unlocked: false }, error: null };
}
