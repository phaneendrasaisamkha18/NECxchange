/**
 * @file Table-driven Q2 parity contract suite comparing backend in-memory services vs frontend localStorage adapters.
 * @description Asserts identical domain enforcement across max 2 active slots, FIFO head-only accept, gender isolation, buyer-only inspection, 3-strike OTP lockout + #2 promotion, and 48h expiry.
 * @module @necxchange/frontend/tests/unit/parityContract
 */

import { describe, expect, it } from 'vitest';
import { createRepository } from '../../../backend/src/db/repository.js';
import { createExpirySweeper } from '../../../backend/src/scheduler/expirySweeper.js';
import { createListingService } from '../../../backend/src/services/listingService.js';
import { createQueueService } from '../../../backend/src/services/queueService.js';
import * as listingLocal from '../../src/services/local/listingLocal';
import * as queueLocal from '../../src/services/local/queueLocal';
import { readDb, resetDbToSeed } from '../../src/services/storage';

const FORTY_NINE_HOURS_MS = 49 * 3600 * 1000;

async function wrapBackendCall(fn) {
  try {
    return { ok: true, data: await fn(), error: null };
  } catch (err) {
    return { ok: false, data: null, error: err?.message || 'Backend error' };
  }
}

async function createBackendDriver() {
  let nowMs = Date.now();
  const clock = {
    nowMs: () => nowMs,
    nowIso: () => new Date(nowMs).toISOString(),
  };
  const repo = await createRepository({
    dataDir: ':memory:',
    clock,
    isTest: true,
    seedDemoData: true,
  });
  const sweeper = createExpirySweeper({ repo, clock });
  const listingSvc = createListingService({ repo, cache: null, clock, sweeper });
  const queueSvc = createQueueService({ repo, clock, sweeper });

  const stateSnapshot = () => repo.snapshot().state;
  const userById = (userId) => repo.snapshot().indexes.usersById.get(userId);
  const availableMale = () =>
    stateSnapshot().listings.filter(
      (item) => item.sellerGender === 'Male' && item.status === 'Available'
    );
  const availableFemale = () =>
    stateSnapshot().listings.filter(
      (item) => item.sellerGender === 'Female' && item.status === 'Available'
    );

  return {
    getFixtures: () => ({
      maleSeller: userById('usr_m_seller'),
      maleBuyer1: userById('usr_m_buyer1'),
      maleBuyer2: userById('usr_m_buyer2'),
      femaleBuyer1: userById('usr_f_buyer1'),
      maleListings: availableMale(),
      femaleListings: availableFemale(),
    }),
    createListing: (actor, idx) =>
      wrapBackendCall(() =>
        listingSvc.createListing(actor, {
          itemName: `Parity Gear ${idx}`,
          description: 'Academic engineering equipment for parity contract verification.',
          mode: 'Sell',
          price: 150,
          originalPrice: 400,
          usage: '1 Semester',
          meetUpSpot: 'Library',
          meetUpTime: '01:00 PM - 02:00 PM',
          photoDataUrl: '',
          hallTicketNo: actor.hallTicketNo || '22711A0501',
        })
      ),
    getRawListing: (id) => repo.snapshot().indexes.listingsById.get(id),
    getListingById: (actor, listingId) =>
      wrapBackendCall(() => listingSvc.getListingById({ actor, listingId, adminVerified: false })),
    requestItem: (actor, listingId) =>
      wrapBackendCall(() =>
        queueSvc.requestItem(actor, { listingId, verificationId: actor.regId })
      ),
    acceptRequest: (actor, listingId, requestId) =>
      wrapBackendCall(() => queueSvc.acceptRequest(actor, { listingId, requestId })),
    submitInspection: (actor, listingId, checks) =>
      wrapBackendCall(() => queueSvc.submitInspection(actor, { listingId, ...checks })),
    sendOtp: (actor, listingId) => wrapBackendCall(() => queueSvc.sendOtp(actor, { listingId })),
    verifyOtp: (actor, listingId, otp) =>
      wrapBackendCall(() => queueSvc.verifyOtp(actor, { listingId, otp }, '127.0.0.1')),
    advancePast48hAndSweep: async () => {
      nowMs += FORTY_NINE_HOURS_MS;
      return sweeper.runSweep(nowMs);
    },
  };
}

async function createLocalDriver() {
  window.localStorage.clear();
  resetDbToSeed(true);
  const snap = () => readDb();
  const findUser = (id) => snap().users.find((usr) => usr.id === id);
  return {
    getFixtures: () => ({
      maleSeller: findUser('usr_m_seller'),
      maleBuyer1: findUser('usr_m_buyer1'),
      maleBuyer2: findUser('usr_m_buyer2'),
      femaleBuyer1: findUser('usr_f_buyer1'),
      maleListings: snap().listings.filter(
        (item) => item.sellerGender === 'Male' && item.status === 'Available'
      ),
      femaleListings: snap().listings.filter(
        (item) => item.sellerGender === 'Female' && item.status === 'Available'
      ),
    }),
    createListing: (actor, idx) =>
      listingLocal.createListing(actor.id, {
        sellerRegId: actor.regId,
        sellerName: actor.fullName,
        sellerPhone: actor.phone,
        sellerBlock: actor.block,
        sellerClassNo: actor.classNo,
        sellerSection: actor.section,
        itemName: `Parity Gear ${idx}`,
        description: 'Academic engineering equipment for parity contract verification.',
        mode: 'Sell',
        price: 150,
        originalPrice: 400,
        usage: '1 Semester',
        meetUpSpot: 'Library',
        meetUpTime: '01:00 PM - 02:00 PM',
        photoDataUrl: '',
        hallTicketNo: actor.hallTicketNo || '22711A0501',
      }),
    getRawListing: (id) => snap().listings.find((item) => item.id === id),
    getListingById: (actor, listingId) => listingLocal.getListingById(actor.id, listingId),
    requestItem: (actor, listingId) =>
      queueLocal.requestItem(actor.id, { listingId, verificationId: actor.regId }),
    acceptRequest: (actor, listingId, requestId) =>
      queueLocal.acceptRequest(actor.id, { listingId, requestId }),
    submitInspection: (actor, listingId, checks) =>
      queueLocal.submitInspection(actor.id, { listingId, ...checks }),
    sendOtp: (actor, listingId) => queueLocal.sendOtp(actor.id, { listingId }),
    verifyOtp: (actor, listingId, otp) => queueLocal.verifyOtp(actor.id, { listingId, otp }),
    advancePast48hAndSweep: async () => {
      const res = await queueLocal.runLockTimeoutSweep({ nowMs: Date.now() + FORTY_NINE_HOURS_MS });
      return res.data;
    },
  };
}

const ADAPTER_FACTORIES = [
  ['backend-in-memory', createBackendDriver],
  ['frontend-local', createLocalDriver],
];

async function runMaxTwoSlotsParity(driver) {
  const { maleSeller, maleBuyer1 } = driver.getFixtures();
  const l1 = await driver.createListing(maleSeller, 1);
  const l2 = await driver.createListing(maleSeller, 2);
  const l3 = await driver.createListing(maleSeller, 3);
  expect(l1.ok && l2.ok && l3.ok).toBe(true);
  // Seed already gives maleBuyer1 1 active slot (req_m_1), or if clean, let's fill cleanly
  const firstJoin = await driver.requestItem(maleBuyer1, l1.data.listing.id);
  expect(firstJoin.ok).toBe(true);
  const secondJoin = await driver.requestItem(maleBuyer1, l2.data.listing.id);
  expect(secondJoin.ok).toBe(false);
  expect(secondJoin.error).toMatch(/Maximum 2 active/i);
}

async function runFifoHeadOnlyParity(driver) {
  const { maleSeller, maleBuyer1, maleBuyer2, maleListings } = driver.getFixtures();
  const target = maleListings.find((item) => item.sellerId === maleSeller.id);
  const r1 = await driver.requestItem(maleBuyer1, target.id);
  const r2 = await driver.requestItem(maleBuyer2, target.id);
  expect(r1.ok && r2.ok).toBe(true);

  const outOfOrder = await driver.acceptRequest(maleSeller, target.id, r2.data.request.id);
  expect(outOfOrder.ok).toBe(false);
  expect(outOfOrder.error).toMatch(/FIFO/i);

  const headAccept = await driver.acceptRequest(maleSeller, target.id, r1.data.request.id);
  expect(headAccept.ok).toBe(true);
  expect(headAccept.data.listing.status).toBe('Fixed/Locked');
  expect(driver.getRawListing(target.id).lockExpiresAt).toBeTruthy();
}

async function runGenderIsolationParity(driver) {
  const { femaleBuyer1, maleListings, femaleListings, maleBuyer1 } = driver.getFixtures();
  const crossReq = await driver.requestItem(femaleBuyer1, maleListings[0].id);
  expect(crossReq.ok).toBe(false);
  expect(crossReq.error).toMatch(/Gender portal/i);

  const crossDetail = await driver.getListingById(maleBuyer1, femaleListings[0].id);
  expect(crossDetail.ok).toBe(false);
  expect(crossDetail.error).toMatch(/Female portal|Gender portal/i);
}

async function runBuyerOnlyInspectionParity(driver) {
  const { maleSeller, maleBuyer1, maleBuyer2, maleListings } = driver.getFixtures();
  const target = maleListings.find((item) => item.sellerId === maleSeller.id);
  const r1 = await driver.requestItem(maleBuyer1, target.id);
  await driver.requestItem(maleBuyer2, target.id);
  await driver.acceptRequest(maleSeller, target.id, r1.data.request.id);

  const checks = { matchesPhoto: true, working: true, noDamage: true };
  const sellerAttempt = await driver.submitInspection(maleSeller, target.id, checks);
  expect(sellerAttempt.ok).toBe(false);
  expect(sellerAttempt.error).toMatch(/locked #1 buyer/i);

  const nonLockedAttempt = await driver.submitInspection(maleBuyer2, target.id, checks);
  expect(nonLockedAttempt.ok).toBe(false);

  const lockedBuyerConfirm = await driver.submitInspection(maleBuyer1, target.id, checks);
  expect(lockedBuyerConfirm.ok).toBe(true);
  expect(lockedBuyerConfirm.data.bothConfirmed).toBe(true);
}

async function runThreeStrikeOtpAndPromoteParity(driver) {
  const { maleSeller, maleBuyer1, maleBuyer2, maleListings } = driver.getFixtures();
  const target = maleListings.find((item) => item.sellerId === maleSeller.id);
  const r1 = await driver.requestItem(maleBuyer1, target.id);
  await driver.requestItem(maleBuyer2, target.id);
  await driver.acceptRequest(maleSeller, target.id, r1.data.request.id);
  await driver.submitInspection(maleBuyer1, target.id, {
    matchesPhoto: true,
    working: true,
    noDamage: true,
  });
  await driver.sendOtp(maleSeller, target.id);

  const activeOtp = driver.getRawListing(target.id).otpCode;
  const wrongOtp = activeOtp === '0000' ? '9999' : '0000';
  expect((await driver.verifyOtp(maleSeller, target.id, wrongOtp)).ok).toBe(false);
  expect((await driver.verifyOtp(maleSeller, target.id, wrongOtp)).ok).toBe(false);

  const thirdAttempt = await driver.verifyOtp(maleSeller, target.id, wrongOtp);
  expect(thirdAttempt.ok).toBe(true);
  expect(thirdAttempt.data.outcome).toBe('blocked_and_reassigned');
  expect(thirdAttempt.data.blockedUntil).toBeTruthy();

  const updated = driver.getRawListing(target.id);
  expect(updated.status).toBe('Fixed/Locked');
  expect(updated.lockedBuyerId).toBe(maleBuyer2.id);

  const otherListing = maleListings.find((item) => item.id !== target.id);
  const blockedBuyerRetry = await driver.requestItem(maleBuyer1, otherListing.id);
  expect(blockedBuyerRetry.ok).toBe(false);
  expect(blockedBuyerRetry.error).toMatch(/blocked/i);
}

async function runFortyEightHourExpiryParity(driver) {
  const { maleSeller, maleBuyer1, maleBuyer2, maleListings } = driver.getFixtures();
  const target = maleListings.find((item) => item.sellerId === maleSeller.id);
  const r1 = await driver.requestItem(maleBuyer1, target.id);
  await driver.requestItem(maleBuyer2, target.id);
  await driver.acceptRequest(maleSeller, target.id, r1.data.request.id);

  const sweepOut = await driver.advancePast48hAndSweep();
  expect(Boolean(sweepOut.released)).toBe(true);
  const updated = driver.getRawListing(target.id);
  expect(updated.status).toBe('Fixed/Locked');
  expect(updated.lockedBuyerId).toBe(maleBuyer2.id);
  expect(updated.lockExpiresAt).toBeTruthy();
}

const PARITY_SCENARIOS = [
  ['enforces max 2 active buyer request slots', runMaxTwoSlotsParity],
  ['enforces FIFO queue head-only seller accept', runFifoHeadOnlyParity],
  ['rejects cross-gender listing reads and queue joins', runGenderIsolationParity],
  ['enforces locked buyer-only inspection confirmation', runBuyerOnlyInspectionParity],
  ['enforces 3-strike OTP 7-day lockout and promotes #2 buyer', runThreeStrikeOtpAndPromoteParity],
  [
    'releases expired 48h lock to #2 buyer with refreshed lockExpiresAt',
    runFortyEightHourExpiryParity,
  ],
];

describe.each(ADAPTER_FACTORIES)('Q2 Domain Rule Parity (%s)', (_label, createDriver) => {
  it.each(PARITY_SCENARIOS)('%s', async (_scenarioName, runScenario) => {
    const driver = await createDriver();
    await runScenario(driver);
  });
});
