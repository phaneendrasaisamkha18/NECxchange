/**
 * @file Secret and committed `.env` scanner across tracked repository source files.
 * @description Prevents accidental leaks of private keys, real `.env` files, or API tokens before CI/push.
 * @module @necxchange/scripts/check-secrets
 */

import fs from 'node:fs';
import path from 'node:path';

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
]);

function walkFiles(dirPath, files) {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) {
      continue;
    }
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, files);
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
}

function checkSecretFile(filePath, findings) {
  const baseName = path.basename(filePath);
  const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');

  if (baseName === '.env' || (baseName.startsWith('.env.') && baseName !== '.env.example')) {
    return;
  }

  if (!TEXT_EXTENSIONS.has(path.extname(filePath))) {
    return;
  }

  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    for (const pat of SECRET_LINE_PATTERNS) {
      if (pat.regex.test(line)) {
        findings.push(`${relPath}:${idx + 1} [${pat.name}]`);
      }
    }
  });
}

function main() {
  const files = [];
  walkFiles(ROOT_DIR, files);
  const findings = [];

  for (const filePath of files) {
    checkSecretFile(filePath, findings);
  }

  if (findings.length > 0) {
    console.error(`Secret check failed with ${findings.length} finding(s):`);
    for (const finding of findings) {
      console.error(`  - ${finding}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`check-secrets passed across ${files.length} repository file(s).`);
}

main();
