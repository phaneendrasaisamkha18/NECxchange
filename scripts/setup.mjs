/**
 * @file Idempotent local environment bootstrap script (`npm run setup`).
 * @description Copies `backend/env.example` and `frontend/env.example` into `.env` files when missing without overwriting.
 * @module @necxchange/scripts/setup
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const JWT_SECRET_BYTES = 32;
const PLACEHOLDER_JWT = 'replace-with-32-plus-char-random-hex-secret';

function copyTemplateIfMissing(templateRelPath, targetRelPath, transformFn) {
  const sourcePath = path.resolve(ROOT_DIR, templateRelPath);
  const destPath = path.resolve(ROOT_DIR, targetRelPath);
  if (fs.existsSync(destPath)) {
    console.log(`Keeping existing ${targetRelPath}`);
    return;
  }
  const templateContent = fs.readFileSync(sourcePath, 'utf8');
  const nextContent = transformFn ? transformFn(templateContent) : templateContent;
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, nextContent, 'utf8');
  console.log(`Generated ${targetRelPath} from ${templateRelPath}`);
}

function main() {
  const secret = crypto.randomBytes(JWT_SECRET_BYTES).toString('hex');

  copyTemplateIfMissing('backend/env.example', 'backend/.env', (raw) =>
    raw.replace(PLACEHOLDER_JWT, secret)
  );
  copyTemplateIfMissing('frontend/env.example', 'frontend/.env');
  console.log('Setup complete. Run `npm run dev` to start backend (:4000) and frontend (:5173).');
}

main();
