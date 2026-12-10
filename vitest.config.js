import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    fileParallelism: false,
    include: [
      'shared/tests/**/*.test.{js,jsx}',
      'backend/tests/**/*.test.{js,jsx}',
      'frontend/tests/unit/**/*.test.{js,jsx}',
    ],
    environmentMatchGlobs: [['frontend/tests/unit/**', 'jsdom']],
    setupFiles: ['frontend/tests/unit/setup.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: [
        'shared/src/**/*.js',
        'backend/src/db/**/*.js',
        'backend/src/middleware/**/*.js',
        'backend/src/scheduler/**/*.js',
        'backend/src/services/**/*.js',
        'frontend/src/lib/**/*.js',
        'frontend/src/services/**/*.js',
        'frontend/src/ui/components/**/*.jsx',
      ],
      exclude: [
        '**/*.test.*',
        '**/tests/**',
        // Covered by Playwright E2E
        'frontend/src/ui/screens/**',
      ],
      thresholds: {
        lines: 86,
        functions: 85,
        branches: 77,
        statements: 86,
      },
    },
  },
});
