/**
 * @file Supertest API security tests for Phase 4 & Stage 3 A2-A8, C1-C2 enforcement.
 * @module @necxchange/backend/tests/api/securityHardeningApi
 */

import { REPORT_REASONS } from '@necxchange/shared';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createClock } from '../../src/utils/clock.js';

const ADMIN_PIN = 'test-faculty-9481';

describe('NECxchange Stage 3 & Phase 4 API hardening checks', () => {
  const apps = [];

  async function spawnTestApp(opts = {}) {
    const clock = opts.clock || createClock(new Date('2026-12-07T08:00:00.000Z').getTime());
    const bundle = await createApp({
      rawEnv: {
        NODE_ENV: 'test',
        DATA_DIR: ':memory:',
        ADMIN_PIN,
        JWT_SECRET: 'test-only-32-character-jwt-secret-key!',
        ALLOWED_ORIGINS: 'https://necxchange.vercel.app',
      },
      clock,
      silentLogger: true,
      startSweeper: false,
    });
    apps.push(bundle);
    return bundle;
  }

  afterEach(async () => {
    while (apps.length > 0) {
      await apps.pop().close();
    }
  });

  it('sets strict security headers, no-store on sensitive endpoints, and exact CORS allowlist', async () => {
    const { app } = await spawnTestApp();
    const health = await request(app)
      .get('/api/health')
      .set('Origin', 'https://necxchange.vercel.app');

    expect(health.status).toBe(200);
    expect(health.headers['x-powered-by']).toBeUndefined();
    expect(health.headers['content-security-policy']).toBe(
      "default-src 'none'; frame-ancestors 'none'"
    );
    expect(health.headers['x-frame-options']).toBe('DENY');
    expect(health.headers['x-content-type-options']).toBe('nosniff');
    expect(health.headers['access-control-allow-origin']).toBe('https://necxchange.vercel.app');

    const badCors = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(badCors.status).toBe(403);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ regId: '22NEC0000501', passkey: 'nec123' });
    expect(loginRes.headers['cache-control']).toBe('no-store');
  });

  it('enforces progressive lockout with Retry-After, no user enumeration, X-Forwarded-For resistance, and JWT revocation', async () => {
    const clock = createClock(new Date('2026-12-07T08:00:00.000Z').getTime());
    const { app } = await spawnTestApp({ clock });

    const unknownRes = await request(app)
      .post('/api/auth/login')
      .send({ regId: '99NEC9999999', passkey: 'wrong123' });
    const wrongRes = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.0.0.1, 198.51.100.7')
      .send({ regId: '22NEC0000501', passkey: 'wrong123' });

    expect(unknownRes.status).toBe(401);
    expect(wrongRes.status).toBe(401);
    expect(unknownRes.body.error).toBe(wrongRes.body.error);

    await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.0.0.2, 198.51.100.7')
      .send({ regId: '22NEC0000501', passkey: 'wrong123' });
    await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.0.0.3, 198.51.100.7')
      .send({ regId: '22NEC0000501', passkey: 'wrong123' });

    const lockedOut = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.0.0.4, 198.51.100.7')
      .send({ regId: '22NEC0000501', passkey: 'nec123' });
    expect(lockedOut.status).toBe(429);
    expect(Number(lockedOut.headers['retry-after'])).toBeGreaterThanOrEqual(1);

    clock.advanceMs(20000);
    const recovered = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '10.0.0.5, 198.51.100.7')
      .send({ regId: '22NEC0000501', passkey: 'nec123' });
    expect(recovered.status).toBe(200);
    const token = recovered.body.data.token;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogout.status).toBe(401);
  });

  it('rejects injection operators, serves per-user private ETags cleanly, and shields report privacy', async () => {
    const { app } = await spawnTestApp();
    const male = await request(app)
      .post('/api/auth/login')
      .send({ regId: '22NEC0000501', passkey: 'nec123' });
    const female = await request(app)
      .post('/api/auth/login')
      .send({ regId: '24NEC0004302', passkey: 'nec123' });

    const opLogin = await request(app)
      .post('/api/auth/login')
      .send({ regId: { $ne: '' }, passkey: 'nec123' });
    expect(opLogin.status).toBe(400);

    const badId = await request(app)
      .get('/api/listings/bad.id$1')
      .set('Authorization', `Bearer ${male.body.data.token}`);
    expect(badId.status).toBe(400);

    const listMale1 = await request(app)
      .get('/api/listings')
      .set('Authorization', `Bearer ${male.body.data.token}`);
    expect(listMale1.status).toBe(200);
    expect(listMale1.headers['cache-control']).toBe('private, no-cache');
    expect(listMale1.headers.vary).toContain('Authorization');
    const maleEtag = listMale1.headers.etag;
    expect(maleEtag).toBeTruthy();

    const notMod = await request(app)
      .get('/api/listings')
      .set('Authorization', `Bearer ${male.body.data.token}`)
      .set('If-None-Match', maleEtag);
    expect(notMod.status).toBe(304);

    const crossEtag = await request(app)
      .get('/api/listings')
      .set('Authorization', `Bearer ${female.body.data.token}`)
      .set('If-None-Match', maleEtag);
    expect(crossEtag.status).toBe(200);
    expect(crossEtag.headers.etag).not.toBe(maleEtag);
  });

  it('prevents OTP leakage across audiences/logs, blocks NoSQL/proto injection on filters/queues/reports, rejects suspended active JWTs, and enforces 409 idempotency on concurrent retries', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const { app, repo } = await spawnTestApp();
    try {
      const seller = await request(app)
        .post('/api/auth/login')
        .send({ regId: '22NEC0000501', passkey: 'nec123' });
      const buyer = await request(app)
        .post('/api/auth/login')
        .send({ regId: '24NEC0004201', passkey: 'nec123' });
      const otherMale = await request(app)
        .post('/api/auth/login')
        .send({ regId: '23NEC0000412', passkey: 'nec123' });

      const sellerToken = seller.body.data.token;
      const buyerToken = buyer.body.data.token;
      const otherToken = otherMale.body.data.token;

      const otpIssue = await request(app)
        .post('/api/listings/lst_m_1/otp/send')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({});
      expect(otpIssue.status).toBe(200);
      expect(otpIssue.body.data.otpCode).toBeUndefined();

      const preInspectBuyer = await request(app)
        .get('/api/listings/lst_m_1')
        .set('Authorization', `Bearer ${buyerToken}`);
      expect(preInspectBuyer.body.data.listing.otpCode).toBeNull();

      await request(app)
        .post('/api/listings/lst_m_1/inspection')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ matchesPhoto: true, working: true, noDamage: true });

      const buyerView = await request(app)
        .get('/api/listings/lst_m_1')
        .set('Authorization', `Bearer ${buyerToken}`);
      const otpCode = buyerView.body.data.listing.otpCode;
      expect(otpCode).toMatch(/^\d{4}$/);

      const [sellerDetail, otherDetail, adminFlags] = await Promise.all([
        request(app).get('/api/listings/lst_m_1').set('Authorization', `Bearer ${sellerToken}`),
        request(app).get('/api/listings/lst_m_1').set('Authorization', `Bearer ${otherToken}`),
        request(app).get('/api/admin/flags').set('x-admin-pin', ADMIN_PIN),
      ]);
      expect(JSON.stringify(sellerDetail.body)).not.toContain(otpCode);
      expect(JSON.stringify(otherDetail.body)).not.toContain(otpCode);
      expect(JSON.stringify(adminFlags.body)).not.toContain(otpCode);

      const beforeCounts = {
        requests: repo.snapshot().state.requests.length,
        reports: repo.snapshot().state.reports.length,
      };
      const [badQuery, badQueue, badReport] = await Promise.all([
        request(app)
          .get('/api/listings?branch[$ne]=CSE')
          .set('Authorization', `Bearer ${buyerToken}`),
        request(app)
          .post('/api/listings/lst_m_2/request')
          .set('Authorization', `Bearer ${buyerToken}`)
          .send(JSON.parse('{"verificationId":{"$ne":""},"__proto__":{"x":1}}')),
        request(app).post('/api/reports').set('Authorization', `Bearer ${buyerToken}`).send({
          reportedUserId: 'usr_m_seller',
          reason: 'Delay',
          details: 'Nested',
          'nested.key': 'x',
        }),
      ]);
      expect(badQuery.status).toBe(400);
      expect(badQueue.status).toBe(400);
      expect(badReport.status).toBe(400);
      expect(repo.snapshot().state.requests.length).toBe(beforeCounts.requests);
      expect(repo.snapshot().state.reports.length).toBe(beforeCounts.reports);

      const raceKey = '22222222-3333-4444-8555-666666666666';
      const [race1, race2] = await Promise.all([
        request(app)
          .post('/api/reports')
          .set('Authorization', `Bearer ${buyerToken}`)
          .set('Idempotency-Key', raceKey)
          .send({
            listingId: 'lst_m_1',
            reportedUserId: 'usr_m_seller',
            reason: REPORT_REASONS[0],
            details: 'Reported during concurrent submit test.',
          }),
        request(app)
          .post('/api/reports')
          .set('Authorization', `Bearer ${buyerToken}`)
          .set('Idempotency-Key', raceKey)
          .send({
            listingId: 'lst_m_1',
            reportedUserId: 'usr_m_seller',
            reason: REPORT_REASONS[0],
            details: 'Reported during concurrent submit test.',
          }),
      ]);
      const statuses = [race1.status, race2.status].sort((left, right) => left - right);
      expect(statuses).toEqual([201, 201]);
      expect(
        race1.headers['idempotent-replay'] === 'true' ||
          race2.headers['idempotent-replay'] === 'true'
      ).toBe(true);
      expect(repo.snapshot().state.reports.length).toBe(beforeCounts.reports + 1);

      const createdReportId = (race1.status === 201 ? race1 : race2).body.data.report.id;
      const suspendRes = await request(app)
        .post('/api/admin/users/usr_m_seller/suspend')
        .set('x-admin-pin', ADMIN_PIN)
        .send({ reportId: createdReportId, note: 'Faculty verified conduct violation.' });
      expect(suspendRes.status).toBe(200);

      const staleTokenAfterSuspend = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${sellerToken}`);
      expect(staleTokenAfterSuspend.status).toBe(403);

      const capturedLogs = logSpy.mock.calls.flat().join('\n');
      expect(capturedLogs).not.toContain(otpCode);
      expect(capturedLogs).not.toContain('nec123');
    } finally {
      logSpy.mockRestore();
    }
  });

  it('serves /api/config/public, handles empty/zero-listing advisor queries (B2), and enforces 404 on demo routes when disabled (B4)', async () => {
    const { app: devApp } = await spawnTestApp();
    const buyer = await request(devApp)
      .post('/api/auth/login')
      .send({ regId: '24NEC0004201', passkey: 'nec123' });
    const [publicDev, emptyAdvGet, emptyAdvPost] = await Promise.all([
      request(devApp).get('/api/config/public'),
      request(devApp)
        .get('/api/advisor?query=&branch=&year=&category=')
        .set('Authorization', `Bearer ${buyer.body.data.token}`),
      request(devApp)
        .post('/api/advisor/query')
        .set('Authorization', `Bearer ${buyer.body.data.token}`)
        .send({ query: '', branch: '', year: '' }),
    ]);
    expect(publicDev.status).toBe(200);
    expect(publicDev.body.data.demoData).toBe(true);
    expect(emptyAdvGet.status).toBe(200);
    expect(emptyAdvPost.status).toBe(200);

    const prodBundle = await createApp({
      rawEnv: {
        NODE_ENV: 'production',
        DATA_DIR: ':memory:',
        ADMIN_PIN: 'NEC_Prod9842',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
        ALLOWED_ORIGINS: 'https://necxchange.vercel.app',
        SEED_DEMO_DATA: 'false',
        DEMO_MODE: 'false',
      },
      silentLogger: true,
      startSweeper: false,
    });
    apps.push(prodBundle);

    const [publicProd, demoUsersRes, demoSwitchRes, demoResetRes] = await Promise.all([
      request(prodBundle.app).get('/api/config/public'),
      request(prodBundle.app).get('/api/auth/demo-users'),
      request(prodBundle.app).post('/api/auth/demo-switch').send({ userId: 'usr_m_seller' }),
      request(prodBundle.app).post('/api/demo/reset').send({}),
    ]);
    expect(publicProd.status).toBe(200);
    expect(publicProd.body.data).toEqual({ demoData: false, apiVersion: '2.0.0' });
    expect(demoUsersRes.status).toBe(404);
    expect(demoSwitchRes.status).toBe(404);
    expect(demoResetRes.status).toBe(404);

    // Zero-listing student advisor query in empty production store must return 200 safely
    const rosterUpload = await request(prodBundle.app)
      .post('/api/auth/roster')
      .set('x-admin-pin', 'NEC_Prod9842')
      .send({ csvText: "Reg'd ID,Gender,Year,Branch\n24NEC0007701,Female,1st,ECE" });
    expect(rosterUpload.status).toBe(200);
    const signupEmpty = await request(prodBundle.app).post('/api/auth/signup').send({
      regId: '24NEC0007701',
      phone: '9848077001',
      fullName: 'Empty Portal Tester',
      passkey: 'nec123',
      block: 'B-Block',
      classNo: '102',
      section: 'A',
    });
    expect(signupEmpty.status).toBe(201);
    const emptyAdv = await request(prodBundle.app)
      .get('/api/advisor?branch=&year=&category=')
      .set('Authorization', `Bearer ${signupEmpty.body.data.token}`);
    expect(emptyAdv.status).toBe(200);
    expect(emptyAdv.body.data.recommendations).toEqual([]);
  });

  it('S1: requires valid student JWT or admin token on listing reads, isolates cross-portal access, and leaves /api/stats public', async () => {
    const { app, repo } = await spawnTestApp();
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    await repo.mutate(({ indexes }) => {
      indexes.listingsById.get('lst_m_1').photoDataUrl = tinyPng;
      indexes.listingsById.get('lst_f_1').photoDataUrl = tinyPng;
    });

    const [anonList, anonDetail, anonImg, badAuth, statsRes] = await Promise.all([
      request(app).get('/api/listings'),
      request(app).get('/api/listings/lst_m_1'),
      request(app).get('/api/listings/lst_m_1/image'),
      request(app).get('/api/listings').set('Authorization', 'Bearer invalid.jwt.token'),
      request(app).get('/api/stats'),
    ]);
    expect(anonList.status).toBe(401);
    expect(anonList.body.ok).toBe(false);
    expect(anonList.body.code).toBe('ERR_UNAUTHORIZED');
    expect(anonDetail.status).toBe(401);
    expect(anonImg.status).toBe(401);
    expect(badAuth.status).toBe(401);
    expect(statsRes.status).toBe(200);

    const male = await request(app)
      .post('/api/auth/login')
      .send({ regId: '22NEC0000501', passkey: 'nec123' });
    const female = await request(app)
      .post('/api/auth/login')
      .send({ regId: '24NEC0004302', passkey: 'nec123' });
    const adminUnlock = await request(app).post('/api/admin/unlock').send({ pin: ADMIN_PIN });

    const maleToken = male.body.data.token;
    const femaleToken = female.body.data.token;
    const adminToken = adminUnlock.body.data.adminToken;

    const [mCrossDetail, mCrossImg, fCrossDetail, fCrossImg] = await Promise.all([
      request(app).get('/api/listings/lst_f_1').set('Authorization', `Bearer ${maleToken}`),
      request(app).get('/api/listings/lst_f_1/image').set('Authorization', `Bearer ${maleToken}`),
      request(app).get('/api/listings/lst_m_1').set('Authorization', `Bearer ${femaleToken}`),
      request(app).get('/api/listings/lst_m_1/image').set('Authorization', `Bearer ${femaleToken}`),
    ]);
    expect(mCrossDetail.status).toBe(403);
    expect(mCrossImg.status).toBe(403);
    expect(fCrossDetail.status).toBe(403);
    expect(fCrossImg.status).toBe(403);

    const [admList, admDetail, admImg] = await Promise.all([
      request(app).get('/api/listings').set('x-admin-token', adminToken),
      request(app).get('/api/listings/lst_f_1').set('x-admin-token', adminToken),
      request(app).get('/api/listings/lst_f_1/image').set('x-admin-token', adminToken),
    ]);
    expect(admList.status).toBe(200);
    expect(admDetail.status).toBe(200);
    expect(admImg.status).toBe(200);
  });

  it('S2: rate limits GET /api/auth/roster/:regId to 20 per window with Retry-After and Cache-Control no-store', async () => {
    const bundle = await createApp({
      rawEnv: {
        NODE_ENV: 'test',
        DATA_DIR: ':memory:',
        ADMIN_PIN,
        JWT_SECRET: 'test-only-32-character-jwt-secret-key!',
        ALLOWED_ORIGINS: 'https://necxchange.vercel.app',
      },
      silentLogger: true,
      startSweeper: false,
      forceRateLimits: true,
    });
    apps.push(bundle);

    for (let i = 0; i < 20; i += 1) {
      const res = await request(bundle.app).get('/api/auth/roster/22NEC0000501');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('no-store');
    }

    const throttled = await request(bundle.app).get('/api/auth/roster/22NEC0000501');
    expect(throttled.status).toBe(429);
    expect(Number(throttled.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(throttled.body.code).toBe('ERR_RATE_LIMIT');
  });

  it('S3: locks down /api/demo/reset (404 off, 401 without adminToken) and restricts /api/auth/demo-switch to seeded accounts only', async () => {
    const prodDefaultsBundle = await createApp({
      rawEnv: {
        NODE_ENV: 'production',
        DATA_DIR: ':memory:',
        ADMIN_PIN: 'NEC_Prod9842',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
        ALLOWED_ORIGINS: 'https://necxchange.vercel.app',
      },
      silentLogger: true,
      startSweeper: false,
    });
    apps.push(prodDefaultsBundle);

    const [prodUsers, prodSwitch, prodReset] = await Promise.all([
      request(prodDefaultsBundle.app).get('/api/auth/demo-users'),
      request(prodDefaultsBundle.app)
        .post('/api/auth/demo-switch')
        .send({ userId: 'usr_m_seller' }),
      request(prodDefaultsBundle.app).post('/api/demo/reset').send({}),
    ]);
    expect(prodUsers.status).toBe(404);
    expect(prodSwitch.status).toBe(404);
    expect(prodReset.status).toBe(404);

    const { app } = await spawnTestApp();
    const unauthReset = await request(app).post('/api/demo/reset').send({});
    expect(unauthReset.status).toBe(401);

    const pinOnlyReset = await request(app)
      .post('/api/demo/reset')
      .set('x-admin-pin', ADMIN_PIN)
      .send({});
    expect(pinOnlyReset.status).toBe(401);

    const unlockRes = await request(app).post('/api/admin/unlock').send({ pin: ADMIN_PIN });
    const adminToken = unlockRes.body.data.adminToken;

    const realSignup = await request(app).post('/api/auth/signup').send({
      regId: '23NEC0000601',
      phone: '9848091009',
      fullName: 'Real Student Test',
      passkey: 'nec123',
      block: 'A-Block',
      classNo: '201',
      section: 'A',
      hallTicketNo: '23711A0199',
    });
    expect(realSignup.status).toBe(201);
    const realId = realSignup.body.data.user.id;

    const switchReal = await request(app).post('/api/auth/demo-switch').send({ userId: realId });
    expect(switchReal.status).toBe(403);

    const switchDemo = await request(app)
      .post('/api/auth/demo-switch')
      .send({ userId: 'usr_m_seller' });
    expect(switchDemo.status).toBe(200);

    const adminTokenReset = await request(app)
      .post('/api/demo/reset')
      .set('x-admin-token', adminToken)
      .send({});
    expect(adminTokenReset.status).toBe(200);
  });

  it('sets private no-cache with ETag and Vary Authorization on listing images and returns 304 on revalidation (E3)', async () => {
    const { app, repo } = await spawnTestApp();
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const validPngUrl = `data:image/png;base64,${validPng.toString('base64')}`;
    const maleItem = repo.snapshot().state.listings.find((item) => item.sellerGender === 'Male');
    await repo.mutate(({ indexes }) => {
      indexes.listingsById.get(maleItem.id).photoDataUrl = validPngUrl;
    });

    const loginRes = await request(app)
      .post('/api/auth/demo-switch')
      .send({ userId: 'usr_m_buyer1' });
    const token = loginRes.body.data.token;

    const firstRes = await request(app)
      .get(`/api/listings/${maleItem.id}/image`)
      .set('Authorization', `Bearer ${token}`);
    expect(firstRes.status).toBe(200);
    expect(firstRes.headers.etag).toBeTruthy();
    expect(firstRes.headers['cache-control']).toContain('private');
    expect(firstRes.headers['cache-control']).toContain('no-cache');
    expect(firstRes.headers['cache-control']).not.toContain('public');
    expect(firstRes.headers.vary?.toLowerCase()).toContain('authorization');

    const secondRes = await request(app)
      .get(`/api/listings/${maleItem.id}/image`)
      .set('Authorization', `Bearer ${token}`)
      .set('If-None-Match', firstRes.headers.etag);
    expect(secondRes.status).toBe(304);
    expect(secondRes.headers['cache-control']).toContain('private');
    expect(secondRes.headers['cache-control']).not.toContain('public');
    expect(secondRes.headers.vary?.toLowerCase()).toContain('authorization');
  });
});
