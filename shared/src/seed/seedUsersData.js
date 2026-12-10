/**
 * @file Shared deterministic campus seed builder for student demo accounts.
 * @description Exports pre-verified 8 campus demo user records consumed by backend and frontend offline fallback.
 * @module @necxchange/shared/seed/seedUsersData
 */

import { SEED_OFFSETS } from '../constants.js';

const USER_SPECS = [
  {
    id: 'usr_m_seller',
    regId: '22NEC0000501',
    phone: '9848011001',
    fullName: 'Karthik Reddy',
    gender: 'Male',
    year: '3rd',
    branch: 'CSE',
    block: 'A-Block',
    classNo: '304',
    section: 'A',
    hallTicketNo: '22711A0501',
    hAgo: SEED_OFFSETS.H240,
  },
  {
    id: 'usr_m_buyer1',
    regId: '24NEC0004201',
    phone: '9848011002',
    fullName: 'Sai Charan',
    gender: 'Male',
    year: '1st',
    branch: 'AIML',
    block: 'B-Block',
    classNo: '102',
    section: 'B',
    hallTicketNo: '',
    hAgo: SEED_OFFSETS.H200,
  },
  {
    id: 'usr_m_buyer2',
    regId: '23NEC0000412',
    phone: '9848011003',
    fullName: 'Mahesh Babu K',
    gender: 'Male',
    year: '2nd',
    branch: 'ECE',
    block: 'C-Block',
    classNo: '205',
    section: 'A',
    hallTicketNo: '23711A0412',
    hAgo: SEED_OFFSETS.H190,
  },
  {
    id: 'usr_m_junior2',
    regId: '24NEC0000518',
    phone: '9848011004',
    fullName: 'Praveen Kumar',
    gender: 'Male',
    year: '1st',
    branch: 'CSE',
    block: 'A-Block',
    classNo: '108',
    section: 'C',
    hallTicketNo: '',
    hAgo: SEED_OFFSETS.H170,
  },
  {
    id: 'usr_m_senior2',
    regId: '22NEC0000314',
    phone: '9848011005',
    fullName: 'Rakesh Varma',
    gender: 'Male',
    year: '3rd',
    branch: 'Mechanical',
    block: 'D-Block',
    classNo: '311',
    section: 'A',
    hallTicketNo: '22711A0314',
    hAgo: SEED_OFFSETS.H160,
  },
  {
    id: 'usr_f_seller',
    regId: '21NEC0000405',
    phone: '9848022001',
    fullName: 'Divya Lakshmi',
    gender: 'Female',
    year: '4th',
    branch: 'ECE',
    block: 'B-Block',
    classNo: '402',
    section: 'A',
    hallTicketNo: '21711A0405',
    hAgo: SEED_OFFSETS.H220,
  },
  {
    id: 'usr_f_buyer1',
    regId: '24NEC0004302',
    phone: '9848022002',
    fullName: 'Ananya Sharma',
    gender: 'Female',
    year: '1st',
    branch: 'AI',
    block: 'A-Block',
    classNo: '104',
    section: 'A',
    hallTicketNo: '',
    hAgo: SEED_OFFSETS.H180,
  },
  {
    id: 'usr_f_buyer2',
    regId: '23NEC0000210',
    phone: '9848022003',
    fullName: 'Harika Rao',
    gender: 'Female',
    year: '2nd',
    branch: 'EEE',
    block: 'C-Block',
    classNo: '210',
    section: 'B',
    hallTicketNo: '23711A0210',
    hAgo: SEED_OFFSETS.H150,
  },
];

/**
 * Immutable set of seeded demo account IDs permitted in quick-switch workflows.
 */
export const DEMO_USER_IDS = Object.freeze(new Set(USER_SPECS.map((spec) => spec.id)));

/**
 * Build the 8 seeded student demo records across Male and Female portals.
 *
 * @param {string} defaultHash - Precomputed passkey hash.
 * @param {{ hoursAgo: Function }} ts - Timestamp helper.
 * @returns {Array<object>} Seeded user rows.
 */
export function buildSeedUsers(defaultHash, ts) {
  return USER_SPECS.map((spec) => ({
    ...spec,
    passkeyHash: defaultHash,
    hallTicketLocked: Boolean(spec.hallTicketNo),
    suspendedUntil: null,
    requestBlockedUntil: null,
    createdAt: ts.hoursAgo(spec.hAgo),
  }));
}
