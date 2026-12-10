/**
 * @file Persistent progressive brute-force lockout counters for auth, admin PIN, and OTP checks.
 * @description Enforces escalating TTL cooldowns (up to 15 min) keyed by scope, identity, and trusted proxy IP.
 * @module @necxchange/backend/services/authLockoutService
 */

import {
  LOCKOUT_BASE_COOLDOWN_MS,
  LOCKOUT_MAX_COOLDOWN_MS,
  LOCKOUT_RECORD_TTL_MS,
  LOCKOUT_THRESHOLD,
} from '../config/constants.js';
import { patchAuthLockoutIndexes } from '../db/incrementalIndexes.js';
import { RateLimitError } from '../utils/errors.js';

const MS_IN_SEC = 1000;

function pruneExpiredLockouts(list, nowMs) {
  if (!Array.isArray(list)) {
    return [];
  }
  return list.filter((entry) => new Date(entry.expiresAt || 0).getTime() > nowMs);
}

function computeNextCooldownMs(failures, threshold) {
  if (failures < threshold) {
    return 0;
  }
  const exponent = Math.max(0, failures - threshold);
  return Math.min(LOCKOUT_MAX_COOLDOWN_MS, LOCKOUT_BASE_COOLDOWN_MS * 2 ** exponent);
}

function findEntryByKey(list, key) {
  return Array.isArray(list) ? list.find((entry) => entry.key === key) || null : null;
}

/**
 * Throw HTTP 429 with `Retry-After` seconds if an account/IP key is currently under cooldown.
 *
 * @param {{ repo: object, clock: { nowMs: () => number } }} deps - Service dependencies.
 * @param {string} key - Composite lockout key (`scope:id:ip`).
 * @returns {void}
 * @throws {RateLimitError} When active cooldown has not expired.
 */
export function assertNotLockedOut(deps, key) {
  const { indexes } = deps.repo.snapshot();
  const entry = indexes.authLockoutsByKey.get(key) || null;
  if (!entry || !entry.blockedUntil) {
    return;
  }
  const remainingMs = new Date(entry.blockedUntil).getTime() - deps.clock.nowMs();
  if (remainingMs > 0) {
    const retryAfter = Math.max(1, Math.ceil(remainingMs / MS_IN_SEC));
    throw new RateLimitError(
      `Too many failed attempts. Try again in ${retryAfter} second(s).`,
      retryAfter
    );
  }
}

/**
 * Record an authentication or verification failure and apply progressive cooldown if threshold is reached.
 *
 * @param {{ repo: object, clock: { nowMs: () => number } }} deps - Service dependencies.
 * @param {{ key: string, threshold?: number }} opts - Lockout key and failure threshold.
 * @returns {Promise<{ failures: number, blockedUntil: string|null }>} Updated lockout snapshot.
 */
export async function recordAuthFailure(deps, { key, threshold = LOCKOUT_THRESHOLD }) {
  const nowMs = deps.clock.nowMs();
  const expiresAt = new Date(nowMs + LOCKOUT_RECORD_TTL_MS).toISOString();
  return deps.repo.mutate(
    ({ state }) => {
      const pruned = pruneExpiredLockouts(state.authLockouts, nowMs);
      const existing = findEntryByKey(pruned, key);
      const failures = (existing?.failures || 0) + 1;
      const cooldownMs = computeNextCooldownMs(failures, threshold);
      const blockedUntil = cooldownMs > 0 ? new Date(nowMs + cooldownMs).toISOString() : null;
      const updated = pruned.filter((item) => item.key !== key);
      updated.push({ key, failures, blockedUntil, expiresAt });
      Object.assign(state, { authLockouts: updated });
      return { failures, blockedUntil };
    },
    [],
    null,
    patchAuthLockoutIndexes
  );
}

/**
 * Remove any persisted failure counter cleanly after a successful authentication check.
 *
 * @param {{ repo: object, clock: { nowMs: () => number } }} deps - Service dependencies.
 * @param {string} key - Composite lockout key (`scope:id:ip`).
 * @returns {Promise<void>} Resolves once state persists.
 */
export async function clearAuthFailures(deps, key) {
  const { indexes } = deps.repo.snapshot();
  if (!indexes.authLockoutsByKey.has(key)) {
    return;
  }
  const nowMs = deps.clock.nowMs();
  await deps.repo.mutate(
    ({ state: mutable }) => {
      const filtered = pruneExpiredLockouts(mutable.authLockouts, nowMs).filter(
        (item) => item.key !== key
      );
      Object.assign(mutable, { authLockouts: filtered });
    },
    [],
    null,
    patchAuthLockoutIndexes
  );
}
