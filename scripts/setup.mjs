/**
 * @file Idempotent local environment bootstrap script (`npm run setup`).
 * @description Creates backend/.env and frontend/.env if absent with fresh CSPRNG JWT secret.
 * @module @necxchange/scripts/setup
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const JWT_SECRET_BYTES = 32;

function ensureEnvFile(targetRelPath, contents) {
  const fullPath = path.resolve(ROOT_DIR, targetRelPath);
  if (fs.existsSync(fullPath)) {
    console.log(`Keeping existing ${targetRelPath}`);
    return;
  }
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, contents, 'utf8');
  console.log(`Generated ${targetRelPath}`);
}

function main() {
  const secret = crypto.randomBytes(JWT_SECRET_BYTES).toString('hex');

  ensureEnvFile(
    'backend/.env',
    [
      'NODE_ENV=development',
      'PORT=4000',
      'CORS_ORIGIN=http://localhost:5173',
      'ADMIN_PIN=2026',
      `JWT_SECRET=${secret}`,
      'DATA_DIR=./data',
      'LOG_LEVEL=info',
      'LOG_DIR=./logs',
      '',
    ].join('\n')
  );

  ensureEnvFile('frontend/.env', ['VITE_API_BASE_URL=http://localhost:4000/api', ''].join('\n'));
  console.log('Setup complete. Run `npm run dev` to start backend (:4000) and frontend (:5173).');
}

main();
