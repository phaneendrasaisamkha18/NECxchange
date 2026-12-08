/**
 * @file Idempotent local environment bootstrap script (`npm run setup`).
 * @description Copies `backend/env.example` and `frontend/env.example` into `.env` files cleanly via `fileStore.js`.
 * @module @necxchange/scripts/setup
 */

import crypto from 'node:crypto';
import { copyIfMissingSyncInside } from '../backend/src/db/fileStore.js';

const ROOT_DIR = process.cwd();
const JWT_SECRET_BYTES = 32;
const PLACEHOLDER_JWT = 'replace-with-32-plus-char-random-hex-secret';

function ensureFromTemplate(srcRel, destRel, transformFn) {
  const created = copyIfMissingSyncInside(ROOT_DIR, srcRel, destRel, transformFn);
  console.log(created ? `Generated ${destRel} from ${srcRel}` : `Keeping existing ${destRel}`);
}

function main() {
  const secret = crypto.randomBytes(JWT_SECRET_BYTES).toString('hex');
  ensureFromTemplate('backend/env.example', 'backend/.env', (raw) =>
    raw.replace(PLACEHOLDER_JWT, secret)
  );
  ensureFromTemplate('frontend/env.example', 'frontend/.env');
  console.log('Setup complete. Run `npm run dev` to start backend (:4000) and frontend (:5173).');
}

main();
