/**
 * @file Express application composition factory with security, compression, idempotency, readiness, and teardown.
 * @description Wires Helmet, CORS, rate limits, compression, bounded LRU+TTL cache, min-heap sweeper, and API routes.
 * @module @necxchange/backend/app
 */

import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createLruTtlCache } from './cache/lruTtlCache.js';
import {
  COMPRESSION_THRESHOLD_BYTES,
  HTTP_OK,
  HTTP_SERVICE_UNAVAILABLE,
  JSON_BODY_LIMIT,
} from './config/constants.js';
import { loadEnv } from './config/env.js';
import { createAuthController } from './controllers/authController.js';
import { createListingController } from './controllers/listingController.js';
import { createReportController } from './controllers/reportController.js';
import { createRepository } from './db/repository.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createIdempotencyMiddleware } from './middleware/idempotency.js';
import { createRateLimiters } from './middleware/rateLimiters.js';
import { createRequestLoggerMiddleware } from './middleware/requestId.js';
import { createAdminGuard } from './middleware/requireAdmin.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createListingRouter } from './routes/listingRoutes.js';
import { createReportRouter } from './routes/reportRoutes.js';
import { createExpirySweeper } from './scheduler/expirySweeper.js';
import { createAdvisorService } from './services/advisorService.js';
import { createAuthService } from './services/authService.js';
import { createListingService } from './services/listingService.js';
import { createQueueService } from './services/queueService.js';
import { createReportService } from './services/reportService.js';
import { createClock } from './utils/clock.js';
import { createLogger } from './utils/logger.js';

const API_VERSION = '2.0.0';
const OPTIONS_SUCCESS_STATUS = 204;

function createCorsOptions(allowedOrigins) {
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS policy.`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    optionsSuccessStatus: OPTIONS_SUCCESS_STATUS,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'x-admin-pin',
      'x-admin-token',
      'x-request-id',
    ],
  };
}

function attachServerTimeMiddleware(app, clock) {
  app.use((_req, res, next) => {
    const rawJson = res.json.bind(res);
    res.json = (payload) => {
      if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
        return rawJson({ ...payload, serverNow: clock.nowIso() });
      }
      return rawJson(payload);
    };
    next();
  });
}

function createRouteControllers(deps) {
  const { env, repo, cache, sweeper, clock } = deps;
  const authMiddleware = createAuthMiddleware({ env, repo, clock });
  const adminGuard = createAdminGuard({ env });
  const authController = createAuthController(
    createAuthService({ repo, authMiddleware, adminGuard, clock, env })
  );
  const listingController = createListingController({
    listingService: createListingService({ repo, cache, clock, sweeper }),
    queueService: createQueueService({ repo, clock, sweeper }),
    adminGuard,
  });
  const reportController = createReportController({
    reportService: createReportService({ repo, cache, clock }),
    advisorService: createAdvisorService({ repo }),
    sweeper,
    resetSeedFn: () => repo.resetToSeed(),
  });
  return { authMiddleware, adminGuard, authController, listingController, reportController };
}

function buildReadyHandler({ repo, cache, readyRef }) {
  return async (_req, res) => {
    const dbUp = readyRef.ready ? await repo.ping().catch(() => false) : false;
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

function mountOperationalProbes(app, { repo, cache, readyRef }) {
  const sendHealth = (_req, res) =>
    res.json({
      ok: true,
      data: {
        status: 'ok',
        ready: readyRef.ready,
        db: repo.mode,
        version: API_VERSION,
        uptime: process.uptime(),
      },
      error: null,
    });
  const sendReady = buildReadyHandler({ repo, cache, readyRef });
  app.get('/health', sendHealth);
  app.get('/api/health', sendHealth);
  app.get('/ready', sendReady);
  app.get('/api/ready', sendReady);
}

function mountApiRoutes(app, deps) {
  const { env, cache, repo, logger, clock, forceRateLimits, readyRef } = deps;
  const limiters = createRateLimiters({ env, forceEnable: forceRateLimits });
  const idempotency = createIdempotencyMiddleware({ cache, repo, clock });
  const ctrls = createRouteControllers(deps);
  mountOperationalProbes(app, { repo, cache, readyRef });
  app.use('/api', createAuthRouter({ controller: ctrls.authController, ...ctrls, limiters }));
  app.use(
    '/api',
    createListingRouter({ controller: ctrls.listingController, ...ctrls, limiters, idempotency })
  );
  app.use(
    '/api',
    createReportRouter({ controller: ctrls.reportController, ...ctrls, limiters, idempotency })
  );
  app.use(notFoundHandler);
  app.use(createErrorHandler({ env, logger }));
}

async function initRuntimeDeps(options) {
  const env = loadEnv(options.rawEnv);
  const logger = createLogger({
    level: env.LOG_LEVEL,
    logDir: env.RESOLVED_LOG_DIR,
    enableFile: env.NODE_ENV !== 'test',
    silent: options.silentLogger,
  });
  const cache = createLruTtlCache({ maxBytes: env.CACHE_MAX_BYTES, clock: options.clock });
  const repo = await createRepository({
    dataDir: env.RESOLVED_DATA_DIR,
    dbDriver: env.DB_DRIVER,
    mongoUri: env.MONGODB_URI,
    mongoDbName: env.MONGODB_DB_NAME,
    clock: options.clock,
    isTest: env.NODE_ENV === 'test',
    seedDemoData: env.SEED_DEMO_DATA,
    cache,
  });
  const sweeper = createExpirySweeper({ repo, clock: options.clock });
  await sweeper.runCatchUpSweep();
  if (options.startSweeper) {
    sweeper.start();
  }
  return { env, logger, cache, repo, sweeper };
}

function applyBaseMiddleware(app, runtime, clock) {
  const corsMiddleware = cors(createCorsOptions(runtime.env.ALLOWED_ORIGINS));
  app.set('trust proxy', 1);
  app.use(
    helmet({ contentSecurityPolicy: true, crossOriginResourcePolicy: { policy: 'cross-origin' } })
  );
  app.use(compression({ threshold: COMPRESSION_THRESHOLD_BYTES }));
  app.use(corsMiddleware);
  app.options('*', corsMiddleware);
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  attachServerTimeMiddleware(app, clock);
  app.use(createRequestLoggerMiddleware(runtime.logger));
}

/**
 * Build a complete Express application container with injectable clock, logger, compression, and lifecycle hooks.
 *
 * @param {{ rawEnv?: object, clock?: object, silentLogger?: boolean, startSweeper?: boolean, forceRateLimits?: boolean }} [options] - Bootstrap options.
 * @returns {Promise<{ app: import('express').Express, env: object, repo: object, cache: object, sweeper: object, clock: object, logger: object, close: () => Promise<void> }>} Container bundle.
 */
export async function createApp({
  rawEnv = process.env,
  clock = createClock(),
  silentLogger = false,
  startSweeper = true,
  forceRateLimits = false,
} = {}) {
  const readyRef = { ready: false };
  const runtime = await initRuntimeDeps({ rawEnv, clock, silentLogger, startSweeper });
  const app = express();
  applyBaseMiddleware(app, runtime, clock);
  mountApiRoutes(app, { ...runtime, clock, forceRateLimits, readyRef });
  readyRef.ready = true;
  return {
    app,
    ...runtime,
    clock,
    close: async () => {
      readyRef.ready = false;
      runtime.sweeper.stop();
      await runtime.repo.close();
    },
  };
}
