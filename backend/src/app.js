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

function createCorsOptions(allowedOrigins) {
  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS policy.`));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-pin', 'x-admin-token', 'x-request-id'],
  };
}

function mountApiRoutes(app, deps) {
  const { env, repo, cache, sweeper, clock, logger, forceRateLimits } = deps;
  const authMiddleware = createAuthMiddleware({ env, repo, clock });
  const adminGuard = createAdminGuard({ env });
  const limiters = createRateLimiters({ env, forceEnable: forceRateLimits });

  const authController = createAuthController(createAuthService({ repo, authMiddleware, adminGuard, clock, env }));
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

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, data: { status: 'ok', version: API_VERSION, uptime: process.uptime() }, error: null });
  });
  app.get('/api/ready', (_req, res) => {
    res.json({ ok: true, data: { ready: true, cache: cache.metrics() }, error: null });
  });
  app.use('/api', createAuthRouter({ controller: authController, authMiddleware, adminGuard, limiters }));
  app.use('/api', createListingRouter({ controller: listingController, authMiddleware, limiters }));
  app.use('/api', createReportRouter({ controller: reportController, authMiddleware, adminGuard, limiters }));
  app.use(notFoundHandler);
  app.use(createErrorHandler({ env, logger }));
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
  const env = loadEnv(rawEnv);
  const logger = createLogger({
    level: env.LOG_LEVEL,
    logDir: env.RESOLVED_LOG_DIR,
    enableFile: env.NODE_ENV !== 'test',
    silent: silentLogger,
  });
  const cache = createLruTtlCache({ clock });
  const repo = await createRepository({ dataDir: env.RESOLVED_DATA_DIR, clock, isTest: env.NODE_ENV === 'test', cache });
  const sweeper = createExpirySweeper({ repo, clock });
  if (startSweeper) {
    sweeper.start();
  }

  const app = express();
  app.use(helmet({ contentSecurityPolicy: true }));
  app.use(cors(createCorsOptions(env.ALLOWED_ORIGINS)));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(createRequestLoggerMiddleware(logger));
  mountApiRoutes(app, { env, repo, cache, sweeper, clock, logger, forceRateLimits });

  return { app, env, repo, cache, sweeper, clock, logger, close: () => sweeper.stop() };
}
