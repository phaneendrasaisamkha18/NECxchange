/**
 * @file Unified seed dataset factory exported cleanly by `@necxchange/shared`.
 * @description Produces complete initial campus collections for backend DB and frontend offline mode.
 * @module @necxchange/shared/seed
 */

import { buildSeedGovernanceData } from './seedGovAndQueues.js';
import { buildSeedUsersAndListings } from './seedUsersAndListings.js';
import { DEMO_USER_IDS } from './seedUsersData.js';

export { DEMO_USER_IDS };

/**
 * Assemble complete initial NECxchange campus seed collections.
 *
 * @param {string} defaultHash - Precomputed passkey digest for seeded accounts.
 * @param {{ hoursAgo: Function, minsFromNow: Function, daysFromNow: Function }} ts - Timestamp generators.
 * @returns {object} Initial dataset collections.
 */
export function buildCampusSeedCollections(defaultHash, ts) {
  const { users, listings } = buildSeedUsersAndListings(defaultHash, ts);
  const gov = buildSeedGovernanceData(users, ts);
  return {
    roster: gov.roster,
    users,
    listings,
    requests: gov.requests,
    reports: gov.reports,
    wrongOtpFlags: gov.wrongOtpFlags,
    notifications: gov.notifications,
    auditEvents: gov.auditEvents,
    resetOtps: gov.resetOtps,
    authLockouts: [],
    tokenRevocations: [],
    handoverOtps: [],
  };
}
