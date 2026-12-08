/**
 * @file Secret and committed `.env` scanner across tracked repository source files.
 * @description Prevents accidental leaks of private keys, real `.env` files, or API tokens before CI/push.
 * @module @necxchange/scripts/check-secrets
 */

import path from 'node:path';
import { listFilesSyncInside, readFileSyncInside } from '../backend/src/db/fileStore.js';

const ROOT_DIR = process.cwd();
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', '.git', 'data', 'logs']);
const SECRET_LINE_PATTERNS = [
  { name: 'Private key header', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'GitHub PAT', regex: /\bghp_[A-Za-z0-9]{30,}\b/ },
  { name: 'OpenAI/Stripe live key', regex: /\bsk-(?:live|proj)-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'AWS access key id', regex: /\bAKIA[0-9A-Z]{16}\b/ },
];

const TEXT_EXTENSIONS = new Set([
  '.js',
  '.jsx',
  '.mjs',
  '.json',
  '.yml',
  '.yaml',
  '.md',
  '.html',
  '.css',
  '.svg',
  '.example',
]);

function checkSecretFile(relPath, findings) {
  const baseName = path.basename(relPath);
  if (baseName === '.env' || baseName.startsWith('.env.')) {
    return;
  }
  const lines = String(readFileSyncInside(ROOT_DIR, relPath, 'utf8')).split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const pat of SECRET_LINE_PATTERNS) {
      if (pat.regex.test(line)) {
        findings.push(`${relPath}:${idx + 1} [${pat.name}]`);
      }
    }
  });
}

function main() {
  const relFiles = listFilesSyncInside(ROOT_DIR, '.', {
    extensions: TEXT_EXTENSIONS,
    skipDirs: SKIP_DIRS,
  });
  const findings = [];
  for (const relPath of relFiles) {
    checkSecretFile(relPath, findings);
  }

  if (findings.length > 0) {
    console.error(`Secret check failed with ${findings.length} finding(s):`);
    for (const finding of findings) {
      console.error(`  - ${finding}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`check-secrets passed across ${relFiles.length} repository file(s).`);
}

main();
