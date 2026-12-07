/**
 * @file HTTP server entrypoint with `.env` bootstrap and graceful SIGINT/SIGTERM teardown.
 * @description Starts the NECxchange Express API and drains active timers cleanly on shutdown.
 * @module @necxchange/backend/server
 */

import 'dotenv/config';
import { createApp } from './app.js';

async function startServer() {
  const { app, env, logger, close } = await createApp({ startSweeper: true });
  const server = app.listen(env.PORT, () => {
    logger.info('backend_listening', { port: env.PORT, nodeEnv: env.NODE_ENV });
  });

  function handleSignal(signal) {
    logger.info('shutdown_signal', { signal });
    close();
    server.close(() => {
      process.exit(0);
    });
  }

  process.on('SIGINT', () => handleSignal('SIGINT'));
  process.on('SIGTERM', () => handleSignal('SIGTERM'));
}

void startServer();
