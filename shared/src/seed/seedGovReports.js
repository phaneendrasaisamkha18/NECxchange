/**
 * @file Shared deterministic campus report, notification, and audit fixture builders.
 * @description Split from `seedGovAndQueues.js` cleanly under strict line limits.
 * @module @necxchange/shared/seed/seedGovReports
 */

import { SEED_OFFSETS } from '../constants.js';
import { emptyInspection } from '../rules/queue.js';

const REPORT_SPECS = [
  {
    id: 'rep_1',
    listingId: 'lst_m_4',
    listingTitle: 'Engineering Mechanics & Drawing Book Set',
    reporterId: 'usr_m_junior2',
    reporterRegId: '24NEC0000518',
    reportedUserId: 'usr_m_senior2',
    reportedRegId: '22NEC0000314',
    reportedHallTicket: '22711A0314',
    reason: 'Harassment or ragging behaviour',
    details: 'Senior pressured me to meet off-campus outside lunch hours.',
    urgency: 'High',
    urgencyReasons: [
      {
        code: 'HIGH_SEVERITY_KEYWORD',
        rule: 'Matched anti-ragging / coercion safety keyword',
        severity: 'High',
      },
      {
        code: 'ANTI_RAGGING_REASON',
        rule: 'Submitted under Harassment or ragging behaviour category',
        severity: 'High',
      },
    ],
    mode: 'Sell',
    price: SEED_OFFSETS.P300,
    meetUpSpot: 'Canteen',
    meetUpTime: '04:30 PM - 05:00 PM',
    sellerRegId: '22NEC0000314',
    sellerHallTicket: '22711A0314',
    queueSnapshot: [],
    hoursAgo: SEED_OFFSETS.H4,
  },
  {
    id: 'rep_2',
    listingId: 'lst_m_2',
    listingTitle: 'Casio fx-991EX ClassWiz Scientific Calculator',
    reporterId: 'usr_m_buyer2',
    reporterRegId: '23NEC0000412',
    reportedUserId: 'usr_m_junior2',
    reportedRegId: '24NEC0000518',
    reportedHallTicket: '',
    reason: 'No-show without notice',
    details: 'Buyer did not arrive at A-Block during the agreed afternoon break slot.',
    urgency: 'Medium',
    urgencyReasons: [
      {
        code: 'STANDARD_CONDUCT',
        rule: 'No coercion, threat, or ragging keywords matched; routed for conduct review',
        severity: 'Medium',
      },
    ],
    mode: 'Sell',
    price: SEED_OFFSETS.P550,
    meetUpSpot: 'A-Block',
    meetUpTime: '03:15 PM - 03:30 PM',
    sellerRegId: '23NEC0000412',
    sellerHallTicket: '23711A0412',
    queueSnapshot: [
      { position: 1, buyerRegId: '24NEC0000518', buyerName: 'Praveen Kumar', status: 'pending' },
    ],
    hoursAgo: SEED_OFFSETS.H3,
  },
];

const NOTIFICATION_SPECS = [
  {
    id: 'notif_1',
    userId: 'usr_m_buyer1',
    type: 'otp',
    title: 'Handover OTP Ready',
    message:
      'Karthik Reddy locked Omega Mini Drafter to you (#1). Meet at Library (12:45 PM - 01:15 PM) and share OTP 4829 after confirming inspection.',
    listingId: 'lst_m_1',
    otpCode: '4829',
    read: false,
    hAgo: SEED_OFFSETS.H1,
  },
  {
    id: 'notif_2',
    userId: 'usr_f_buyer1',
    type: 'otp',
    title: 'Handover OTP Ready',
    message:
      'Divya Lakshmi locked Camlin Mini Drafter to you (#1). Share OTP 7315 after dual inspection.',
    listingId: 'lst_f_1',
    otpCode: '7315',
    read: false,
    hAgo: SEED_OFFSETS.H1,
  },
];

const AUDIT_SPECS = [
  {
    id: 'aud_1',
    eventType: 'QUEUE_LOCKED',
    listingId: 'lst_m_1',
    listingTitle: 'Omega Mini Drafter with Protective Box',
    actorRegId: '22NEC0000501',
    targetRegId: '24NEC0004201',
    note: 'Seller accepted #1 buyer Sai Charan and generated OTP.',
    hAgo: SEED_OFFSETS.H15,
  },
  {
    id: 'aud_2',
    eventType: 'REPORT_FILED',
    listingId: 'lst_m_4',
    listingTitle: 'Engineering Mechanics & Drawing Book Set',
    actorRegId: '24NEC0000518',
    targetRegId: '22NEC0000314',
    note: 'High-urgency report filed under anti-ragging keyword rules.',
    hAgo: SEED_OFFSETS.H4,
  },
];

function buildEvidenceBlock(spec, capturedAt) {
  return {
    capturedAt,
    listingId: spec.listingId,
    listingTitle: spec.listingTitle,
    mode: spec.mode,
    price: spec.price,
    listingStatus: 'Available',
    meetUpSpot: spec.meetUpSpot,
    meetUpTime: spec.meetUpTime,
    sellerRegId: spec.sellerRegId,
    sellerHallTicket: spec.sellerHallTicket,
    lockedBuyerRegId: null,
    otpPending: false,
    otpAttempts: 0,
    inspection: emptyInspection(),
    queueSnapshot: spec.queueSnapshot,
  };
}

function buildReportHeader(spec) {
  return {
    id: spec.id,
    listingId: spec.listingId,
    listingTitle: spec.listingTitle,
    reporterId: spec.reporterId,
    reporterRegId: spec.reporterRegId,
    reportedUserId: spec.reportedUserId,
    reportedRegId: spec.reportedRegId,
    reportedHallTicket: spec.reportedHallTicket,
  };
}

function mapReportSpec(spec, ts) {
  const capturedAt = ts.hoursAgo(spec.hoursAgo);
  return {
    ...buildReportHeader(spec),
    reason: spec.reason,
    details: spec.details,
    urgency: spec.urgency,
    urgencyReasons: spec.urgencyReasons,
    evidenceSnapshot: buildEvidenceBlock(spec, capturedAt),
    status: 'Open',
    resolutionNote: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: capturedAt,
  };
}

/**
 * Build deterministic governance reports, Wrong-OTP flags, notifications, and audit log events.
 *
 * @param {{ hoursAgo: Function, daysFromNow: Function }} ts - Timestamp helper functions.
 * @returns {object} Reports, flags, notifications, and auditEvents arrays.
 */
export function buildSeedReportsAndAlerts(ts) {
  return {
    reports: REPORT_SPECS.map((spec) => mapReportSpec(spec, ts)),
    wrongOtpFlags: [
      {
        id: 'flag_1',
        listingId: 'lst_m_2',
        listingTitle: 'Casio fx-991EX ClassWiz Scientific Calculator',
        buyerId: 'usr_m_junior2',
        buyerRegId: '24NEC0000518',
        buyerName: 'Praveen Kumar',
        sellerId: 'usr_m_buyer2',
        flaggedAt: ts.hoursAgo(SEED_OFFSETS.H26),
        blockedUntil: ts.daysFromNow(SEED_OFFSETS.D5),
      },
    ],
    notifications: NOTIFICATION_SPECS.map(({ hAgo, ...rest }) => ({
      ...rest,
      createdAt: ts.hoursAgo(hAgo),
    })),
    auditEvents: AUDIT_SPECS.map(({ hAgo, ...rest }) => ({
      ...rest,
      createdAt: ts.hoursAgo(hAgo),
    })),
  };
}
