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
        'backend/src/services/**/*.js',
        'frontend/src/lib/**/*.js',
        'frontend/src/services/**/*.js',
        'frontend/src/ui/components/**/*.jsx',
      ],
      exclude: ['**/*.test.*', '**/tests/**', 'frontend/src/services/api/**'],
      thresholds: {
        lines: 80,
        functions: 70,
        branches: 68,
        statements: 80,
      },
    },
  },
});
