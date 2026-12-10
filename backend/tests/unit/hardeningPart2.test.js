/**
 * @file Part 2 unit tests for A1 allow-list serializers, A3 key-injection guards, and A6 recursive log redaction.
 * @module @necxchange/backend/tests/unit/hardeningPart2
 */

import { createListingSchema } from '@necxchange/shared';
import { describe, expect, it, vi } from 'vitest';
import { createLruTtlCache } from '../../src/cache/lruTtlCache.js';
import { createIdempotencyMiddleware } from '../../src/middleware/idempotency.js';
import { sanitizeListingForViewer, sanitizeUser } from '../../src/services/serializers.js';
import { createClock } from '../../src/utils/clock.js';
import { createLogger, redactLogFields } from '../../src/utils/logger.js';
import { escapeRegExp, hasUnsafeObjectKeys } from '../../src/utils/sanitize.js';

describe('Part 2 backend hardening unit contracts (A1, A3, A6, A8)', () => {
  it('enforces strict A1 allow-lists across user and listing audiences', () => {
    const rawUser = {
      id: 'usr_1',
      regId: '22NEC0000501',
      phone: '9848012345',
      passkeyHash: '$2a$10$secret',
      fullName: 'Karthik Reddy',
      gender: 'Male',
      year: '3rd',
      branch: 'CSE',
      block: 'A-Block',
      classNo: '301',
      section: 'A',
      hallTicketNo: '22711A0501',
      hallTicketLocked: true,
      _id: 'mongo_internal_oid',
      __v: 7,
      internalLockout: { failures: 4 },
      createdAt: '2026-12-07T08:00:00.000Z',
    };
    const safeUser = sanitizeUser(rawUser);
    expect(safeUser.passkeyHash).toBeUndefined();
    expect(safeUser._id).toBeUndefined();
    expect(safeUser.__v).toBeUndefined();
    expect(safeUser.internalLockout).toBeUndefined();
    expect(safeUser.regId).toBe('22NEC0000501');
    expect(Object.keys(safeUser).sort()).toEqual([
      'block',
      'branch',
      'classNo',
      'createdAt',
      'fullName',
      'gender',
      'hallTicketLocked',
      'hallTicketNo',
      'id',
      'phone',
      'regId',
      'requestBlockedUntil',
      'section',
      'suspendedUntil',
      'year',
    ]);

    const rawListing = {
      id: 'lst_1',
      sellerId: 'usr_1',
      sellerRegId: '22NEC0000501',
      sellerName: 'Karthik Reddy',
      sellerGender: 'Male',
      sellerYear: '3rd',
      sellerBranch: 'CSE',
      sellerBlock: 'A-Block',
      sellerClassNo: '301',
      sellerSection: 'A',
      sellerPhone: '9848012345',
      itemName: 'Mini Drafter',
      category: 'drafter',
      description: 'Clean drawing gear',
      originalPrice: 600,
      price: 250,
      mode: 'Sell',
      usage: '1 Year',
      meetUpSpot: 'Library',
      meetUpTime: '12:45 PM - 01:15 PM',
      status: 'Fixed/Locked',
      lockedRequestId: 'req_1',
      lockedBuyerId: 'usr_buyer',
      otpCode: '4829',
      otpAttempts: 1,
      otpExpiresAt: '2026-12-07T09:00:00.000Z',
      _id: 'mongo_lst_id',
      __v: 2,
      createdAt: '2026-12-07T08:00:00.000Z',
    };

    const publicView = sanitizeListingForViewer(rawListing, 'usr_other', false);
    expect(publicView._id).toBeUndefined();
    expect(publicView.__v).toBeUndefined();
    expect(publicView.sellerPhone).toBeNull();
    expect(publicView.meetUpSpot).toBeNull();
    expect(publicView.otpCode).toBeNull();
    expect(publicView.sellerRegId).toBeUndefined();

    const sellerView = sanitizeListingForViewer(rawListing, 'usr_1', false);
    expect(sellerView.otpCode).toBeNull();
    expect(sellerView.otpAttempts).toBe(1);
    expect(sellerView.meetUpSpot).toBe('Library');

    const preInspectBuyer = sanitizeListingForViewer(rawListing, 'usr_buyer', false);
    expect(preInspectBuyer.otpCode).toBeNull();

    const inspectedListing = {
      ...rawListing,
      inspection: {
        seller: { matchesPhoto: false, working: false, noDamage: false, confirmedAt: null },
        buyer: {
          matchesPhoto: true,
          working: true,
          noDamage: true,
          confirmedAt: '2026-12-07T08:30:00.000Z',
        },
      },
    };
    const buyerView = sanitizeListingForViewer(inspectedListing, 'usr_buyer', false);
    expect(buyerView.otpCode).toBe('4829');
    expect(buyerView.sellerPhone).toBe('9848012345');

    const adminView = sanitizeListingForViewer(rawListing, null, true);
    expect(adminView.otpCode).toBeNull();
    expect(adminView.sellerRegId).toBe('22NEC0000501');

    const expectedPublicWireKeys = [
      'category',
      'completedAt',
      'createdAt',
      'description',
      'id',
      'inspection',
      'itemName',
      'lockExpiresAt',
      'lockedAt',
      'lockedBuyerId',
      'lockedRequestId',
      'meetUpSpot',
      'meetUpTime',
      'mode',
      'originalPrice',
      'otpCode',
      'otpExpiresAt',
      'otpPending',
      'photoDataUrl',
      'price',
      'sellerBlock',
      'sellerBranch',
      'sellerClassNo',
      'sellerGender',
      'sellerId',
      'sellerName',
      'sellerPhone',
      'sellerSection',
      'sellerYear',
      'status',
      'usage',
    ];
    const wireKeys = (view) => Object.keys(JSON.parse(JSON.stringify(view))).sort();
    expect(wireKeys(publicView)).toEqual(expectedPublicWireKeys);
    expect(wireKeys(buyerView)).toEqual(expectedPublicWireKeys);
    expect(wireKeys(sellerView)).toEqual(
      [...expectedPublicWireKeys, 'otpAttempts', 'sellerRegId'].sort()
    );
    expect(wireKeys(adminView)).toEqual([...expectedPublicWireKeys, 'sellerRegId'].sort());
  });

  it('detects NoSQL operator keys, dot keys, and __proto__ while preserving safe regex searches (A3)', () => {
    expect(hasUnsafeObjectKeys({ regId: { $ne: '' } })).toBe(true);
    expect(hasUnsafeObjectKeys({ 'user.role': 'admin' })).toBe(true);
    expect(hasUnsafeObjectKeys(JSON.parse('{"__proto__":{"isAdmin":true}}'))).toBe(true);
    expect(hasUnsafeObjectKeys({ constructor: {} })).toBe(true);
    expect(hasUnsafeObjectKeys([{ nested: { prototype: {} } }])).toBe(true);
    expect(hasUnsafeObjectKeys({ regId: '22NEC0000501', count: 2 })).toBe(false);
    expect(escapeRegExp('casio (fx-991)+')).toBe('casio \\(fx-991\\)\\+');
  });

  it('recursively redacts key segments, Errors, circular graphs, Mongo URIs, and JWTs without false positives (A6)', () => {
    const circular = { security: 'enabled', during: 'handover', apiKey: 'raw-key-123' };
    circular.self = circular;
    const sampleJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c3JfMSJ9.signaturepart';
    const err = new Error(
      `Mongo failed on mongodb+srv://necadmin:SuperSecret@cluster0.mongodb.net/necxchange Bearer ${sampleJwt}`
    );

    const clean = redactLogFields({
      circular,
      err,
      nested: {
        ...JSON.parse('{"otp_code":"4829"}'),
        passkeyHash: 'hash99',
        'x-admin-token': sampleJwt,
        mongoUri: 'mongodb://u:p@host/db',
      },
    });

    expect(clean.circular.security).toBe('enabled');
    expect(clean.circular.during).toBe('handover');
    expect(clean.circular.apiKey).toBe('[REDACTED]');
    expect(clean.circular.self).toBe('[Circular]');
    expect(clean.err.message).not.toContain('SuperSecret');
    expect(clean.err.message).not.toContain(sampleJwt);
    expect(Reflect.get(clean.nested, 'otp_code')).toBe('[REDACTED]');
    expect(clean.nested.passkeyHash).toBe('[REDACTED]');
    expect(clean.nested['x-admin-token']).toBe('[REDACTED]');
    expect(clean.nested.mongoUri).toBe('[REDACTED]');

    const logger = createLogger({ silent: true });
    expect(() => logger.info('test_msg', { passkey: 'secret' })).not.toThrow();

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    try {
      const liveLogger = createLogger({ silent: false });
      liveLogger.info('audit_event', {
        otp: '9912',
        pin: '4821',
        token: sampleJwt,
        mongoUri: 'mongodb+srv://u:SentinelPass99@cluster0.mongodb.net/nec',
      });
      const serializedLog = String(logSpy.mock.calls[0]?.[0] || '');
      expect(serializedLog).not.toContain('9912');
      expect(serializedLog).not.toContain('4821');
      expect(serializedLog).not.toContain('SentinelPass99');
      expect(serializedLog).not.toContain(sampleJwt);
    } finally {
      logSpy.mockRestore();
    }
  });

  it('rejects phone numbers, emails, and URLs inside listing titles and descriptions (A8)', () => {
    const base = {
      itemName: 'Engineering Mini Drafter',
      description: 'Clean metal arm',
      mode: 'Donate',
      price: 0,
      usage: '1 Year',
      meetUpSpot: 'Library',
      meetUpTime: '12:45 PM - 01:15 PM',
    };
    expect(createListingSchema.safeParse(base).success).toBe(true);
    expect(
      createListingSchema.safeParse({ ...base, description: 'Call 9848012345 directly' }).success
    ).toBe(false);
    expect(
      createListingSchema.safeParse({ ...base, itemName: 'Drafter dm me@nec.edu.in' }).success
    ).toBe(false);
    expect(
      createListingSchema.safeParse({ ...base, description: 'See https://evil.example/item' })
        .success
    ).toBe(false);
  });

  it('returns 409 with Retry-After on concurrent in-flight Idempotency-Key duplicates (B3)', async () => {
    const cache = createLruTtlCache({ maxEntries: 32, defaultTtlMs: 60000 });
    const clock = createClock(new Date('2026-12-08T10:00:00.000Z').getTime());
    const middleware = createIdempotencyMiddleware({ cache, repo: null, clock });

    const req1 = {
      user: { id: 'usr_1' },
      baseUrl: '/api',
      path: '/reports',
      body: { reason: 'No-show' },
      get: () => '33333333-4444-4555-8666-777777777777',
    };
    const resHeaders = {};
    const res1 = {
      statusCode: 200,
      writableEnded: false,
      on: () => undefined,
      set: () => undefined,
      json: () => undefined,
    };
    const req2 = { ...req1 };
    const res2 = {
      statusCode: 200,
      body: null,
      set: (key, val) => {
        Object.assign(resHeaders, { [String(key).toLowerCase()]: val });
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };
    const next1 = vi.fn();
    const next2 = vi.fn();

    await middleware(req1, res1, next1);
    expect(next1).toHaveBeenCalledTimes(1);

    await middleware(req2, res2, next2);
    expect(next2).not.toHaveBeenCalled();
    expect(res2.statusCode).toBe(409);
    expect(res2.body.code).toBe('ERR_IDEMPOTENCY_IN_FLIGHT');
    expect(Number(resHeaders['retry-after'])).toBeGreaterThanOrEqual(1);
  });
});
