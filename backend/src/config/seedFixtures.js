/**
 * @file Backend initial campus seed wrapper consuming `@necxchange/shared`.
 * @description Avoids fixture duplication by delegating collection generation to the shared seed factory.
 * @module @necxchange/backend/config/seedFixtures
 */

import { buildCampusSeedCollections } from '@necxchange/shared';

/**
 * Assemble complete backend seed fixtures with timestamp helpers and precomputed default passkey hash.
 *
 * @param {string} defaultHash - Scrypt digest of `nec123`.
 * @param {{ hoursAgo: Function, minsFromNow: Function, daysFromNow: Function }} ts - Timestamp generators.
 * @returns {object} Initial dataset collections.
 */
export function buildAllSeedCollections(defaultHash, ts) {
  return buildCampusSeedCollections(defaultHash, ts);
}
