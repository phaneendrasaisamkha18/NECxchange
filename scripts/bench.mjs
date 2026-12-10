/**
 * @file Micro-benchmark harness validating O(1) indexed browse queries and min-heap expiry sweeps under load.
 * @description Measures synthetic 5,000-user / 10,000-listing throughput against latency budgets.
 * @module @necxchange/scripts/bench
 */

import { performance } from 'node:perf_hooks';
import { createRepository } from '../backend/src/db/repository.js';
import { createExpirySweeper } from '../backend/src/scheduler/expirySweeper.js';
import { createListingService } from '../backend/src/services/listingService.js';
import { createQueueService } from '../backend/src/services/queueService.js';
import { measureWriteBenchmarks } from './benchWrites.mjs';

const BENCH_USERS = 5000;
const BENCH_LISTINGS = 10000;
const BENCH_ITERATIONS = 10;
const MAX_BROWSE_P95_MS = 150;
const MAX_SWEEP_MS = 50;
const ONE_DAY_MS = 86400000;
const REG_PAD_LEN = 7;
const PHONE_BASE = 700000000;
const PHONE_PAD_LEN = 9;
const HT_PAD_LEN = 4;
const DONATE_MOD = 3;
const RESALE_PRICE = 250;
const RETAIL_MRP = 600;
const P95_QUANTILE = 0.95;

function buildBenchUser(idx, nowIso) {
  const isEven = idx % 2 === 0;
  return {
    id: `usr_bench_${idx}`,
    regId: `25NEC${String(idx).padStart(REG_PAD_LEN, '0')}`,
    phone: `9${String(PHONE_BASE + idx).padStart(PHONE_PAD_LEN, '0')}`,
    passkeyHash: '$2a$04$benchmarkhashbenchmarkhashbenchmarkhash',
    fullName: `Bench Student ${idx}`,
    gender: isEven ? 'Male' : 'Female',
    year: '2nd',
    branch: 'CSE',
    block: 'A-Block',
    classNo: '201',
    section: 'A',
    hallTicketNo: `23711A${String(idx).padStart(HT_PAD_LEN, '0')}`,
    hallTicketLocked: true,
    requestBlockedUntil: null,
    suspendedUntil: null,
    createdAt: nowIso,
  };
}

const BENCH_LISTING_BASE = Object.freeze({
  sellerId: 'usr_bench_0',
  sellerRegId: '25NEC0000000',
  sellerName: 'Bench Student 0',
  sellerYear: '3rd',
  sellerBranch: 'CSE',
  sellerBlock: 'A-Block',
  sellerClassNo: '301',
  sellerSection: 'A',
  sellerPhone: '9700000000',
  usage: '1 semester',
  originalPrice: RETAIL_MRP,
  description: 'Benchmark item entry',
  photoDataUrl: '',
  meetUpSpot: 'Library',
  meetUpTime: '12:45 PM - 01:15 PM',
  status: 'Available',
  lockedRequestId: null,
  lockedBuyerId: null,
  lockedAt: null,
  otpPending: false,
  otpCode: null,
  otpExpiresAt: null,
  otpAttempts: 0,
  inspection: { seller: null, buyer: null },
  completedAt: null,
});

function buildBenchListing(idx, nowIso) {
  const isDonate = idx % DONATE_MOD === 0;
  return {
    ...BENCH_LISTING_BASE,
    id: `lst_bench_${idx}`,
    sellerGender: idx % 2 === 0 ? 'Male' : 'Female',
    category: idx % 2 === 0 ? 'drafter' : 'books',
    mode: isDonate ? 'Donate' : 'Sell',
    itemName: `Academic Gear Item ${idx}`,
    price: isDonate ? 0 : RESALE_PRICE,
    createdAt: nowIso,
  };
}

function seedLargeState(state, nowIso) {
  for (let idx = 0; idx < BENCH_USERS; idx += 1) {
    state.users.push(buildBenchUser(idx, nowIso));
  }
  for (let idx = 0; idx < BENCH_LISTINGS; idx += 1) {
    state.listings.push(buildBenchListing(idx, nowIso));
  }
}

async function measureBrowseP95(listingSvc) {
  const timings = [];
  const actor = { id: 'usr_bench_0', gender: 'Male', year: '2nd', branch: 'CSE' };
  const query = {
    actor,
    filters: { branch: 'CSE', mode: 'Donate', category: 'drafter' },
    adminVerified: false,
  };
  await listingSvc.getListings(query);
  for (let run = 0; run < BENCH_ITERATIONS; run += 1) {
    const start = performance.now();
    await listingSvc.getListings(query);
    timings.push(performance.now() - start);
  }
  timings.sort((first, second) => first - second);
  const p95Index = Math.max(0, Math.ceil(timings.length * P95_QUANTILE) - 1);
  return timings.at(p95Index) || 0;
}

async function runBenchmarks() {
  const baseMs = new Date('2026-12-07T08:00:00.000Z').getTime();
  const clock = { nowMs: () => baseMs, nowIso: () => new Date(baseMs).toISOString() };
  const repo = await createRepository({ dataDir: ':memory:', clock, isTest: true });
  await repo.mutate(({ state }) => seedLargeState(state, clock.nowIso()));

  const listingSvc = createListingService({ repo, cache: null, clock });
  const sweeper = createExpirySweeper({ repo, clock });
  const queueSvc = createQueueService({ repo, clock, sweeper });
  const browseP95Ms = await measureBrowseP95(listingSvc);
  const writes = await measureWriteBenchmarks({ repo, listingSvc, queueSvc, clock });

  const sweepStart = performance.now();
  await sweeper.runSweep(baseMs + ONE_DAY_MS);
  const sweepMs = performance.now() - sweepStart;

  process.stdout.write(
    `bench: 10,000 listings / 5,000 users -> browse p95=${browseP95Ms.toFixed(2)}ms, sweep=${sweepMs.toFixed(2)}ms | writes p95(ms): create=${writes.createP95.toFixed(2)}, join=${writes.joinP95.toFixed(2)}, accept=${writes.acceptP95.toFixed(2)}, cancel=${writes.cancelP95.toFixed(2)}, verifyOtp=${writes.verifyOtpP95.toFixed(2)}\n`
  );
  if (browseP95Ms > MAX_BROWSE_P95_MS || sweepMs > MAX_SWEEP_MS) {
    throw new Error('Performance benchmark threshold exceeded.');
  }
}

runBenchmarks();
