/**
 * @file HTTP server entrypoint with `.env` bootstrap and graceful SIGINT/SIGTERM teardown.
 * @description Starts the NECxchange Express API and drains active timers cleanly on shutdown.
 * @module @necxchange/backend/server
 */

import 'dotenv/config';
import { createApp } from './app.js';

const BIND_HOST = '0.0.0.0';

async function startServer() {
  const { app, env, logger, close } = await createApp({ startSweeper: true });
  const server = app.listen(env.PORT, BIND_HOST, () => {
    logger.info('backend_listening', { host: BIND_HOST, port: env.PORT, nodeEnv: env.NODE_ENV });
  });

  async function handleSignal(signal) {
    logger.info('shutdown_signal', { signal });
    await close();
    server.close(() => {
      process.exit(0);
    });
  }

  process.on('SIGINT', () => handleSignal('SIGINT'));
  process.on('SIGTERM', () => handleSignal('SIGTERM'));
}

void startServer();
