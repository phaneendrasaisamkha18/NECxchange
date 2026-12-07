/**
 * @file Deterministic campus catalog & moderation seed generator for local offline fallback mode.
 * @description Creates matching users, gender-scoped listings, queues, open cases, and audit logs.
 * @module @necxchange/frontend/data/seed
 */

import { emptyInspection, MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from '@necxchange/shared';
import { SEED_OFFSETS, SEED_ROSTER_ROWS } from '../lib/constants';
import { getSampleGearPhoto } from '../lib/image';
import { sha256Sync } from '../services/cryptoService';

function hoursAgo(hours) {
  return new Date(Date.now() - hours * MS_PER_HOUR).toISOString();
}

function minsFromNow(mins) {
  return new Date(Date.now() + mins * MS_PER_MINUTE).toISOString();
}

function daysFromNow(days) {
  return new Date(Date.now() + days * MS_PER_DAY).toISOString();
}

function completedInspection(hoursBack) {
  const ts = hoursAgo(hoursBack);
  return {
    seller: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: ts },
    buyer: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: ts },
  };
}

function buildUsers(defaultHash) {
  const st = SEED_OFFSETS;
  return [
    { id: 'usr_m_seller', regId: '22NEC0000501', phone: '9848011001', passkeyHash: defaultHash, fullName: 'Karthik Reddy', gender: 'Male', year: '3rd', branch: 'CSE', block: 'A-Block', classNo: '304', section: 'A', hallTicketNo: '22711A0501', hallTicketLocked: true, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H240) },
    { id: 'usr_m_buyer1', regId: '24NEC0004201', phone: '9848011002', passkeyHash: defaultHash, fullName: 'Sai Charan', gender: 'Male', year: '1st', branch: 'AIML', block: 'B-Block', classNo: '102', section: 'B', hallTicketNo: '', hallTicketLocked: false, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H200) },
    { id: 'usr_m_buyer2', regId: '23NEC0000412', phone: '9848011003', passkeyHash: defaultHash, fullName: 'Mahesh Babu K', gender: 'Male', year: '2nd', branch: 'ECE', block: 'C-Block', classNo: '205', section: 'A', hallTicketNo: '23711A0412', hallTicketLocked: true, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H190) },
    { id: 'usr_m_junior2', regId: '24NEC0000518', phone: '9848011004', passkeyHash: defaultHash, fullName: 'Praveen Kumar', gender: 'Male', year: '1st', branch: 'CSE', block: 'A-Block', classNo: '108', section: 'C', hallTicketNo: '', hallTicketLocked: false, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H170) },
    { id: 'usr_m_senior2', regId: '22NEC0000314', phone: '9848011005', passkeyHash: defaultHash, fullName: 'Rakesh Varma', gender: 'Male', year: '3rd', branch: 'Mechanical', block: 'D-Block', classNo: '311', section: 'A', hallTicketNo: '22711A0314', hallTicketLocked: true, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H160) },
    { id: 'usr_f_seller', regId: '21NEC0000405', phone: '9848022001', passkeyHash: defaultHash, fullName: 'Divya Lakshmi', gender: 'Female', year: '4th', branch: 'ECE', block: 'B-Block', classNo: '402', section: 'A', hallTicketNo: '21711A0405', hallTicketLocked: true, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H220) },
    { id: 'usr_f_buyer1', regId: '24NEC0004302', phone: '9848022002', passkeyHash: defaultHash, fullName: 'Ananya Sharma', gender: 'Female', year: '1st', branch: 'AI', block: 'A-Block', classNo: '104', section: 'A', hallTicketNo: '', hallTicketLocked: false, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H180) },
    { id: 'usr_f_buyer2', regId: '23NEC0000210', phone: '9848022003', passkeyHash: defaultHash, fullName: 'Harika Rao', gender: 'Female', year: '2nd', branch: 'EEE', block: 'C-Block', classNo: '210', section: 'B', hallTicketNo: '23711A0210', hallTicketLocked: true, suspendedUntil: null, requestBlockedUntil: null, createdAt: hoursAgo(st.H150) },
  ];
}

function buildMaleListings() {
  const st = SEED_OFFSETS;
  return [
    { id: 'lst_m_1', sellerId: 'usr_m_seller', sellerRegId: '22NEC0000501', sellerName: 'Karthik Reddy', sellerGender: 'Male', sellerYear: '3rd', sellerBranch: 'CSE', sellerBlock: 'A-Block', sellerClassNo: '304', sellerSection: 'A', sellerPhone: '9848011001', itemName: 'Omega Mini Drafter with Protective Box', category: 'drafter', description: 'Zero-wobble drawing scale used lightly during 1st-year Engineering Drawing.', originalPrice: st.P650, price: st.P250, mode: 'Sell', usage: '1 Year', photoDataUrl: getSampleGearPhoto('drafter'), meetUpSpot: 'Library', meetUpTime: '12:45 PM - 01:15 PM', status: 'Fixed/Locked', lockedRequestId: 'req_m_1', lockedBuyerId: 'usr_m_buyer1', lockedAt: hoursAgo(st.H15), inspection: emptyInspection(), otpCode: '4829', otpExpiresAt: minsFromNow(st.M9), otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H36) },
    { id: 'lst_m_2', sellerId: 'usr_m_buyer2', sellerRegId: '23NEC0000412', sellerName: 'Mahesh Babu K', sellerGender: 'Male', sellerYear: '2nd', sellerBranch: 'ECE', sellerBlock: 'C-Block', sellerClassNo: '205', sellerSection: 'A', sellerPhone: '9848011003', itemName: 'Casio fx-991EX ClassWiz Scientific Calculator', category: 'scientific calculator', description: 'Working solar + battery display. Ideal for Engineering Maths, Networks, and ECE exams.', originalPrice: st.P1250, price: st.P550, mode: 'Sell', usage: '1 Year', photoDataUrl: getSampleGearPhoto('scientific calculator'), meetUpSpot: 'A-Block', meetUpTime: '03:15 PM - 03:30 PM', status: 'Available', lockedRequestId: null, lockedBuyerId: null, lockedAt: null, inspection: emptyInspection(), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H20) },
    { id: 'lst_m_3', sellerId: 'usr_m_seller', sellerRegId: '22NEC0000501', sellerName: 'Karthik Reddy', sellerGender: 'Male', sellerYear: '3rd', sellerBranch: 'CSE', sellerBlock: 'A-Block', sellerClassNo: '304', sellerSection: 'A', sellerPhone: '9848011001', itemName: 'White Cotton Chemistry Lab Apron (Size L)', category: 'lab apron', description: 'Freshly laundered full-sleeve cotton lab coat with NEC pocket badge.', originalPrice: st.P400, price: 0, mode: 'Donate', usage: '1 Year', photoDataUrl: getSampleGearPhoto('lab apron'), meetUpSpot: 'B-Block', meetUpTime: '12:45 PM - 01:15 PM', status: 'Available', lockedRequestId: null, lockedBuyerId: null, lockedAt: null, inspection: emptyInspection(), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H12) },
    { id: 'lst_m_4', sellerId: 'usr_m_senior2', sellerRegId: '22NEC0000314', sellerName: 'Rakesh Varma', sellerGender: 'Male', sellerYear: '3rd', sellerBranch: 'Mechanical', sellerBlock: 'D-Block', sellerClassNo: '311', sellerSection: 'A', sellerPhone: '9848011005', itemName: 'Engineering Mechanics & Drawing Book Set', category: 'books', description: 'ND Bhatt Engineering Drawing + Bhavikatti Mechanics with neat pencil notes.', originalPrice: st.P820, price: st.P300, mode: 'Sell', usage: '2 Years', photoDataUrl: getSampleGearPhoto('books'), meetUpSpot: 'Canteen', meetUpTime: '04:30 PM - 05:00 PM', status: 'Available', lockedRequestId: null, lockedBuyerId: null, lockedAt: null, inspection: emptyInspection(), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H10) },
    { id: 'lst_m_5', sellerId: 'usr_m_seller', sellerRegId: '22NEC0000501', sellerName: 'Karthik Reddy', sellerGender: 'Male', sellerYear: '3rd', sellerBranch: 'CSE', sellerBlock: 'A-Block', sellerClassNo: '304', sellerSection: 'A', sellerPhone: '9848011001', itemName: 'Blue Workshop Apron + Safety Goggles', category: 'lab apron', description: 'Required for 1st-year Mechanical Workshop lab.', originalPrice: st.P450, price: st.P150, mode: 'Sell', usage: '1 Year', photoDataUrl: getSampleGearPhoto('lab apron'), meetUpSpot: 'A-Block', meetUpTime: '12:45 PM - 01:15 PM', status: 'Sold', lockedRequestId: 'req_m_4', lockedBuyerId: 'usr_m_junior2', lockedAt: hoursAgo(st.H50), inspection: completedInspection(st.H48), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: hoursAgo(st.H48), createdAt: hoursAgo(st.H96) },
    { id: 'lst_m_6', sellerId: 'usr_m_buyer2', sellerRegId: '23NEC0000412', sellerName: 'Mahesh Babu K', sellerGender: 'Male', sellerYear: '2nd', sellerBranch: 'ECE', sellerBlock: 'C-Block', sellerClassNo: '205', sellerSection: 'A', sellerPhone: '9848011003', itemName: 'Drawing Sheet Container Tube', category: 'other', description: 'Waterproof extendable tube for A2 drawing sheets.', originalPrice: st.P300, price: 0, mode: 'Donate', usage: '1 Year', photoDataUrl: getSampleGearPhoto('other'), meetUpSpot: 'Library', meetUpTime: '03:15 PM - 03:30 PM', status: 'Donated', lockedRequestId: 'req_m_5', lockedBuyerId: 'usr_m_junior2', lockedAt: hoursAgo(st.H75), inspection: completedInspection(st.H72), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: hoursAgo(st.H72), createdAt: hoursAgo(st.H120) },
  ];
}

function buildFemaleListings() {
  const st = SEED_OFFSETS;
  return [
    { id: 'lst_f_1', sellerId: 'usr_f_seller', sellerRegId: '21NEC0000405', sellerName: 'Divya Lakshmi', sellerGender: 'Female', sellerYear: '4th', sellerBranch: 'ECE', sellerBlock: 'B-Block', sellerClassNo: '402', sellerSection: 'A', sellerPhone: '9848022001', itemName: 'Camlin Mini Drafter + Set Squares', category: 'drafter', description: 'Gently used mini drafter with transparent set squares and roller scale.', originalPrice: st.P680, price: st.P220, mode: 'Sell', usage: '2 Years', photoDataUrl: getSampleGearPhoto('drafter'), meetUpSpot: 'Library', meetUpTime: '12:45 PM - 01:15 PM', status: 'Fixed/Locked', lockedRequestId: 'req_f_1', lockedBuyerId: 'usr_f_buyer1', lockedAt: hoursAgo(st.H10), inspection: emptyInspection(), otpCode: '7315', otpExpiresAt: minsFromNow(st.M8), otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H28) },
    { id: 'lst_f_2', sellerId: 'usr_f_buyer2', sellerRegId: '23NEC0000210', sellerName: 'Harika Rao', sellerGender: 'Female', sellerYear: '2nd', sellerBranch: 'EEE', sellerBlock: 'C-Block', sellerClassNo: '210', sellerSection: 'B', sellerPhone: '9848022003', itemName: 'Cotton Lab Coat (Medium) - Donation Box', category: 'lab apron', description: 'Clean white lab apron for 1st-year Chemistry & Physics labs.', originalPrice: st.P380, price: 0, mode: 'Donate', usage: '1 Year', photoDataUrl: getSampleGearPhoto('lab apron'), meetUpSpot: 'B-Block', meetUpTime: '03:15 PM - 03:30 PM', status: 'Available', lockedRequestId: null, lockedBuyerId: null, lockedAt: null, inspection: emptyInspection(), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H14) },
    { id: 'lst_f_3', sellerId: 'usr_f_seller', sellerRegId: '21NEC0000405', sellerName: 'Divya Lakshmi', sellerGender: 'Female', sellerYear: '4th', sellerBranch: 'ECE', sellerBlock: 'B-Block', sellerClassNo: '402', sellerSection: 'A', sellerPhone: '9848022001', itemName: 'Casio fx-991MS Scientific Calculator', category: 'scientific calculator', description: 'Verified working condition, includes hard slide cover.', originalPrice: st.P950, price: st.P380, mode: 'Sell', usage: '2 Years', photoDataUrl: getSampleGearPhoto('scientific calculator'), meetUpSpot: 'A-Block', meetUpTime: '12:45 PM - 01:15 PM', status: 'Available', lockedRequestId: null, lockedBuyerId: null, lockedAt: null, inspection: emptyInspection(), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: null, createdAt: hoursAgo(st.H9) },
    { id: 'lst_f_4', sellerId: 'usr_f_seller', sellerRegId: '21NEC0000405', sellerName: 'Divya Lakshmi', sellerGender: 'Female', sellerYear: '4th', sellerBranch: 'ECE', sellerBlock: 'B-Block', sellerClassNo: '402', sellerSection: 'A', sellerPhone: '9848022001', itemName: 'B.Tech 1st Year C Programming & Maths Bundle', category: 'books', description: 'Clean textbooks donated after graduation prep.', originalPrice: st.P700, price: 0, mode: 'Donate', usage: '3 Years', photoDataUrl: getSampleGearPhoto('books'), meetUpSpot: 'Library', meetUpTime: '04:30 PM - 05:00 PM', status: 'Donated', lockedRequestId: 'req_f_3', lockedBuyerId: 'usr_f_buyer1', lockedAt: hoursAgo(st.H62), inspection: completedInspection(st.H60), otpCode: null, otpExpiresAt: null, otpAttempts: 0, completedAt: hoursAgo(st.H60), createdAt: hoursAgo(st.H110) },
  ];
}

function buildRequests() {
  const st = SEED_OFFSETS;
  return [
    { id: 'req_m_1', listingId: 'lst_m_1', buyerId: 'usr_m_buyer1', buyerRegId: '24NEC0004201', buyerHallTicket: '', buyerName: 'Sai Charan', buyerGender: 'Male', buyerYear: '1st', buyerBranch: 'AIML', verificationIdUsed: '24NEC0004201', position: 1, status: 'locked', createdAt: hoursAgo(st.H18), updatedAt: hoursAgo(st.H15) },
    { id: 'req_m_2', listingId: 'lst_m_1', buyerId: 'usr_m_buyer2', buyerRegId: '23NEC0000412', buyerHallTicket: '23711A0412', buyerName: 'Mahesh Babu K', buyerGender: 'Male', buyerYear: '2nd', buyerBranch: 'ECE', verificationIdUsed: '23711A0412', position: 2, status: 'pending', createdAt: hoursAgo(st.H16), updatedAt: hoursAgo(st.H16) },
    { id: 'req_m_3', listingId: 'lst_m_2', buyerId: 'usr_m_junior2', buyerRegId: '24NEC0000518', buyerHallTicket: '', buyerName: 'Praveen Kumar', buyerGender: 'Male', buyerYear: '1st', buyerBranch: 'CSE', verificationIdUsed: '24NEC0000518', position: 1, status: 'pending', createdAt: hoursAgo(st.H5), updatedAt: hoursAgo(st.H5) },
    { id: 'req_m_4', listingId: 'lst_m_5', buyerId: 'usr_m_junior2', buyerRegId: '24NEC0000518', buyerHallTicket: '', buyerName: 'Praveen Kumar', buyerGender: 'Male', buyerYear: '1st', buyerBranch: 'CSE', verificationIdUsed: '24NEC0000518', position: 1, status: 'completed', createdAt: hoursAgo(st.H70), updatedAt: hoursAgo(st.H48) },
    { id: 'req_m_5', listingId: 'lst_m_6', buyerId: 'usr_m_junior2', buyerRegId: '24NEC0000518', buyerHallTicket: '', buyerName: 'Praveen Kumar', buyerGender: 'Male', buyerYear: '1st', buyerBranch: 'CSE', verificationIdUsed: '24NEC0000518', position: 1, status: 'completed', createdAt: hoursAgo(st.H90), updatedAt: hoursAgo(st.H72) },
    { id: 'req_f_1', listingId: 'lst_f_1', buyerId: 'usr_f_buyer1', buyerRegId: '24NEC0004302', buyerHallTicket: '', buyerName: 'Ananya Sharma', buyerGender: 'Female', buyerYear: '1st', buyerBranch: 'AI', verificationIdUsed: '24NEC0004302', position: 1, status: 'locked', createdAt: hoursAgo(st.H12), updatedAt: hoursAgo(st.H10) },
    { id: 'req_f_2', listingId: 'lst_f_1', buyerId: 'usr_f_buyer2', buyerRegId: '23NEC0000210', buyerHallTicket: '23711A0210', buyerName: 'Harika Rao', buyerGender: 'Female', buyerYear: '2nd', buyerBranch: 'EEE', verificationIdUsed: '23711A0210', position: 2, status: 'pending', createdAt: hoursAgo(st.H11), updatedAt: hoursAgo(st.H11) },
    { id: 'req_f_3', listingId: 'lst_f_4', buyerId: 'usr_f_buyer1', buyerRegId: '24NEC0004302', buyerHallTicket: '', buyerName: 'Ananya Sharma', buyerGender: 'Female', buyerYear: '1st', buyerBranch: 'AI', verificationIdUsed: '24NEC0004302', position: 1, status: 'completed', createdAt: hoursAgo(st.H80), updatedAt: hoursAgo(st.H60) },
  ];
}

function buildGovernanceRecords() {
  const st = SEED_OFFSETS;
  return {
    reports: [
      { id: 'rep_1', listingId: 'lst_m_4', listingTitle: 'Engineering Mechanics & Drawing Book Set', reporterId: 'usr_m_junior2', reporterRegId: '24NEC0000518', reportedUserId: 'usr_m_senior2', reportedRegId: '22NEC0000314', reportedHallTicket: '22711A0314', reason: 'Harassment or ragging behaviour', details: 'Senior pressured me to meet off-campus outside lunch hours.', urgency: 'High', urgencyReasons: [{ code: 'HIGH_SEVERITY_KEYWORD', rule: 'Matched anti-ragging / coercion safety keyword', severity: 'High' }, { code: 'ANTI_RAGGING_REASON', rule: 'Submitted under Harassment or ragging behaviour category', severity: 'High' }], evidenceSnapshot: { capturedAt: hoursAgo(st.H4), listingId: 'lst_m_4', listingTitle: 'Engineering Mechanics & Drawing Book Set', mode: 'Sell', price: st.P300, listingStatus: 'Available', meetUpSpot: 'Canteen', meetUpTime: '04:30 PM - 05:00 PM', sellerRegId: '22NEC0000314', sellerHallTicket: '22711A0314', lockedBuyerRegId: null, otpPending: false, otpAttempts: 0, inspection: emptyInspection(), queueSnapshot: [] }, status: 'Open', resolutionNote: null, resolvedAt: null, resolvedBy: null, createdAt: hoursAgo(st.H4) },
      { id: 'rep_2', listingId: 'lst_m_2', listingTitle: 'Casio fx-991EX ClassWiz Scientific Calculator', reporterId: 'usr_m_buyer2', reporterRegId: '23NEC0000412', reportedUserId: 'usr_m_junior2', reportedRegId: '24NEC0000518', reportedHallTicket: '', reason: 'No-show without notice', details: 'Buyer did not arrive at A-Block during the agreed afternoon break slot.', urgency: 'Medium', urgencyReasons: [{ code: 'STANDARD_CONDUCT', rule: 'No coercion, threat, or ragging keywords matched; routed for conduct review', severity: 'Medium' }], evidenceSnapshot: { capturedAt: hoursAgo(st.H3), listingId: 'lst_m_2', listingTitle: 'Casio fx-991EX ClassWiz Scientific Calculator', mode: 'Sell', price: st.P550, listingStatus: 'Available', meetUpSpot: 'A-Block', meetUpTime: '03:15 PM - 03:30 PM', sellerRegId: '23NEC0000412', sellerHallTicket: '23711A0412', lockedBuyerRegId: null, otpPending: false, otpAttempts: 0, inspection: emptyInspection(), queueSnapshot: [{ position: 1, buyerRegId: '24NEC0000518', buyerName: 'Praveen Kumar', status: 'pending' }] }, status: 'Open', resolutionNote: null, resolvedAt: null, resolvedBy: null, createdAt: hoursAgo(st.H3) },
    ],
    wrongOtpFlags: [
      { id: 'flag_1', listingId: 'lst_m_2', listingTitle: 'Casio fx-991EX ClassWiz Scientific Calculator', buyerId: 'usr_m_junior2', buyerRegId: '24NEC0000518', buyerName: 'Praveen Kumar', sellerId: 'usr_m_buyer2', flaggedAt: hoursAgo(st.H26), blockedUntil: daysFromNow(st.D5) },
    ],
    notifications: [
      { id: 'notif_1', userId: 'usr_m_buyer1', type: 'otp', title: 'Handover OTP Ready', message: 'Karthik Reddy locked Omega Mini Drafter to you (#1). Meet at Library (12:45 PM - 01:15 PM) and share OTP 4829 after confirming inspection.', listingId: 'lst_m_1', otpCode: '4829', read: false, createdAt: hoursAgo(st.H1) },
      { id: 'notif_2', userId: 'usr_f_buyer1', type: 'otp', title: 'Handover OTP Ready', message: 'Divya Lakshmi locked Camlin Mini Drafter to you (#1). Share OTP 7315 after dual inspection.', listingId: 'lst_f_1', otpCode: '7315', read: false, createdAt: hoursAgo(st.H1) },
    ],
    auditEvents: [
      { id: 'aud_1', eventType: 'QUEUE_LOCKED', listingId: 'lst_m_1', listingTitle: 'Omega Mini Drafter with Protective Box', actorRegId: '22NEC0000501', targetRegId: '24NEC0004201', note: 'Seller accepted #1 buyer Sai Charan and generated OTP.', createdAt: hoursAgo(st.H15) },
      { id: 'aud_2', eventType: 'REPORT_FILED', listingId: 'lst_m_4', listingTitle: 'Engineering Mechanics & Drawing Book Set', actorRegId: '24NEC0000518', targetRegId: '22NEC0000314', note: 'High-urgency report filed under anti-ragging keyword rules.', createdAt: hoursAgo(st.H4) },
    ],
  };
}

/**
 * Create a clean seed database payload for offline/standalone browser usage.
 *
 * @returns {object} Initialized campus seed collections.
 */
export function createSeedData() {
  const defaultHash = sha256Sync('nec123');
  const gov = buildGovernanceRecords();
  return {
    roster: SEED_ROSTER_ROWS.map((entry) => ({ ...entry })),
    users: buildUsers(defaultHash),
    listings: [...buildMaleListings(), ...buildFemaleListings()],
    requests: buildRequests(),
    ...gov,
  };
}
