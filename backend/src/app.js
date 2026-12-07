/**
 * @file Express application composition factory with security middleware, dependency injection, and teardown.
 * @description Wires Helmet, CORS, rate limits, LRU+TTL cache, min-heap sweeper, controllers, and API routes.
 * @module @necxchange/backend/app
 */

import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createLruTtlCache } from './cache/lruTtlCache.js';
import { loadEnv } from './config/env.js';
import { createAuthController } from './controllers/authController.js';
import { createListingController } from './controllers/listingController.js';
import { createReportController } from './controllers/reportController.js';
import { createRepository } from './db/repository.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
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

const JSON_BODY_LIMIT = '700kb';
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
      'x-admin-pin',
      'x-admin-token',
      'x-request-id',
    ],
  };
}

function createRouteControllers(deps) {
  const { env, repo, cache, sweeper, clock } = deps;
  const authMiddleware = createAuthMiddleware({ env, repo, clock });
  const adminGuard = createAdminGuard({ env });
  const authController = createAuthController(
    createAuthService({ repo, authMiddleware, adminGuard, clock, env })
  );
  const listingController = createListingController({
    listingService: createListingService({ repo, cache, clock }),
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

function mountApiRoutes(app, deps) {
  const { env, cache, repo, logger, forceRateLimits } = deps;
  const limiters = createRateLimiters({ env, forceEnable: forceRateLimits });
  const ctrls = createRouteControllers(deps);
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      data: { status: 'ok', version: API_VERSION, storage: repo.mode, uptime: process.uptime() },
      error: null,
    });
  });
  app.get('/api/ready', (_req, res) => {
    res.json({ ok: true, data: { ready: true, cache: cache.metrics() }, error: null });
  });
  app.use('/api', createAuthRouter({ controller: ctrls.authController, ...ctrls, limiters }));
  app.use('/api', createListingRouter({ controller: ctrls.listingController, ...ctrls, limiters }));
  app.use('/api', createReportRouter({ controller: ctrls.reportController, ...ctrls, limiters }));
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
  const cache = createLruTtlCache({ clock: options.clock });
  const repo = await createRepository({
    dataDir: env.RESOLVED_DATA_DIR,
    mongoUri: env.MONGODB_URI,
    mongoDbName: env.MONGODB_DB_NAME,
    clock: options.clock,
    isTest: env.NODE_ENV === 'test',
    cache,
  });
  const sweeper = createExpirySweeper({ repo, clock: options.clock });
  if (options.startSweeper) {
    sweeper.start();
  }
  return { env, logger, cache, repo, sweeper };
}

/**
 * Build a complete Express application container with injectable clock, logger, and test flags.
 *
 * @param {{ rawEnv?: object, clock?: object, silentLogger?: boolean, startSweeper?: boolean, forceRateLimits?: boolean }} [options] - Bootstrap options.
 * @returns {Promise<{ app: import('express').Express, env: object, repo: object, cache: object, sweeper: object, clock: object, logger: object, close: () => void }>} Container bundle.
 */
export async function createApp({
  rawEnv = process.env,
  clock = createClock(),
  silentLogger = false,
  startSweeper = true,
  forceRateLimits = false,
} = {}) {
  const runtime = await initRuntimeDeps({ rawEnv, clock, silentLogger, startSweeper });
  const app = express();
  const corsMiddleware = cors(createCorsOptions(runtime.env.ALLOWED_ORIGINS));
  app.set('trust proxy', 1);
  app.use(
    helmet({ contentSecurityPolicy: true, crossOriginResourcePolicy: { policy: 'cross-origin' } })
  );
  app.use(corsMiddleware);
  app.options('*', corsMiddleware);
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(createRequestLoggerMiddleware(runtime.logger));
  mountApiRoutes(app, { ...runtime, clock, forceRateLimits });
  return {
    app,
    ...runtime,
    clock,
    close: () => {
      runtime.sweeper.stop();
      return runtime.repo.close();
    },
  };
}
