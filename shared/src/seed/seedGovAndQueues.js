/**
 * @file Shared deterministic campus seed builder for roster and FIFO request queues.
 * @description Single source of truth consumed by both backend and frontend offline fallback.
 * @module @necxchange/shared/seed/seedGovAndQueues
 */

import { SEED_OFFSETS, SEED_ROSTER_ROWS } from '../constants.js';
import { buildSeedReportsAndAlerts } from './seedGovReports.js';

const REQUEST_SPECS = [
  {
    id: 'req_m_1',
    listingId: 'lst_m_1',
    buyerId: 'usr_m_buyer1',
    position: 1,
    status: 'locked',
    createdH: SEED_OFFSETS.H18,
    updatedH: SEED_OFFSETS.H15,
  },
  {
    id: 'req_m_2',
    listingId: 'lst_m_1',
    buyerId: 'usr_m_buyer2',
    position: 2,
    status: 'pending',
    createdH: SEED_OFFSETS.H16,
    updatedH: SEED_OFFSETS.H16,
  },
  {
    id: 'req_m_3',
    listingId: 'lst_m_2',
    buyerId: 'usr_m_junior2',
    position: 1,
    status: 'pending',
    createdH: SEED_OFFSETS.H5,
    updatedH: SEED_OFFSETS.H5,
  },
  {
    id: 'req_m_4',
    listingId: 'lst_m_5',
    buyerId: 'usr_m_junior2',
    position: 1,
    status: 'completed',
    createdH: SEED_OFFSETS.H70,
    updatedH: SEED_OFFSETS.H48,
  },
  {
    id: 'req_m_5',
    listingId: 'lst_m_6',
    buyerId: 'usr_m_junior2',
    position: 1,
    status: 'completed',
    createdH: SEED_OFFSETS.H90,
    updatedH: SEED_OFFSETS.H72,
  },
  {
    id: 'req_f_1',
    listingId: 'lst_f_1',
    buyerId: 'usr_f_buyer1',
    position: 1,
    status: 'locked',
    createdH: SEED_OFFSETS.H12,
    updatedH: SEED_OFFSETS.H10,
  },
  {
    id: 'req_f_2',
    listingId: 'lst_f_1',
    buyerId: 'usr_f_buyer2',
    position: 2,
    status: 'pending',
    createdH: SEED_OFFSETS.H11,
    updatedH: SEED_OFFSETS.H11,
  },
  {
    id: 'req_f_3',
    listingId: 'lst_f_4',
    buyerId: 'usr_f_buyer1',
    position: 1,
    status: 'completed',
    createdH: SEED_OFFSETS.H80,
    updatedH: SEED_OFFSETS.H60,
  },
];

function mapRequestRow(spec, buyer, ts) {
  return {
    id: spec.id,
    listingId: spec.listingId,
    buyerId: buyer.id,
    buyerRegId: buyer.regId,
    buyerHallTicket: buyer.hallTicketNo,
    buyerName: buyer.fullName,
    buyerGender: buyer.gender,
    buyerYear: buyer.year,
    buyerBranch: buyer.branch,
    verificationIdUsed: buyer.regId,
    position: spec.position,
    status: spec.status,
    createdAt: ts.hoursAgo(spec.createdH),
    updatedAt: ts.hoursAgo(spec.updatedH),
  };
}

/**
 * Build deterministic governance, queue, alert, and audit fixtures.
 *
 * @param {Array<object>} users - Seeded user records.
 * @param {{ hoursAgo: Function, daysFromNow: Function }} ts - Timestamp generators.
 * @returns {object} Initial roster, requests, reports, flags, notifications, and auditEvents.
 */
export function buildSeedGovernanceData(users, ts) {
  const userMap = new Map(users.map((usr) => [usr.id, usr]));
  const requests = REQUEST_SPECS.map((spec) => mapRequestRow(spec, userMap.get(spec.buyerId), ts));
  return {
    roster: SEED_ROSTER_ROWS.map((entry) => ({ ...entry })),
    requests,
    ...buildSeedReportsAndAlerts(ts),
    resetOtps: {},
  };
}
