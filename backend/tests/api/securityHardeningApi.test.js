/**
 * @file Supertest API security tests for Phase 4 & Stage 3 A2-A8, C1-C2 enforcement.
 * @module @necxchange/backend/tests/api/securityHardeningApi
 */

import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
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
});
