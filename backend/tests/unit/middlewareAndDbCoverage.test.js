/**
 * @file Comprehensive unit tests for middleware, scheduler, mongoAtomic primitives, and auth reset/roster flows.
 * @description Ensures Q1 coverage across securityHeaders, rateLimiters, idempotency, validate, requireAdmin, sweeper, heap, mongoAtomic, and authService.
 * @module @necxchange/backend/tests/unit/middlewareAndDbCoverage
 */

import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createLruTtlCache } from '../../src/cache/lruTtlCache.js';
import { loadEnv } from '../../src/config/env.js';
import {
  atomicAcquireListingLockMongo,
  atomicBulkExpireListingsMongo,
  atomicClaimBuyerSlotMongo,
  atomicReleaseBuyerSlotMongo,
  atomicVerifyHandoverOtpMongo,
  reconcileMongoBuyerCounters,
} from '../../src/db/mongoAtomic.js';
import { createRepository } from '../../src/db/repository.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { createIdempotencyMiddleware } from '../../src/middleware/idempotency.js';
import { createRateLimiters } from '../../src/middleware/rateLimiters.js';
import { createAdminGuard } from '../../src/middleware/requireAdmin.js';
import { apiSecurityHeaders } from '../../src/middleware/securityHeaders.js';
import {
  rejectUnsafePayloadMiddleware,
  validateParams,
  validateQuery,
} from '../../src/middleware/validate.js';
import { createExpirySweeper } from '../../src/scheduler/expirySweeper.js';
import { createMinHeap } from '../../src/scheduler/minHeap.js';
import { createAuthService } from '../../src/services/authService.js';
import { createClock } from '../../src/utils/clock.js';

function createMockRes() {
  const headers = new Map();
  const listeners = new Map();
  const res = {
    statusCode: 200,
    body: null,
    writableEnded: false,
    set: (name, value) => {
      headers.set(name.toLowerCase(), value);
      return res;
    },
    setHeader: (name, value) => {
      headers.set(name.toLowerCase(), value);
    },
    getHeader: (name) => headers.get(name.toLowerCase()),
    removeHeader: (name) => headers.delete(name.toLowerCase()),
    status: (code) => {
      res.statusCode = code;
      return res;
    },
    json: (payload) => {
      res.body = payload;
      res.writableEnded = true;
      return res;
    },
    send: (payload) => {
      res.body = payload;
      res.writableEnded = true;
      return res;
    },
    on: (ev, cb) => listeners.set(ev, cb),
    emit: (ev) => listeners.get(ev)?.(),
    headers,
  };
  return res;
}

describe('Middleware, DB atomic, scheduler, and auth reset coverage (Q1)', () => {
  it('applies security headers and strict no-store only on auth/admin/report routes', () => {
    const authRes = createMockRes();
    const statsRes = createMockRes();
    const nextAuth = vi.fn();
    const nextStats = vi.fn();

    apiSecurityHeaders({ path: '/api/auth/login' }, authRes, nextAuth);
    expect(authRes.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(authRes.headers.get('x-frame-options')).toBe('DENY');
    expect(authRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(authRes.headers.get('cache-control')).toBe('no-store');
    expect(nextAuth).toHaveBeenCalledTimes(1);

    apiSecurityHeaders({ path: '/api/stats' }, statsRes, nextStats);
    expect(statsRes.headers.get('strict-transport-security')).toContain('max-age=63072000');
    expect(statsRes.headers.get('cache-control')).toBeUndefined();
    expect(nextStats).toHaveBeenCalledTimes(1);
  });

  it('enforces rate limiter 429 handler with Retry-After when forceEnable=true', async () => {
    const env = loadEnv({ NODE_ENV: 'test', ADMIN_PIN: '9481' });
    const limiters = createRateLimiters({ env, forceEnable: true });
    let blockedRes = null;

    for (let idx = 0; idx < 22; idx += 1) {
      const req = {
        ip: '10.0.0.55',
        app: { get: () => false },
        headers: {},
        method: 'GET',
        url: '/api/auth/roster/23NEC0000101',
      };
      const res = createMockRes();
      let passedNext = false;
      await new Promise((resolve) => {
        res.send = (payload) => {
          res.body = payload;
          resolve();
          return res;
        };
        res.json = (payload) => {
          res.body = payload;
          resolve();
          return res;
        };
        limiters.rosterLookupLimiter(req, res, () => {
          passedNext = true;
          resolve();
        });
      });
      if (!passedNext) {
        blockedRes = res;
        break;
      }
    }
    expect(blockedRes?.statusCode).toBe(429);
    expect(blockedRes?.headers.get('retry-after')).toBeTruthy();
  });

  it('validates idempotency keys, replay, payload mismatch (422), in-flight (409), 5xx clear, and Mongo 11000', async () => {
    const clock = createClock(1_765_000_000_000);
    const cache = createLruTtlCache({ maxEntries: 50, defaultTtlMs: 60_000, clock });
    const insertOne = vi
      .fn()
      .mockResolvedValueOnce({ acknowledged: true })
      .mockResolvedValueOnce({ acknowledged: true })
      .mockRejectedValueOnce({ code: 11000 });
    const mockDb = {
      collection: () => ({
        findOne: vi.fn().mockResolvedValue(null),
        insertOne,
        replaceOne: vi.fn().mockResolvedValue({ acknowledged: true }),
        deleteOne: vi.fn().mockResolvedValue({ acknowledged: true }),
      }),
    };
    const mw = createIdempotencyMiddleware({
      cache,
      repo: { atomic: { getDb: () => mockDb } },
      clock,
    });

    const passthroughNext = vi.fn();
    await mw({ get: () => undefined, body: {} }, createMockRes(), passthroughNext);
    expect(passthroughNext).toHaveBeenCalledTimes(1);

    const invalidRes = createMockRes();
    await mw({ get: () => '   ', body: {} }, invalidRes, vi.fn());
    expect(invalidRes.statusCode).toBe(400);

    const req1 = {
      user: { id: 'u1' },
      baseUrl: '/api/listings',
      path: '/',
      body: { item: 'Casio' },
      get: () => 'key-1',
    };
    const res1 = createMockRes();
    const next1 = vi.fn();
    await mw(req1, res1, next1);
    expect(next1).toHaveBeenCalledTimes(1);

    const inFlightRes = createMockRes();
    await mw(req1, inFlightRes, vi.fn());
    expect(inFlightRes.statusCode).toBe(409);
    expect(inFlightRes.headers.get('retry-after')).toBeTruthy();

    res1.status(201).json({ ok: true, id: 'lst_1' });

    const mismatchRes = createMockRes();
    await mw({ ...req1, body: { item: 'Other' } }, mismatchRes, vi.fn());
    expect(mismatchRes.statusCode).toBe(422);

    const replayRes = createMockRes();
    await mw(req1, replayRes, vi.fn());
    expect(replayRes.statusCode).toBe(201);
    expect(replayRes.headers.get('idempotent-replay')).toBe('true');

    const failReq = { ...req1, get: () => 'key-mongo-dup' };
    const failRes = createMockRes();
    await mw(failReq, failRes, vi.fn());
    cache.clear();
    const dupRes = createMockRes();
    await mw(failReq, dupRes, vi.fn());
    expect(dupRes.statusCode).toBe(409);

    failRes.status(500).json({ ok: false });
    res1.emit('close');
  });

  it('rejects unsafe keys and validates query/params schemas in validate.js & requireAdmin.js', () => {
    const nextUnsafe = vi.fn();
    rejectUnsafePayloadMiddleware({ body: { $where: '1' }, query: {}, params: {} }, {}, nextUnsafe);
    expect(nextUnsafe.mock.calls[0][0].status).toBe(400);

    const nextClean = vi.fn();
    rejectUnsafePayloadMiddleware({ body: { title: 'Drafter' } }, {}, nextClean);
    expect(nextClean).toHaveBeenCalledWith();

    const qValidator = validateQuery(z.object({ limit: z.coerce.number().int().min(1) }).strict());
    const nextBadQ = vi.fn();
    qValidator({ query: { limit: 0 } }, {}, nextBadQ);
    expect(nextBadQ.mock.calls[0][0].status).toBe(400);

    const pValidator = validateParams(z.object({ id: z.string().min(3) }).strict());
    const reqOk = { params: { id: 'lst_1' } };
    const nextOkP = vi.fn();
    pValidator(reqOk, {}, nextOkP);
    expect(reqOk.validatedParams).toEqual({ id: 'lst_1' });

    const env = loadEnv({ NODE_ENV: 'test', ADMIN_PIN: '9481' });
    const guard = createAdminGuard({ env });
    const nextDenied = vi.fn();
    guard.requireAdmin({ headers: { 'x-admin-token': 'bad.jwt' } }, {}, nextDenied);
    expect(nextDenied.mock.calls[0][0].status).toBe(403);
    expect(guard.isAdminRequest({ headers: { 'x-admin-pin': '9481' } })).toBe(true);
  });

  it('covers minHeap empty/comparator edge cases and expirySweeper start/stop/catchUp', async () => {
    const emptyHeap = createMinHeap();
    expect(emptyHeap.peek()).toBeNull();
    expect(emptyHeap.pop()).toBeNull();
    emptyHeap.push({ id: 'x', expiresAtMs: 50 });
    emptyHeap.push({ id: 'y', expiresAtMs: 10 });
    emptyHeap.push({ id: 'z', expiresAtMs: 30 });
    expect(emptyHeap.pop().id).toBe('y');
    expect(emptyHeap.pop().id).toBe('z');
    expect(emptyHeap.pop().id).toBe('x');

    const clock = createClock(1_765_000_000_000);
    const repo = await createRepository({
      dataDir: ':memory:',
      clock,
      isTest: true,
      seedDemoData: true,
    });
    const sweeper = createExpirySweeper({ repo, clock, sweepIntervalMs: 50, jitterFn: () => 0 });
    expect(sweeper.heapSize()).toBeGreaterThanOrEqual(0);
    const catchUp = await sweeper.runCatchUpSweep();
    expect(catchUp.released).toBe(0);
    sweeper.start();
    sweeper.stop();
  });

  it('exercises mongoAtomic conditional filters and bulk expiration helpers', async () => {
    const bulkWrite = vi.fn().mockResolvedValue({ modifiedCount: 2 });
    const findOneAndUpdate = vi
      .fn()
      .mockResolvedValueOnce({ userId: 'u1', activeCount: 1 })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ userId: 'u1', activeCount: 0 })
      .mockResolvedValueOnce({ id: 'lst_1', status: 'Fixed/Locked' })
      .mockResolvedValueOnce({ id: 'lst_1', status: 'Sold' });
    const updateOne = vi.fn().mockResolvedValue({ acknowledged: true });
    const db = {
      collection: () => ({ bulkWrite, findOneAndUpdate, updateOne }),
    };

    await reconcileMongoBuyerCounters(db, [{ id: 'u1' }], [{ buyerId: 'u1', status: 'pending' }]);
    expect(bulkWrite).toHaveBeenCalledTimes(1);

    expect(await atomicClaimBuyerSlotMongo(db, 'u1', 2)).toBe(true);
    expect(await atomicClaimBuyerSlotMongo(db, 'u1', 2)).toBe(false);
    await atomicReleaseBuyerSlotMongo(db, 'u1');

    const locked = await atomicAcquireListingLockMongo(db, {
      listingId: 'lst_1',
      sellerId: 'u_s',
      lockFields: { status: 'Fixed/Locked' },
    });
    expect(locked.status).toBe('Fixed/Locked');

    const verified = await atomicVerifyHandoverOtpMongo(db, {
      listingId: 'lst_1',
      sellerId: 'u_s',
      lockOwnerId: 'u_b',
      otpCode: '4829',
      nowIso: '2026-12-07T08:00:00.000Z',
      finalStatus: 'Sold',
    });
    expect(verified.status).toBe('Sold');

    await atomicBulkExpireListingsMongo(
      db,
      [{ id: 'lst_1', fields: { status: 'Available' } }],
      '2026-12-09T08:00:00.000Z'
    );
    expect(bulkWrite).toHaveBeenCalledTimes(2);
    expect(await atomicVerifyHandoverOtpMongo(null, {})).toBeNull();
  });

  it('covers authService roster lookup, password reset OTP lifecycle, and admin unlock paths', async () => {
    const clock = createClock(1_765_000_000_000);
    const env = loadEnv({ NODE_ENV: 'test', ADMIN_PIN: '9481' });
    const repo = await createRepository({
      dataDir: ':memory:',
      clock,
      isTest: true,
      seedDemoData: true,
    });
    const authMiddleware = createAuthMiddleware({ env, repo, clock });
    const adminGuard = createAdminGuard({ env, repo, clock });
    const authSvc = createAuthService({ repo, authMiddleware, adminGuard, clock, env });

    const firstRosterId = repo.snapshot().state.roster.at(0).regId;
    expect(authSvc.lookupRoster(` ${firstRosterId.toLowerCase()} `).entry.regId).toBe(
      firstRosterId
    );
    expect(authSvc.lookupRoster('99NEC9999999').entry).toBeNull();

    const target = repo.snapshot().state.users.at(0);
    await expect(
      authSvc.requestPasswordReset({ regId: target.regId, phone: '9000000000' })
    ).rejects.toThrow(/No student record/);

    const reqReset = await authSvc.requestPasswordReset({
      regId: target.regId,
      phone: target.phone,
    });
    expect(reqReset.sent).toBe(true);
    expect(reqReset.demoOtp).toMatch(/^\d{4}$/);

    await expect(
      authSvc.verifyPasswordResetOtp(
        { regId: target.regId, otp: reqReset.demoOtp === '0000' ? '9999' : '0000' },
        '127.0.0.1'
      )
    ).rejects.toThrow(/Invalid reset OTP/);

    const verified = await authSvc.verifyPasswordResetOtp(
      { regId: target.regId, otp: reqReset.demoOtp },
      '127.0.0.1'
    );
    expect(verified.verified).toBe(true);

    const completed = await authSvc.completePasswordReset(
      { regId: target.regId, otp: reqReset.demoOtp, newPasskey: 'NewPass2026' },
      '127.0.0.1'
    );
    expect(completed.reset).toBe(true);

    const loginRes = await authSvc.login(
      { regId: target.regId, passkey: 'NewPass2026' },
      '127.0.0.1'
    );
    expect(loginRes.token).toBeTruthy();

    clock.advanceMs(20 * 60 * 1000);
    const reqReset2 = await authSvc.requestPasswordReset({
      regId: target.regId,
      phone: target.phone,
    });
    clock.advanceMs(20 * 60 * 1000);
    await expect(
      authSvc.verifyPasswordResetOtp({ regId: target.regId, otp: reqReset2.demoOtp }, '127.0.0.2')
    ).rejects.toThrow(/expired/i);

    await expect(authSvc.unlockAdminPin('0000', '127.0.0.1')).rejects.toThrow(/Incorrect Faculty/);
    const unlocked = await authSvc.unlockAdminPin('9481', '127.0.0.1');
    expect(unlocked.adminToken).toBeTruthy();
  });
});
