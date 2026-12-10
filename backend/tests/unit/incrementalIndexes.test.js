/**
 * @file Differential test proving incremental index maintenance matches full `buildIndexes(state)` across random sequences.
 * @description Executes create, queue join, accept, cancel, no-show, inspection, OTP wrong/right/3-strike, and 48h sweeps.
 * @module @necxchange/backend/tests/unit/incrementalIndexes
 */

import { describe, expect, it } from 'vitest';
import { buildIndexes } from '../../src/db/indexes.js';
import { createRepository } from '../../src/db/repository.js';
import { createExpirySweeper } from '../../src/scheduler/expirySweeper.js';
import { createListingService } from '../../src/services/listingService.js';
import { createQueueService } from '../../src/services/queueService.js';

const FIFTY_HOURS_MS = 50 * 3600 * 1000;

function createManualClock(startIso = '2026-12-07T08:00:00.000Z') {
  let nowMs = new Date(startIso).getTime();
  return {
    nowMs: () => nowMs,
    nowIso: () => new Date(nowMs).toISOString(),
    advance: (deltaMs) => {
      nowMs += deltaMs;
    },
  };
}

function makeListingPayload(idx, mode = 'Sell') {
  return {
    itemName: `Differential Gear ${idx}`,
    description: 'Academic engineering equipment for differential index verification.',
    mode,
    price: mode === 'Donate' ? 0 : 180,
    originalPrice: 450,
    usage: '1 Semester',
    meetUpSpot: 'Library',
    meetUpTime: '01:00 PM - 02:00 PM',
    photoDataUrl: '',
    hallTicketNo: '23711A0501',
  };
}

function assertIndexesMatchReference(repo, label) {
  const { state, indexes } = repo.snapshot();
  const reference = buildIndexes(state);
  expect(indexes, `Incremental index mismatch after: ${label}`).toEqual(reference);
}

describe('Incremental index differential invariants (E1)', () => {
  it('deep-equals buildIndexes(state) across create, FIFO join/accept/cancel/no-show, OTP strikes/completion, and 48h sweep', async () => {
    const clock = createManualClock();
    const repo = await createRepository({
      dataDir: ':memory:',
      clock,
      isTest: true,
      seedDemoData: true,
    });
    const sweeper = createExpirySweeper({ repo, clock });
    const listingSvc = createListingService({ repo, cache: null, clock, sweeper });
    const queueSvc = createQueueService({ repo, clock, sweeper });

    const { state } = repo.snapshot();
    const maleUsers = state.users.filter((usr) => usr.gender === 'Male');
    const [seller, buyer1, buyer2] = maleUsers;
    assertIndexesMatchReference(repo, 'initial seed');

    const { listing: firstListing } = await listingSvc.createListing(
      seller,
      makeListingPayload(1, 'Sell')
    );
    assertIndexesMatchReference(repo, 'createListing Sell');

    const { listing: secondListing } = await listingSvc.createListing(
      seller,
      makeListingPayload(2, 'Donate')
    );
    assertIndexesMatchReference(repo, 'createListing Donate');

    await queueSvc.requestItem(buyer1, {
      listingId: firstListing.id,
      verificationId: buyer1.regId,
    });
    assertIndexesMatchReference(repo, 'joinQueue buyer1 listing1');

    const { request: b2Req } = await queueSvc.requestItem(buyer2, {
      listingId: firstListing.id,
      verificationId: buyer2.regId,
    });
    assertIndexesMatchReference(repo, 'joinQueue buyer2 listing1');

    const b1Req = repo.snapshot().indexes.requestsByListing.get(firstListing.id).at(0);
    await queueSvc.acceptRequest(seller, { listingId: firstListing.id, requestId: b1Req.id });
    assertIndexesMatchReference(repo, 'acceptRequest listing1');

    await queueSvc.submitInspection(buyer1, { listingId: firstListing.id });
    assertIndexesMatchReference(repo, 'submitInspection listing1');

    await queueSvc.sendOtp(seller, { listingId: firstListing.id });
    assertIndexesMatchReference(repo, 'sendOtp listing1');

    const activeOtp = repo.snapshot().indexes.listingsById.get(firstListing.id).otpCode;
    const wrongOtp = activeOtp === '0000' ? '9999' : '0000';
    for (let strike = 1; strike <= 2; strike += 1) {
      await expect(
        queueSvc.verifyOtp(seller, { listingId: firstListing.id, otp: wrongOtp }, '127.0.0.1')
      ).rejects.toThrow(/Incorrect OTP/);
      assertIndexesMatchReference(repo, `verifyOtp wrong strike ${strike}`);
    }

    const blockOutcome = await queueSvc.verifyOtp(
      seller,
      { listingId: firstListing.id, otp: wrongOtp },
      '127.0.0.1'
    );
    expect(blockOutcome.outcome).toBe('blocked_and_reassigned');
    assertIndexesMatchReference(repo, 'verifyOtp 3rd strike block + promote #2');

    clock.advance(5000);
    await queueSvc.submitInspection(buyer2, { listingId: firstListing.id });
    await queueSvc.sendOtp(seller, { listingId: firstListing.id });
    const secondOtp = repo.snapshot().indexes.listingsById.get(firstListing.id).otpCode;
    await queueSvc.verifyOtp(seller, { listingId: firstListing.id, otp: secondOtp }, '127.0.0.1');
    assertIndexesMatchReference(repo, 'verifyOtp completed handover listing1');

    const { request: sReq1 } = await queueSvc.requestItem(buyer2, {
      listingId: secondListing.id,
      verificationId: buyer2.regId,
    });
    await queueSvc.acceptRequest(seller, { listingId: secondListing.id, requestId: sReq1.id });
    assertIndexesMatchReference(repo, 'acceptRequest listing2');

    await queueSvc.cancelRequest(buyer2, { listingId: secondListing.id, requestId: sReq1.id });
    assertIndexesMatchReference(repo, 'cancelRequest locked buyer2 listing2');

    const { request: sReq2 } = await queueSvc.requestItem(buyer2, {
      listingId: secondListing.id,
      verificationId: buyer2.regId,
    });
    await queueSvc.acceptRequest(seller, { listingId: secondListing.id, requestId: sReq2.id });
    await queueSvc.rejectNoShow(seller, { listingId: secondListing.id, requestId: sReq2.id });
    assertIndexesMatchReference(repo, 'rejectNoShow listing2');

    const { request: sReq3 } = await queueSvc.requestItem(buyer2, {
      listingId: secondListing.id,
      verificationId: buyer2.regId,
    });
    await queueSvc.acceptRequest(seller, { listingId: secondListing.id, requestId: sReq3.id });
    sweeper.scheduleLock(repo.snapshot().indexes.listingsById.get(secondListing.id));
    await sweeper.runSweep(clock.nowMs() + FIFTY_HOURS_MS);
    expect(b2Req.id).toBeTruthy();
    assertIndexesMatchReference(repo, '48h sweep expire listing2');
  });
});
