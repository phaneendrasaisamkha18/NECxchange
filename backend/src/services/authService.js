/**
 * @file Authentication, roster verification, progressive brute-force lockout, and demo-switch services.
 * @description Uses O(1) repository indexes, constant-time PIN/OTP checks, persistent TTL lockouts, and zero user enumeration.
 * @module @necxchange/backend/services/authService
 */

import { DEMO_USER_IDS } from '@necxchange/shared';
import bcrypt from 'bcryptjs';
import { PROD_BCRYPT_ROUNDS, TEST_BCRYPT_ROUNDS } from '../config/constants.js';
import {
  AuthError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { sanitizePlainText } from '../utils/sanitize.js';
import { generateEntityId, generateSecureOtp, safeCompareSecrets } from '../utils/timingSafe.js';
import {
  addMinutesToIsoFallback,
  parseRosterCsvText,
  RESET_OTP_EXPIRY_MINUTES,
} from './authHelpers.js';
import { assertNotLockedOut, clearAuthFailures, recordAuthFailure } from './authLockoutService.js';
import { sanitizeUser } from './serializers.js';

const dummyHashes = new Map();

async function getDummyBcryptHash(rounds) {
  if (!dummyHashes.has(rounds)) {
    dummyHashes.set(rounds, await bcrypt.hash('dummy-nonexistent-passkey', rounds));
  }
  return dummyHashes.get(rounds);
}

function lookupRosterEntry(repo, regId) {
  const cleanId = String(regId || '')
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
  return { entry: repo.snapshot().indexes.rosterByRegId.get(cleanId) || null };
}

function mergeRosterEntries(state, indexes, entries) {
  let addedCount = 0;
  let updatedCount = 0;
  for (const entry of entries) {
    if (indexes.rosterByRegId.has(entry.regId)) {
      Object.assign(indexes.rosterByRegId.get(entry.regId), entry);
      updatedCount += 1;
    } else {
      state.roster.push(entry);
      addedCount += 1;
    }
  }
  return { addedCount, updatedCount };
}

async function uploadRoster(deps, csvText) {
  const parsed = parseRosterCsvText(csvText);
  if (!parsed.ok) {
    throw new ValidationError(parsed.error, parsed.errors);
  }
  const nowIso = deps.clock.nowIso();
  return deps.repo.mutate(({ state, indexes }) => {
    const counts = mergeRosterEntries(state, indexes, parsed.entries);
    state.auditEvents.unshift({
      id: generateEntityId('aud'),
      eventType: 'ROSTER_UPLOADED',
      listingId: null,
      listingTitle: 'College Student Roster',
      actorRegId: 'FACULTY_ADMIN',
      targetRegId: `${counts.addedCount} added / ${counts.updatedCount} updated`,
      note: `Roster updated cleanly (${counts.addedCount} new, ${counts.updatedCount} refreshed).`,
      createdAt: nowIso,
    });
    return { roster: [...state.roster], ...counts, skippedErrors: parsed.errors };
  });
}

function buildNewUserRecord(rosterEntry, payload, passkeyHash, nowIso) {
  const isFirstYear = rosterEntry.year === '1st';
  const ht = isFirstYear ? '' : payload.hallTicketNo || '';
  return {
    id: generateEntityId('usr'),
    regId: rosterEntry.regId,
    phone: payload.phone,
    passkeyHash,
    fullName: sanitizePlainText(payload.fullName),
    gender: rosterEntry.gender,
    year: rosterEntry.year,
    branch: rosterEntry.branch,
    block: payload.block,
    classNo: sanitizePlainText(payload.classNo),
    section: sanitizePlainText(payload.section).toUpperCase(),
    hallTicketNo: ht,
    hallTicketLocked: !isFirstYear && Boolean(ht),
    suspendedUntil: null,
    requestBlockedUntil: null,
    createdAt: nowIso,
  };
}

async function performSignUp(deps, payload, rounds) {
  const passkeyHash = await bcrypt.hash(payload.passkey, rounds);
  const nowIso = deps.clock.nowIso();
  const user = await deps.repo.mutate(({ state, indexes }) => {
    const rosterEntry = indexes.rosterByRegId.get(payload.regId);
    if (!rosterEntry) {
      throw new ForbiddenError(
        `Registration ID ${payload.regId} is not on the NEC Student Roster. Ask Faculty Admin to upload your CSV record.`
      );
    }
    if (indexes.usersByRegId.has(payload.regId)) {
      throw new ConflictError('An account with this Registration ID already exists.');
    }
    if (indexes.usersByPhone.has(payload.phone)) {
      throw new ConflictError('This phone number is already linked to an account.');
    }
    const created = buildNewUserRecord(rosterEntry, payload, passkeyHash, nowIso);
    state.users.push(created);
    return created;
  });
  return { user: sanitizeUser(user), token: deps.authMiddleware.signStudentToken(user) };
}

async function performLogin(deps, { regId, passkey }, rounds, clientIp = 'unknown') {
  const lockKey = `login:${regId}:${clientIp}`;
  assertNotLockedOut(deps, lockKey);
  const user = deps.repo.snapshot().indexes.usersByRegId.get(regId);
  const digest = user ? user.passkeyHash : await getDummyBcryptHash(rounds);
  const passwordValid = await bcrypt.compare(passkey, digest);
  if (!user || !passwordValid) {
    await recordAuthFailure(deps, { key: lockKey });
    throw new AuthError('Invalid Registration ID or passkey.');
  }
  if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() > deps.clock.nowMs()) {
    throw new ForbiddenError(
      `Account suspended until ${user.suspendedUntil}. Contact NEC Anti-Ragging Faculty Desk.`
    );
  }
  await clearAuthFailures(deps, lockKey);
  return { user: sanitizeUser(user), token: deps.authMiddleware.signStudentToken(user) };
}

function performGetDemoUsers(deps) {
  if (!deps.env.DEMO_ENDPOINTS_ENABLED) {
    throw new NotFoundError('Demo endpoint is disabled.');
  }
  const seededOnly = deps.repo.snapshot().state.users.filter((item) => DEMO_USER_IDS.has(item.id));
  return { users: seededOnly.map(sanitizeUser) };
}

function performSwitchDemo(deps, userId) {
  if (!deps.env.DEMO_ENDPOINTS_ENABLED) {
    throw new NotFoundError('Demo quick-switch is disabled.');
  }
  if (!DEMO_USER_IDS.has(userId)) {
    throw new ForbiddenError('Demo quick-switch is restricted to seeded demo accounts.');
  }
  const user = deps.repo.snapshot().indexes.usersById.get(userId);
  if (!user) {
    throw new NotFoundError('Demo account not found.');
  }
  if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() > deps.clock.nowMs()) {
    throw new ForbiddenError(
      `Account suspended until ${user.suspendedUntil}. Contact NEC Anti-Ragging Faculty Desk.`
    );
  }
  return { user: sanitizeUser(user), token: deps.authMiddleware.signStudentToken(user) };
}

function assertValidResetRecord(state, regId, otp, nowMs) {
  const record = state.resetOtps ? Reflect.get(state.resetOtps, regId) : null;
  if (!record || !safeCompareSecrets(otp, record.otp)) {
    throw new ValidationError('Invalid reset OTP.');
  }
  if (new Date(record.expiresAt).getTime() <= nowMs) {
    throw new ValidationError('Reset OTP expired. Request a new code.');
  }
}

async function performResetRequest(deps, { regId, phone }) {
  const otp = generateSecureOtp();
  const expiresAt = addMinutesToIsoFallback(deps.clock.nowMs(), RESET_OTP_EXPIRY_MINUTES);
  await deps.repo.mutate(({ state, indexes }) => {
    const user = indexes.usersByRegId.get(regId);
    if (!user || user.phone !== phone) {
      throw new NotFoundError('No student record matched that Registration ID and Phone.');
    }
    state.resetOtps = state.resetOtps || {};
    Reflect.set(state.resetOtps, regId, { otp, expiresAt });
  });
  return { sent: true, expiresAt, demoOtp: deps.env.NODE_ENV === 'production' ? null : otp };
}

async function performResetVerify(deps, { regId, otp }, clientIp = 'unknown') {
  const lockKey = `reset:${regId}:${clientIp}`;
  assertNotLockedOut(deps, lockKey);
  try {
    assertValidResetRecord(deps.repo.snapshot().state, regId, otp, deps.clock.nowMs());
  } catch (err) {
    await recordAuthFailure(deps, { key: lockKey });
    throw err;
  }
  await clearAuthFailures(deps, lockKey);
  return { verified: true };
}

async function performResetComplete(deps, payload, rounds, clientIp = 'unknown') {
  const lockKey = `reset:${payload.regId}:${clientIp}`;
  assertNotLockedOut(deps, lockKey);
  const newHash = await bcrypt.hash(payload.newPasskey, rounds);
  try {
    const result = await deps.repo.mutate(({ state, indexes }) => {
      assertValidResetRecord(state, payload.regId, payload.otp, deps.clock.nowMs());
      const user = indexes.usersByRegId.get(payload.regId);
      if (!user) {
        throw new NotFoundError('Student account not found.');
      }
      user.passkeyHash = newHash;
      Reflect.deleteProperty(state.resetOtps, payload.regId);
      return { reset: true };
    });
    await clearAuthFailures(deps, lockKey);
    return result;
  } catch (err) {
    await recordAuthFailure(deps, { key: lockKey });
    throw err;
  }
}

async function performUnlockAdminPin(deps, pin, clientIp = 'unknown') {
  const lockKey = `admin:${clientIp}`;
  assertNotLockedOut(deps, lockKey);
  if (!safeCompareSecrets(pin.trim(), deps.env.ADMIN_PIN)) {
    await recordAuthFailure(deps, { key: lockKey });
    throw new ForbiddenError('Incorrect Faculty Governance PIN.');
  }
  await clearAuthFailures(deps, lockKey);
  return { verified: true, adminToken: deps.adminGuard.signAdminToken() };
}

/**
 * Create an auth and roster service instance bound to repository, auth middleware, clock, and env.
 *
 * @param {{ repo: object, authMiddleware: object, adminGuard: object, clock: object, env: object }} deps - Injected dependencies.
 * @returns {object} Auth service operations.
 */
export function createAuthService(deps) {
  const rounds = deps.env.NODE_ENV === 'test' ? TEST_BCRYPT_ROUNDS : PROD_BCRYPT_ROUNDS;

  return {
    lookupRoster: (regId) => lookupRosterEntry(deps.repo, regId),
    getRoster: () => ({ roster: [...deps.repo.snapshot().state.roster] }),
    uploadRosterCsv: (csvText) => uploadRoster(deps, csvText),
    signUp: (payload) => performSignUp(deps, payload, rounds),
    login: (payload, clientIp) => performLogin(deps, payload, rounds, clientIp),
    logoutSession: (req) => deps.authMiddleware.revokeRequestToken(req),
    getDemoUsers: () => performGetDemoUsers(deps),
    switchDemoUser: (userId) => performSwitchDemo(deps, userId),
    requestPasswordReset: (payload) => performResetRequest(deps, payload),
    verifyPasswordResetOtp: (payload, clientIp) => performResetVerify(deps, payload, clientIp),
    completePasswordReset: (payload, clientIp) =>
      performResetComplete(deps, payload, rounds, clientIp),
    unlockAdminPin: (pin, clientIp) => performUnlockAdminPin(deps, pin, clientIp),
    lockAdminSession: (req) => deps.adminGuard.revokeAdminRequest(req),
  };
}
