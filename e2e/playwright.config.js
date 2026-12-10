import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const E2E_ADMIN_PIN = process.env.E2E_ADMIN_PIN || 'test-faculty-9481';

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.js',
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    reducedMotion: 'reduce',
  },
  webServer: [
    {
      command: 'node backend/src/server.js',
      cwd: ROOT_DIR,
      url: 'http://127.0.0.1:4174/api/health',
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        NODE_ENV: 'test',
        PORT: '4174',
        CORS_ORIGIN: 'http://127.0.0.1:4173',
        JWT_SECRET: 'e2e_test_jwt_minimum_32_characters_for_playwright',
        ADMIN_PIN: E2E_ADMIN_PIN,
        DATA_DIR: './backend/data-e2e',
        LOG_DIR: './backend/logs-e2e',
      },
    },
    {
      command: 'npm --workspace=frontend run dev -- --host 127.0.0.1 --port 4173',
      cwd: ROOT_DIR,
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        VITE_API_BASE_URL: 'http://127.0.0.1:4174/api',
      },
    },
  ],
});
