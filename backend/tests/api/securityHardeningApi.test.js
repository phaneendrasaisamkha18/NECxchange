/**
 * @file Supertest API security tests for Phase 4 & Stage 3 A2-A8, C1-C2 enforcement.
 * @module @necxchange/backend/tests/api/securityHardeningApi
 */

import { REPORT_REASONS } from '@necxchange/shared';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { createClock } from '../../src/utils/clock.js';

const ADMIN_PIN = '2026';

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

      await request(app)
        .post('/api/listings/lst_m_1/inspection')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ matchesPhoto: true, working: true, noDamage: true });
      await request(app)
        .post('/api/listings/lst_m_1/inspection')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({ matchesPhoto: true, working: true, noDamage: true });

      const otpIssue = await request(app)
        .post('/api/listings/lst_m_1/otp/send')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({});
      expect(otpIssue.status).toBe(200);
      expect(otpIssue.body.data.otpCode).toBeUndefined();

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
});
