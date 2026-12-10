/**
 * @file Health, readiness, and public non-secret configuration endpoints for Render and frontend bootstrap.
 * @description Keeps `app.js` compact while enforcing cached DB connectivity pings and secret-free responses.
 * @module @necxchange/backend/routes/probeRoutes
 */

import { HEALTH_PING_CACHE_MS, HTTP_OK, HTTP_SERVICE_UNAVAILABLE } from '../config/constants.js';

const API_VERSION = '2.0.0';

function createCachedDbPinger(repo, clock) {
  const pingState = { checkedAtMs: -HEALTH_PING_CACHE_MS, dbUp: false };
  return async () => {
    const nowMs = clock.nowMs();
    if (nowMs - pingState.checkedAtMs < HEALTH_PING_CACHE_MS) {
      return pingState.dbUp;
    }
    pingState.dbUp = await repo.ping().catch(() => false);
    pingState.checkedAtMs = nowMs;
    return pingState.dbUp;
  };
}

function buildReadyHandler({ pingCached, repo, cache, readyRef }) {
  return async (_req, res) => {
    const dbUp = readyRef.ready ? await pingCached() : false;
    if (!readyRef.ready || !dbUp) {
      res.status(HTTP_SERVICE_UNAVAILABLE).json({
        ok: false,
        data: { ready: false, db: repo.mode },
        error: 'Backend startup or catch-up sweep incomplete.',
      });
      return;
    }
    res.status(HTTP_OK).json({
      ok: true,
      data: { ready: true, db: repo.mode, cache: cache.metrics() },
      error: null,
    });
  };
}

function buildHealthHandler({ pingCached, repo, readyRef }) {
  return async (_req, res) => {
    const dbConnected = readyRef.ready ? await pingCached() : false;
    res.json({
      ok: true,
      data: {
        status: 'ok',
        ready: readyRef.ready,
        db: repo.mode,
        dbConnected,
        version: API_VERSION,
        uptime: process.uptime(),
      },
      error: null,
    });
  };
}

/**
 * Attach `/health`, `/ready`, and `/api/config/public` operational endpoints.
 *
 * @param {import('express').Express} app - Express app instance.
 * @param {{ env: object, repo: object, cache: object, readyRef: { ready: boolean }, clock: object, healthLimiter: Function }} deps - Dependencies.
 * @returns {void}
 */
export function mountOperationalProbes(app, deps) {
  const { env, repo, cache, readyRef, clock, healthLimiter } = deps;
  const pingCached = createCachedDbPinger(repo, clock);
  const sendHealth = buildHealthHandler({ pingCached, repo, readyRef });
  const sendReady = buildReadyHandler({ pingCached, repo, cache, readyRef });

  app.get('/api/config/public', healthLimiter, (_req, res) => {
    res.setHeader('Cache-Control', 'private, max-age=30');
    res.json({
      ok: true,
      data: { demoData: Boolean(env.DEMO_ENDPOINTS_ENABLED), apiVersion: API_VERSION },
      error: null,
    });
  });
  app.get('/health', healthLimiter, sendHealth);
  app.get('/api/health', healthLimiter, sendHealth);
  app.get('/ready', healthLimiter, sendReady);
  app.get('/api/ready', healthLimiter, sendReady);
}
