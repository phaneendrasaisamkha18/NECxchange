/**
 * @file Unified local & CI verification runner executing format, lint, style, security, build, coverage, and E2E.
 * @description Invokes every quality gate sequentially using shell-safe cross-platform stdio.
 * @module @necxchange/scripts/verify
 */

import { execSync } from 'node:child_process';

const VERIFY_STEPS = [
  'npm run format:check',
  'npm run lint',
  'npm run check:style',
  'npm run quality:cycles',
  'npm run quality:unused',
  'npm run check:secrets',
  'npm run build',
  'npm run check:bundle',
  'npm run test:coverage',
  'npm run audit',
  'npm run test:e2e',
];

function runFullVerify() {
  for (const command of VERIFY_STEPS) {
    process.stdout.write(`\n>>> ${command}\n`);
    execSync(command, { stdio: 'inherit' });
  }
  process.stdout.write('\nAll verification gates passed.\n');
}

runFullVerify();
