/**
 * @file HTTP server entrypoint with timeouts, `.env` bootstrap, and graceful SIGINT/SIGTERM drain.
 * @description Configures HTTP keepAlive/headers/request timeouts and cleanly drains connections before closing Mongo.
 * @module @necxchange/backend/server
 */

import 'dotenv/config';
import { createApp } from './app.js';
import {
  HEADERS_TIMEOUT_MS,
  KEEP_ALIVE_TIMEOUT_MS,
  REQUEST_TIMEOUT_MS,
  SHUTDOWN_FORCE_MS,
} from './config/constants.js';

const BIND_HOST = '0.0.0.0';

function applyServerTimeouts(server) {
  Object.assign(server, {
    keepAliveTimeout: KEEP_ALIVE_TIMEOUT_MS,
    headersTimeout: HEADERS_TIMEOUT_MS,
    requestTimeout: REQUEST_TIMEOUT_MS,
  });
}

function attachGracefulShutdown({ server, logger, close }) {
  let shuttingDown = false;
  const handleSignal = (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info('shutdown_signal', { signal });
    const forceTimer = setTimeout(() => process.exit(1), SHUTDOWN_FORCE_MS);
    forceTimer.unref();
    server.close(async () => {
      await close();
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };
  process.on('SIGINT', () => handleSignal('SIGINT'));
  process.on('SIGTERM', () => handleSignal('SIGTERM'));
}

async function startServer() {
  const { app, env, logger, close } = await createApp({ startSweeper: true });
  const server = app.listen(env.PORT, BIND_HOST, () => {
    logger.info('backend_listening', {
      host: BIND_HOST,
      port: env.PORT,
      nodeEnv: env.NODE_ENV,
      dbDriver: env.DB_DRIVER,
    });
  });
  applyServerTimeouts(server);
  attachGracefulShutdown({ server, logger, close });
}

void startServer();
