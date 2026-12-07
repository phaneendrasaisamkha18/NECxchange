/**
 * @file Concurrent monorepo dev launcher (`npm run dev`).
 * @description Starts the backend Express API and frontend Vite dev server together with clean shutdown.
 * @module @necxchange/scripts/dev
 */

import { spawn } from 'node:child_process';

const IS_WIN = process.platform === 'win32';
const NPM_BIN = IS_WIN ? 'npm.cmd' : 'npm';

function launchWorkspace(workspace) {
  return spawn(NPM_BIN, ['--workspace', workspace, 'run', 'dev'], {
    stdio: 'inherit',
    shell: IS_WIN,
  });
}

function main() {
  const backendProc = launchWorkspace('backend');
  const frontendProc = launchWorkspace('frontend');
  const children = [backendProc, frontendProc];

  function shutdown(signal) {
    for (const child of children) {
      if (!child.killed) {
        child.kill(signal);
      }
    }
    process.exit(0);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  for (const child of children) {
    child.on('exit', (code) => {
      if (code && code !== 0) {
        shutdown('SIGTERM');
        process.exitCode = code;
      }
    });
  }
}

main();
