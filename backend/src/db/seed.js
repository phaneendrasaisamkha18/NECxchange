/**
 * @file Deterministic seed dataset loader importing fixtures from `config/` and hashing demo passkeys.
 * @description Caches computed bcrypt digests per round cost for instantaneous repeated test seeds.
 * @module @necxchange/backend/db/seed
 */

import bcrypt from 'bcryptjs';
import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from '@necxchange/shared';
import { PROD_BCRYPT_ROUNDS, TEST_BCRYPT_ROUNDS } from '../config/constants.js';
import { buildAllSeedCollections } from '../config/seedFixtures.js';

const cachedHashes = new Map();

function getDefaultPasskeyHash(rounds) {
  if (!cachedHashes.has(rounds)) {
    cachedHashes.set(rounds, bcrypt.hashSync('nec123', rounds));
  }
  return cachedHashes.get(rounds);
}

function createTimestampHelpers(nowMs) {
  return {
    hoursAgo: (hours) => new Date(nowMs - hours * MS_PER_HOUR).toISOString(),
    minsFromNow: (mins) => new Date(nowMs + mins * MS_PER_MINUTE).toISOString(),
    daysFromNow: (days) => new Date(nowMs + days * MS_PER_DAY).toISOString(),
  };
}

/**
 * Create a clean empty repository document when `SEED_DEMO_DATA=false` in production.
 *
 * @returns {{ users: Array, roster: Array, listings: Array, requests: Array, reports: Array, wrongOtpFlags: Array, notifications: Array, auditEvents: Array, resetOtps: object }} Empty store state.
 */
export function createEmptyBackendState() {
  return {
    users: [],
    roster: [],
    listings: [],
    requests: [],
    reports: [],
    wrongOtpFlags: [],
    notifications: [],
    auditEvents: [],
    resetOtps: {},
    authLockouts: [],
    tokenRevocations: [],
    handoverOtps: [],
  };
}

/**
 * Create a complete deterministic seed state anchored to `nowMs`.
 *
 * @param {{ nowMs?: number, isTest?: boolean }} [options] - Seed clock and bcrypt cost options.
 * @returns {object} Initialized repository document.
 */
export function createBackendSeedData({ nowMs = Date.now(), isTest = false } = {}) {
  const ts = createTimestampHelpers(nowMs);
  const rounds = isTest ? TEST_BCRYPT_ROUNDS : PROD_BCRYPT_ROUNDS;
  const defaultHash = getDefaultPasskeyHash(rounds);
  return buildAllSeedCollections(defaultHash, ts);
}
