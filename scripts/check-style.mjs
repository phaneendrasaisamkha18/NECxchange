/**
 * @file Repository style, banned-token, emoji, gradient, and AI-cliche build gate.
 * @description Scans shared, frontend, backend, docs, SVGs, and README.md and fails non-zero on violations.
 * @module @necxchange/scripts/check-style
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const MAX_PREVIEW_CHARS = 120;
const SCAN_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.css', '.html', '.md', '.svg']);
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.git',
  'playwright-report',
  'test-results',
]);

const SCAN_ROOTS = [
  'shared/src',
  'frontend/src',
  'frontend/public',
  'frontend/index.html',
  'backend/src',
  'docs',
  'README.md',
];

const BANNED_STYLE_RULES = [
  {
    name: 'Emoji characters',
    regex: /\p{Extended_Pictographic}/u,
  },
  {
    name: 'Banned Tailwind colors (purple/violet/fuchsia/pink/indigo)',
    regex:
      /\b(?:bg|text|border|ring|from|via|to|fill|stroke)-(?:purple|violet|fuchsia|pink|indigo)-\d{2,3}\b/,
  },
  {
    name: 'CSS/Tailwind gradients',
    regex:
      /(?:^|[\s"'`])(?:bg-gradient-|from-|via-|to-)[a-z0-9[\]-]|(?:linear|radial|conic)-gradient\(/,
  },
  {
    name: 'Glow shadows or pulse animations',
    regex: /\b(?:animate-pulse|animate-bounce|backdrop-blur)/,
  },
  {
    name: 'Banned decorative AI lucide icons',
    regex: /\b(?:Sparkles|Wand|Wand2|Bot)\b/,
  },
  {
    name: 'Off-brief policy phrase',
    regex: /UN\s+SDG\s+12/i,
  },
];

function collectFiles(entryPath, output) {
  if (!fs.existsSync(entryPath)) {
    return;
  }
  const stat = fs.statSync(entryPath);
  if (stat.isFile()) {
    const ext = path.extname(entryPath);
    if (SCAN_EXTENSIONS.has(ext)) {
      output.push(entryPath);
    }
    return;
  }
  if (!stat.isDirectory()) {
    return;
  }
  const baseName = path.basename(entryPath);
  if (SKIP_DIRS.has(baseName)) {
    return;
  }
  for (const child of fs.readdirSync(entryPath)) {
    collectFiles(path.join(entryPath, child), output);
  }
}

function scanSingleFile(filePath, violations) {
  const relPath = path.relative(ROOT_DIR, filePath).replace(/\\/g, '/');
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  lines.forEach((lineText, idx) => {
    for (const rule of BANNED_STYLE_RULES) {
      if (rule.name === 'Banned decorative AI lucide icons' && relPath === 'docs/DECISIONS.md') {
        continue;
      }
      if (rule.regex.test(lineText)) {
        violations.push(
          `${relPath}:${idx + 1} [${rule.name}] ${lineText.trim().slice(0, MAX_PREVIEW_CHARS)}`
        );
      }
    }
  });
}

function main() {
  const files = [];
  for (const relTarget of SCAN_ROOTS) {
    collectFiles(path.resolve(ROOT_DIR, relTarget), files);
  }

  const violations = [];
  for (const filePath of files) {
    scanSingleFile(filePath, violations);
  }

  if (violations.length > 0) {
    console.error(`Style check failed with ${violations.length} violation(s):`);
    for (const msg of violations) {
      console.error(`  - ${msg}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`check-style passed across ${files.length} file(s) with 0 violations.`);
}

main();
