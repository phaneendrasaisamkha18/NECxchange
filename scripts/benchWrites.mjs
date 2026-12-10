/**
 * @file Write-path micro-benchmarks for create, queue join, accept, cancel, and OTP verify at 10k/5k scale.
 * @description Computes exact p95 latency per write operation cleanly under ESLint function limits.
 * @module @necxchange/scripts/benchWrites
 */

import { performance } from 'node:perf_hooks';

const WRITE_ITERATIONS = 10;
const P95_QUANTILE = 0.95;
const RESALE_PRICE = 220;
const ORIGINAL_PRICE = 500;
const ONE_DAY_MS = 86400000;
const BUYER_POOL_START = 100;

function computeP95(samples) {
  const sorted = [...samples].sort((first, second) => first - second);
  const idx = Math.max(0, Math.ceil(sorted.length * P95_QUANTILE) - 1);
  return sorted.at(idx) || 0;
}

async function timeIterations(count, runFn) {
  const timings = [];
  for (let idx = 0; idx < count; idx += 1) {
    const start = performance.now();
    await runFn(idx);
    timings.push(performance.now() - start);
  }
  return computeP95(timings);
}

function buildCreateInput(idx) {
  return {
    itemName: `Bench Write Item ${idx}`,
    description: 'Benchmarked academic calculator for engineering exams.',
    mode: 'Sell',
    price: RESALE_PRICE,
    originalPrice: ORIGINAL_PRICE,
    usage: '1 Year',
    meetUpSpot: 'Library',
    meetUpTime: '12:45 PM - 01:15 PM',
    photoDataUrl: '',
    hallTicketNo: '23711A0000',
  };
}

function prepareListingForOtp(repo, listingId, clock) {
  return repo.mutate(({ indexes }) => {
    const target = indexes.listingsById.get(listingId);
    const nowIso = clock.nowIso();
    target.inspection = {
      seller: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: nowIso },
      buyer: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: nowIso },
    };
    target.otpCode = '4829';
    target.otpExpiresAt = new Date(clock.nowMs() + ONE_DAY_MS).toISOString();
    target.otpAttempts = 0;
  });
}

function createIterActors(repo, idx) {
  const { indexes } = repo.snapshot();
  const seller = indexes.usersById.get('usr_bench_0');
  const buyer = indexes.usersById.get(`usr_bench_${BUYER_POOL_START + idx * 2}`);
  return { seller, buyer };
}

async function measureLifecycleWrites({ repo, queueSvc, createdIds, requestIds, clock }) {
  const acceptP95 = await timeIterations(WRITE_ITERATIONS, async (idx) => {
    const { seller } = createIterActors(repo, idx);
    await queueSvc.acceptRequest(seller, {
      listingId: createdIds.at(idx),
      requestId: requestIds.at(idx),
    });
  });

  const halfCount = WRITE_ITERATIONS / 2;
  const cancelP95 = await timeIterations(halfCount, async (idx) => {
    const { buyer } = createIterActors(repo, idx);
    await queueSvc.cancelRequest(buyer, {
      listingId: createdIds.at(idx),
      requestId: requestIds.at(idx),
    });
  });

  for (let idx = 0; idx < halfCount; idx += 1) {
    await prepareListingForOtp(repo, createdIds.at(halfCount + idx), clock);
  }
  const verifyOtpP95 = await timeIterations(halfCount, async (idx) => {
    const targetIdx = halfCount + idx;
    const { seller } = createIterActors(repo, targetIdx);
    await queueSvc.verifyOtp(
      seller,
      { listingId: createdIds.at(targetIdx), otp: '4829' },
      '127.0.0.1'
    );
  });

  return { acceptP95, cancelP95, verifyOtpP95 };
}

/**
 * Run create, queue join, accept, cancel, and OTP verify write benchmarks and return per-op p95 (ms).
 *
 * @param {{ repo: object, listingSvc: object, queueSvc: object, clock: object }} deps - Benchmark dependencies.
 * @returns {Promise<{ createP95: number, joinP95: number, acceptP95: number, cancelP95: number, verifyOtpP95: number }>} Write p95 metrics.
 */
export async function measureWriteBenchmarks({ repo, listingSvc, queueSvc, clock }) {
  const createdIds = [];
  const createP95 = await timeIterations(WRITE_ITERATIONS, async (idx) => {
    const { seller } = createIterActors(repo, idx);
    const out = await listingSvc.createListing(seller, buildCreateInput(idx));
    createdIds.push(out.listing.id);
  });

  const requestIds = [];
  const joinP95 = await timeIterations(WRITE_ITERATIONS, async (idx) => {
    const { buyer } = createIterActors(repo, idx);
    const res = await queueSvc.requestItem(buyer, {
      listingId: createdIds.at(idx),
      verificationId: buyer.regId,
    });
    requestIds.push(res.request.id);
  });

  const lifecycle = await measureLifecycleWrites({ repo, queueSvc, createdIds, requestIds, clock });
  return { createP95, joinP95, ...lifecycle };
}
