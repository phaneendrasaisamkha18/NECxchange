/**
 * @file Integration tests over NECxchange REST routes using Supertest and injected test clock.
 * @description Tests auth boundaries, roster upload, custom listing, inspection-before-OTP, 48h timeout, and moderation.
 * @module @necxchange/backend/tests/api/governanceApi
 */

import { LOCK_TIMEOUT_MS } from '@necxchange/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createClock } from '../../src/utils/clock.js';

const ADMIN_PIN = 'test-faculty-9481';

async function loginAs(app, regId) {
  const res = await request(app).post('/api/auth/login').send({ regId, passkey: 'nec123' });
  expect(res.status).toBe(200);
  return { token: res.body.data.token, user: res.body.data.user };
}

describe('NECxchange REST API security & governance flows', () => {
  const apps = [];

  async function spawnTestApp(opts = {}) {
    const clock = opts.clock || createClock(new Date('2026-12-07T08:00:00.000Z').getTime());
    const bundle = await createApp({
      rawEnv: {
        NODE_ENV: 'test',
        DATA_DIR: ':memory:',
        ADMIN_PIN,
        JWT_SECRET: 'test-only-32-character-jwt-secret-key!',
        CORS_ORIGIN: 'http://localhost:5173',
      },
      clock,
      silentLogger: true,
      startSweeper: false,
      forceRateLimits: Boolean(opts.forceRateLimits),
    });
    apps.push(bundle);
    return bundle;
  }

  afterEach(() => {
    while (apps.length > 0) {
      apps.pop().close();
    }
  });

  it('rejects unauthenticated access, strict-schema unknown keys, and cross-gender portal requests', async () => {
    const { app } = await spawnTestApp();

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.data.status).toBe('ok');

    const unauth = await request(app).post('/api/listings').send({ itemName: 'Mini Drafter' });
    expect(unauth.status).toBe(401);

    const female = await loginAs(app, '24NEC0004302');
    const badExtraField = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${female.token}`)
      .send({
        itemName: 'Oscilloscope Probe',
        mode: 'Donate',
        price: 0,
        usage: '1 Year',
        meetUpSpot: 'A-Block',
        meetUpTime: '12:45 PM - 01:15 PM',
        isAdmin: true,
      });
    expect(badExtraField.status).toBe(400);

    const crossPortal = await request(app)
      .post('/api/listings/lst_m_2/request')
      .set('Authorization', `Bearer ${female.token}`)
      .send({ verificationId: '24NEC0004302' });
    expect(crossPortal.status).toBe(403);
    expect(crossPortal.body.error).toMatch(/Gender portal restriction/i);
  });

  it('supports roster CSV upload, unrestricted custom listings, dual inspection, and OTP completion', async () => {
    const { app } = await spawnTestApp();

    const upload = await request(app)
      .post('/api/auth/roster')
      .set('x-admin-pin', ADMIN_PIN)
      .send({ csvText: '\uFEFFRegId,Gender,Year,Branch\r\n24NEC0008888,Male,1st,Civil\r\n' });
    expect(upload.status).toBe(200);

    const signup = await request(app).post('/api/auth/signup').send({
      regId: '24NEC0008888',
      phone: '9848099888',
      fullName: 'Ramesh Junior',
      passkey: 'pass123',
      block: 'A-Block',
      classNo: '101',
      section: 'A',
    });
    expect(signup.status).toBe(201);
    const buyerToken = signup.body.data.token;

    const seller = await loginAs(app, '22NEC0000501');
    const created = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({
        itemName: 'Arduino Mega + Ultrasonic Sensor Box',
        description: 'Zero-rupee ECE mini-project kit',
        mode: 'Donate',
        price: 0,
        originalPrice: 950,
        usage: '1 Year',
        meetUpSpot: 'Library',
        meetUpTime: '12:45 PM - 01:15 PM',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.listing.category).toBe('other');
    const listingId = created.body.data.listing.id;

    const joinRes = await request(app)
      .post(`/api/listings/${listingId}/request`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ verificationId: '24NEC0008888' });
    expect(joinRes.status).toBe(201);
    const reqId = joinRes.body.data.request.id;

    const acceptRes = await request(app)
      .post(`/api/listings/${listingId}/requests/${reqId}/accept`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({});
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.listing.status).toBe('Fixed/Locked');

    const sendOtp = await request(app)
      .post(`/api/listings/${listingId}/otp/send`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({});
    expect(sendOtp.status).toBe(200);

    // B3: OTP must stay hidden from buyer until buyer completes inspection
    const preInspectBuyerView = await request(app)
      .get(`/api/listings/${listingId}`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(preInspectBuyerView.body.data.listing.otpCode).toBeNull();

    // Must fail with 409 INSPECTION_PENDING before buyer inspection is complete
    const blockedOtp = await request(app)
      .post(`/api/listings/${listingId}/otp/verify`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ otp: '1234' });
    expect(blockedOtp.status).toBe(409);
    expect(blockedOtp.body.code).toBe('INSPECTION_PENDING');

    // Seller is rejected (403) when calling inspection endpoint
    const sellerInspectDenied = await request(app)
      .post(`/api/listings/${listingId}/inspection`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ matchesPhoto: true, working: true, noDamage: true });
    expect(sellerInspectDenied.status).toBe(403);

    // Locked buyer completes 3-point inspection (legacy seller payload flags safely ignored)
    const buyerInspectRes = await request(app)
      .post(`/api/listings/${listingId}/inspection`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        matchesPhoto: true,
        working: true,
        noDamage: true,
        seller: { working: false },
      });
    expect(buyerInspectRes.status).toBe(200);
    const otpCode = buyerInspectRes.body.data.listing.otpCode;
    expect(otpCode).toMatch(/^\d{4}$/);

    const verified = await request(app)
      .post(`/api/listings/${listingId}/otp/verify`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ otp: otpCode });
    expect(verified.status).toBe(200);
    expect(verified.body.data.listing.status).toBe('Donated');

    // B1: Donated/Sold listings are excluded from default Browse, but remain in History
    const browseRes = await request(app)
      .get('/api/listings')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(browseRes.body.data.listings.some((row) => row.id === listingId)).toBe(false);

    const historyRes = await request(app)
      .get('/api/history')
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(
      historyRes.body.data.completedPurchases.some((entry) => entry.listing.id === listingId)
    ).toBe(true);
  });

  it('auto-releases 48-hour locked listing via injected clock without penalty and logs audit', async () => {
    const clock = createClock(new Date('2026-12-07T08:00:00.000Z').getTime());
    const { app } = await spawnTestApp({ clock });

    clock.advanceMs(LOCK_TIMEOUT_MS + 1000);
    const sweepRes = await request(app)
      .post('/api/admin/sweep-locks')
      .set('x-admin-pin', ADMIN_PIN)
      .send({});
    expect(sweepRes.status).toBe(200);
    expect(sweepRes.body.data.released).toBeGreaterThanOrEqual(2);

    const audit = await request(app).get('/api/admin/audit').set('x-admin-pin', ADMIN_PIN);
    const timeoutEvents = audit.body.data.events.filter(
      (ev) => ev.eventType === 'LOCK_TIMEOUT_48H'
    );
    expect(timeoutEvents.length).toBeGreaterThanOrEqual(2);
  });

  it('requires written faculty note to suspend and blocks suspended login + checks advisor rankings', async () => {
    const { app } = await spawnTestApp();
    const buyer = await loginAs(app, '24NEC0004201');

    const advisor = await request(app)
      .post('/api/advisor/query')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ query: 'lab apron or calculator' });
    expect(advisor.status).toBe(200);
    expect(advisor.body.data.recommendations[0].effectivePrice).toBe(0);
    expect(advisor.body.data.passItOnPrompt).toContain('Pass it on');

    const helpRes = await request(app)
      .post('/api/reports/need-help')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ listingId: 'lst_m_1' });
    expect(helpRes.status).toBe(201);
    const reportId = helpRes.body.data.report.id;

    const emptyNoteSuspend = await request(app)
      .post('/api/admin/users/usr_m_seller/suspend')
      .set('x-admin-pin', ADMIN_PIN)
      .send({ reportId, note: '' });
    expect(emptyNoteSuspend.status).toBe(400);

    const suspended = await request(app)
      .post('/api/admin/users/usr_m_seller/suspend')
      .set('x-admin-pin', ADMIN_PIN)
      .send({ reportId, note: 'Confirmed emergency coercion at Library meet-up.' });
    expect(suspended.status).toBe(200);

    const loginBlocked = await request(app)
      .post('/api/auth/login')
      .send({ regId: '22NEC0000501', passkey: 'nec123' });
    expect(loginBlocked.status).toBe(403);

    const histRes = await request(app)
      .get('/api/history')
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(histRes.status).toBe(200);
    expect(Array.isArray(histRes.body.data.lockedMeetups)).toBe(true);

    const [repList, caseRes, flagsRes] = await Promise.all([
      request(app).get('/api/admin/reports').set('x-admin-pin', ADMIN_PIN),
      request(app).get(`/api/admin/cases/${reportId}`).set('x-admin-pin', ADMIN_PIN),
      request(app).get('/api/admin/flags').set('x-admin-pin', ADMIN_PIN),
    ]);
    expect(repList.status).toBe(200);
    expect(caseRes.status).toBe(200);
    expect(caseRes.body.data.report.urgencyReasons.length).toBeGreaterThan(0);
    expect(flagsRes.status).toBe(200);
  });

  it('enforces HTTP 429 rate limiting on repeated auth bursts when enabled', async () => {
    const { app } = await spawnTestApp({ forceRateLimits: true });
    let hit429 = false;
    for (let i = 0; i < 45; i += 1) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ regId: '22NEC0000501', passkey: 'wrongpass' });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });

  it('allows preflight OPTIONS from https://necxchange.vercel.app in production and localhost in dev', async () => {
    const prodBundle = await createApp({
      rawEnv: {
        NODE_ENV: 'production',
        DATA_DIR: ':memory:',
        ADMIN_PIN: '9481',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
        ALLOWED_ORIGINS: 'https://necxchange.vercel.app,https://ne-cxchange-frontend.vercel.app',
      },
      silentLogger: true,
      startSweeper: false,
    });
    apps.push(prodBundle);

    const preflightVercel = await request(prodBundle.app)
      .options('/api/health')
      .set('Origin', 'https://necxchange.vercel.app')
      .set('Access-Control-Request-Method', 'POST');
    expect(preflightVercel.status).toBe(204);
    expect(preflightVercel.headers['access-control-allow-origin']).toBe(
      'https://necxchange.vercel.app'
    );
    expect(preflightVercel.headers['access-control-allow-headers']).toMatch(/Idempotency-Key/i);

    const prodLocalhost = await request(prodBundle.app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(prodLocalhost.headers['access-control-allow-origin']).toBeUndefined();

    const { app: devApp } = await spawnTestApp();
    const devHealth = await request(devApp)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    expect(devHealth.status).toBe(200);
    expect(devHealth.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('handles seller no-show release promoting #2 and buyer queue cancellation cleanly', async () => {
    const { app } = await spawnTestApp();
    const seller = await loginAs(app, '22NEC0000501');
    const buyer2 = await loginAs(app, '23NEC0000412');

    const noShowRes = await request(app)
      .post('/api/listings/lst_m_1/requests/req_m_1/reject-noshow')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({});
    expect(noShowRes.status).toBe(200);
    expect(noShowRes.body.data.listing.status).toBe('Fixed/Locked');

    const cancelRes = await request(app)
      .post('/api/listings/lst_m_1/requests/req_m_2/cancel')
      .set('Authorization', `Bearer ${buyer2.token}`)
      .send({});
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.listing.status).toBe('Available');
  });

  it('enforces B2 T-1ms/T/T+1ms lock boundaries, lazy read expiry, B3 idempotency, B4/B6 serverNow & ready, and C3 limits', async () => {
    const startMs = new Date('2026-12-07T08:00:00.000Z').getTime();
    const clock = createClock(startMs);
    const { app, repo } = await spawnTestApp({ clock });

    const [healthRes, readyRes] = await Promise.all([
      request(app).get('/health'),
      request(app).get('/ready'),
    ]);
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.ready).toBe(true);
    expect(healthRes.body.serverNow).toBe('2026-12-07T08:00:00.000Z');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.ready).toBe(true);

    const seller = await loginAs(app, '22NEC0000501');
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const validPhotoUrl = `data:image/png;base64,${validPng.toString('base64')}`;
    const idemKey = '11111111-2222-4333-8444-555555555555';
    const itemPayload = {
      itemName: 'Casio fx-991EX Scientific Calculator',
      description: 'Clean calculator with cover',
      mode: 'Sell',
      price: 600,
      originalPrice: 1200,
      usage: '1 Year',
      meetUpSpot: 'Library',
      meetUpTime: '12:45 PM - 01:15 PM',
      photoDataUrl: validPhotoUrl,
    };

    const firstCreate = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .set('Idempotency-Key', idemKey)
      .send(itemPayload);
    expect(firstCreate.status).toBe(201);
    const createdId = firstCreate.body.data.listing.id;

    const replayCreate = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .set('Idempotency-Key', idemKey)
      .send(itemPayload);
    expect(replayCreate.status).toBe(201);
    expect(replayCreate.headers['idempotent-replay']).toBe('true');
    expect(replayCreate.body.data.listing.id).toBe(createdId);

    const mismatchCreate = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .set('Idempotency-Key', idemKey)
      .send({ ...itemPayload, price: 750 });
    expect(mismatchCreate.status).toBe(422);

    const imgRes = await request(app)
      .get(`/api/listings/${createdId}/image`)
      .set('Authorization', `Bearer ${seller.token}`);
    expect(imgRes.status).toBe(200);
    expect(imgRes.headers.etag).toBeTruthy();

    const cachedImgRes = await request(app)
      .get(`/api/listings/${createdId}/image`)
      .set('Authorization', `Bearer ${seller.token}`)
      .set('If-None-Match', imgRes.headers.etag);
    expect(cachedImgRes.status).toBe(304);

    const tooBigRes = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ itemName: 'Oversized', description: 'z'.repeat(470 * 1024) });
    expect(tooBigRes.status).toBe(413);

    // Lock lst_m_1 at startMs + 48h boundary checks (T-1ms valid, T expired lazily on read/verify)
    const lockTimeMs = clock.nowMs();
    await repo.mutate(({ indexes }) => {
      const target = indexes.listingsById.get('lst_m_1');
      target.lockedAt = new Date(lockTimeMs).toISOString();
      target.lockExpiresAt = new Date(lockTimeMs + LOCK_TIMEOUT_MS).toISOString();
      target.inspection = {
        seller: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: target.lockedAt },
        buyer: { matchesPhoto: true, working: true, noDamage: true, confirmedAt: target.lockedAt },
      };
      target.otpCode = '8421';
      target.otpExpiresAt = new Date(lockTimeMs + LOCK_TIMEOUT_MS + 60000).toISOString();
    });

    clock.setMs(lockTimeMs + LOCK_TIMEOUT_MS - 1);
    const beforeBoundary = await request(app)
      .get('/api/listings/lst_m_1')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(beforeBoundary.body.data.listing.status).toBe('Fixed/Locked');

    clock.setMs(lockTimeMs + LOCK_TIMEOUT_MS);
    const atBoundaryVerify = await request(app)
      .post('/api/listings/lst_m_1/otp/verify')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ otp: '8421' });
    expect(atBoundaryVerify.status).not.toBe(200);
    expect(repo.snapshot().indexes.listingsById.get('lst_m_1').lockedBuyerId).not.toBe(
      'usr_m_buyer1'
    );

    clock.setMs(lockTimeMs + LOCK_TIMEOUT_MS + 1);
    const promotedListing = await request(app)
      .get('/api/listings/lst_m_1')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(promotedListing.body.data.listing.lockedBuyerId).toBe('usr_m_buyer2');

    clock.setMs(lockTimeMs + 2 * LOCK_TIMEOUT_MS + 1);
    const expiredListing = await request(app)
      .get('/api/listings/lst_m_1')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(expiredListing.body.data.listing.status).toBe('Available');
  });
});
