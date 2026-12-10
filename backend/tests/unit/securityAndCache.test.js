/**
 * @file Backend unit tests covering env validation, sanitization, image magic bytes, LRU cache, and min-heap.
 * @description Verifies OWASP input defenses, redaction, O(1) cache eviction, and O(log N) expiry scheduling.
 * @module @necxchange/backend/tests/unit/securityAndCache
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LOCK_TIMEOUT_MS, sanitizeCsvCell } from '@necxchange/shared';
import { describe, expect, it } from 'vitest';
import { createLruTtlCache } from '../../src/cache/lruTtlCache.js';
import { loadEnv } from '../../src/config/env.js';
import { createTestJunctionInside, resolveInside } from '../../src/db/fileStore.js';
import { createRepository } from '../../src/db/repository.js';
import { createAuthMiddleware } from '../../src/middleware/auth.js';
import { createAdminGuard } from '../../src/middleware/requireAdmin.js';
import { createExpirySweeper } from '../../src/scheduler/expirySweeper.js';
import { createMinHeap } from '../../src/scheduler/minHeap.js';
import {
  assertNotLockedOut,
  clearAuthFailures,
  recordAuthFailure,
} from '../../src/services/authLockoutService.js';
import { createClock } from '../../src/utils/clock.js';
import { validateImageDataUrl } from '../../src/utils/imageSignature.js';
import { redactLogFields } from '../../src/utils/logger.js';
import { sanitizePlainText } from '../../src/utils/sanitize.js';
import { safeCompareSecrets } from '../../src/utils/timingSafe.js';

describe('Backend security & efficiency primitives', () => {
  it('fails fast on insecure production env defaults', () => {
    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'replace-with-32-plus-char-random-hex-secret',
        CORS_ORIGIN: 'https://necxchange.vercel.app',
        ADMIN_PIN: '9481',
      })
    ).toThrow(/JWT_SECRET/);

    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
        CORS_ORIGIN: '*',
        ADMIN_PIN: '9481',
      })
    ).toThrow(/CORS_ORIGIN/);

    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
        CORS_ORIGIN: 'https://necxchange.vercel.app',
        ADMIN_PIN: '1234',
      })
    ).toThrow(/ADMIN_PIN/);
  });

  it('strips HTML tags, XSS payloads, and neutralizes CSV formula prefixes', () => {
    expect(sanitizePlainText('<script>alert(1)</script>Casio <b>fx-991</b>')).toBe('Casio fx-991');
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('\'=CMD("calc")');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell('23NEC0000412')).toBe('23NEC0000412');
  });

  it('validates real PNG magic bytes and blocks SVG or script polyglots', () => {
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const validUrl = `data:image/png;base64,${validPng.toString('base64')}`;
    expect(validateImageDataUrl(validUrl)).toBe(validUrl);

    const svgData = 'data:image/svg+xml;base64,PHN2Zy8+';
    expect(() => validateImageDataUrl(svgData)).toThrow(/JPEG, PNG, or WebP/);

    const polyglotPng = Buffer.concat([validPng, Buffer.from('<script>alert(1)</script>')]);
    const polyglotUrl = `data:image/png;base64,${polyglotPng.toString('base64')}`;
    expect(() => validateImageDataUrl(polyglotUrl)).toThrow(/signature verification/);
  });

  it('redacts sensitive secrets in logs and compares secrets in constant time', () => {
    const masked = redactLogFields({
      requestId: 'r1',
      passkey: 'nec123',
      nested: { otpCode: '4829', token: 'jwt-val', safe: 'ok' },
    });
    expect(masked.passkey).toBe('[REDACTED]');
    expect(masked.nested.otpCode).toBe('[REDACTED]');
    expect(masked.nested.token).toBe('[REDACTED]');
    expect(masked.nested.safe).toBe('ok');

    expect(safeCompareSecrets('9481', '9481')).toBe(true);
    expect(safeCompareSecrets('9481', '9482')).toBe(false);
    expect(safeCompareSecrets('9481', '94810')).toBe(false);
  });

  it('enforces bounded LRU eviction, TTL expiry, tag invalidation, byte caps, and min-heap order', () => {
    const clock = createClock(1000000);
    const cache = createLruTtlCache({ maxEntries: 2, defaultTtlMs: 5000, clock });
    cache.set('k1', 'v1', { tags: ['listings'] });
    cache.set('k2', 'v2', { tags: ['listings'] });
    expect(cache.get('k1')).toBe('v1');
    cache.set('k3', 'v3', { tags: ['stats'] });
    expect(cache.get('k2')).toBeNull();
    expect(cache.get('k1')).toBe('v1');

    clock.advanceMs(6000);
    expect(cache.get('k1')).toBeNull();
    expect(cache.invalidateTag('stats')).toBe(1);

    const byteCache = createLruTtlCache({ maxEntries: 100, maxBytes: 220, clock });
    for (let idx = 0; idx < 25; idx += 1) {
      byteCache.set(`b_${idx}`, { payload: 'x'.repeat(30) });
    }
    expect(byteCache.metrics().bytes).toBeLessThanOrEqual(220);
    expect(byteCache.metrics().size).toBeLessThanOrEqual(2);
    byteCache.set('too_big', { payload: 'y'.repeat(500) });
    expect(byteCache.get('too_big')).toBeNull();

    const heap = createMinHeap();
    heap.push({ id: 'b', kind: 'lock', expiresAtMs: 500 + LOCK_TIMEOUT_MS });
    heap.push({ id: 'a', kind: 'lock', expiresAtMs: 100 + LOCK_TIMEOUT_MS });
    heap.push({ id: 'c', kind: 'lock', expiresAtMs: 300 + LOCK_TIMEOUT_MS });
    expect(heap.pop().id).toBe('a');
    expect(heap.pop().id).toBe('c');
    expect(heap.pop().id).toBe('b');
  });

  it('defaults SEED_DEMO_DATA to false in production, supports FACULTY_PIN, and requires MONGODB_URI when DB_DRIVER=mongo', () => {
    const prod = loadEnv({
      NODE_ENV: 'production',
      DB_DRIVER: 'mongo',
      MONGODB_URI: 'mongodb+srv://user:pass@cluster0.mongodb.net/necxchange',
      JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
      ALLOWED_ORIGINS: 'https://necxchange.vercel.app',
      FACULTY_PIN: 'NEC_9842',
    });
    expect(prod.SEED_DEMO_DATA).toBe(false);
    expect(prod.ADMIN_PIN).toBe('NEC_9842');
    expect(prod.ALLOWED_ORIGINS).toEqual(['https://necxchange.vercel.app']);

    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        DB_DRIVER: 'mongo',
        JWT_SECRET: 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8',
        ALLOWED_ORIGINS: 'https://necxchange.vercel.app',
        FACULTY_PIN: 'NEC_9842',
      })
    ).toThrow(/MONGODB_URI/);
  });

  async function assertSymlinkEscapeRejected(tmpBase, outsideDir) {
    try {
      await createTestJunctionInside(outsideDir, tmpBase, 'escape-link');
      expect(() => resolveInside(tmpBase, 'escape-link/secret.txt')).toThrow(
        /Symlink escapes base directory/i
      );
    } catch (err) {
      if (!['EPERM', 'EACCES'].includes(err.code)) {
        throw err;
      }
    }
  }

  it('rejects directory traversal, absolute paths, null bytes, and symlink escapes in fileStore', async () => {
    const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'necxchange-filestore-'));
    const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'necxchange-outside-'));
    try {
      expect(resolveInside(tmpBase, 'nested/store.json')).toBe(
        path.join(tmpBase, 'nested', 'store.json')
      );
      expect(() => resolveInside(tmpBase, '../escape.json')).toThrow(/escapes base directory/i);
      expect(() => resolveInside(tmpBase, '/etc/passwd')).toThrow(/Absolute path disallowed/i);
      expect(() => resolveInside(tmpBase, 'C:\\Windows\\win.ini')).toThrow(
        /Absolute path disallowed/i
      );
      expect(() => resolveInside(tmpBase, 'bad\0file.txt')).toThrow(/null byte/i);
      await assertSymlinkEscapeRejected(tmpBase, outsideDir);
    } finally {
      await fs.rm(tmpBase, { recursive: true, force: true });
      await fs.rm(outsideDir, { recursive: true, force: true });
    }
  });

  it('uses O(1) Map lookups for revoked tokens and lockouts, capping at 15m and pruning on sweep (E2)', async () => {
    const clock = createClock(Date.now());
    const env = loadEnv({ NODE_ENV: 'test', ADMIN_PIN: '9481' });
    const repo = await createRepository({
      dataDir: ':memory:',
      clock,
      isTest: true,
      seedDemoData: true,
    });
    const sweeper = createExpirySweeper({ repo, clock });
    const auth = createAuthMiddleware({ env, repo, clock });
    const adminGuard = createAdminGuard({ env, repo, clock });

    const student = repo.snapshot().state.users.at(0);
    const token = auth.signStudentToken(student);
    const adminToken = adminGuard.signAdminToken();
    const logoutReq = { headers: { authorization: `Bearer ${token}` } };
    const adminReq = { headers: { 'x-admin-token': adminToken } };

    await auth.revokeRequestToken(logoutReq);
    await adminGuard.revokeAdminRequest(adminReq);
    expect(repo.snapshot().indexes.tokenRevocationsByJti.size).toBe(2);
    expect(adminGuard.isAdminRequest(adminReq)).toBe(false);

    let capturedErr = null;
    auth.requireAuth(logoutReq, {}, (err) => {
      capturedErr = err;
    });
    expect(capturedErr?.status).toBe(401);
    expect(capturedErr?.message).toMatch(/revoked/i);

    const key = 'login:23NEC0000101:127.0.0.1';
    let lastLock = null;
    for (let step = 0; step < 12; step += 1) {
      lastLock = await recordAuthFailure({ repo, clock }, { key, threshold: 3 });
    }
    expect(repo.snapshot().indexes.authLockoutsByKey.get(key)?.failures).toBe(12);
    expect(() => assertNotLockedOut({ repo, clock }, key)).toThrow(/Try again in 900 second/);
    expect(lastLock.blockedUntil).toBeTruthy();

    await clearAuthFailures({ repo, clock }, key);
    expect(repo.snapshot().indexes.authLockoutsByKey.has(key)).toBe(false);
    expect(() => assertNotLockedOut({ repo, clock }, key)).not.toThrow();

    await recordAuthFailure({ repo, clock }, { key, threshold: 3 });
    expect(repo.snapshot().indexes.authLockoutsByKey.has(key)).toBe(true);
    const pruneResult = await sweeper.runSweep(clock.nowMs() + 9 * 86_400_000);
    expect(pruneResult.prunedSecurity).toBeGreaterThanOrEqual(2);
    expect(repo.snapshot().indexes.tokenRevocationsByJti.size).toBe(0);
    expect(repo.snapshot().indexes.authLockoutsByKey.size).toBe(0);
  });
});
