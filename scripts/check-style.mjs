/**
 * @file Repository style, typography, banned-token, emoji, gradient, and UI-copy build gate.
 * @description Scans shared, frontend, backend, docs, SVGs, and README.md and fails non-zero on violations.
 * @module @necxchange/scripts/check-style
 */

import { listFilesSyncInside, readFileSyncInside } from '../backend/src/db/fileStore.js';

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

const MONO_ALLOWED_FILES = new Set([
  'frontend/src/ui/components/IdText.jsx',
  'frontend/src/ui/components/OtpCode.jsx',
]);

const BANNED_STYLE_RULES = [
  { name: 'Emoji characters', regex: /\p{Extended_Pictographic}/u },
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
  { name: 'Banned decorative AI lucide icons', regex: /\b(?:Sparkles|Wand|Wand2|Bot)\b/ },
  { name: 'Off-brief policy phrase', regex: /UN\s+SDG\s+12/i },
  { name: 'Banned serif font utility', regex: /\bfont-serif\b/ },
];

const UI_COPY_BAN_RULES = [
  { name: 'Banned internal FIFO jargon in UI', regex: /\bFIFO\b/ },
  { name: 'Banned Prototype wording in UI', regex: /\bPrototype\b/i },
  { name: 'Banned Governance Console title in UI', regex: /Governance Console/i },
];

function matchRulesOnLine({ relPath, lineText, lineNum, rules }, violations) {
  for (const rule of rules) {
    if (rule.regex.test(lineText)) {
      violations.push(
        `${relPath}:${lineNum} [${rule.name}] ${lineText.trim().slice(0, MAX_PREVIEW_CHARS)}`
      );
    }
  }
}

function checkLineRules(relPath, lines, violations) {
  const isMonoRestricted = relPath.startsWith('frontend/src/') && !MONO_ALLOWED_FILES.has(relPath);
  const isUiSource = relPath.startsWith('frontend/src/ui/');
  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    matchRulesOnLine({ relPath, lineText, lineNum, rules: BANNED_STYLE_RULES }, violations);
    if (isMonoRestricted && /\bfont-mono\b/.test(lineText)) {
      violations.push(
        `${relPath}:${lineNum} [font-mono outside IdText/OtpCode] ${lineText.trim().slice(0, MAX_PREVIEW_CHARS)}`
      );
    }
    if (isUiSource) {
      matchRulesOnLine({ relPath, lineText, lineNum, rules: UI_COPY_BAN_RULES }, violations);
    }
  });
}

function scanSingleFile(relPath, violations) {
  const normalized = relPath.replace(/\\/g, '/');
  const lines = readFileSyncInside(ROOT_DIR, relPath).split(/\r?\n/);
  checkLineRules(normalized, lines, violations);
}

function main() {
  const relFiles = [];
  for (const relTarget of SCAN_ROOTS) {
    relFiles.push(
      ...listFilesSyncInside(ROOT_DIR, relTarget, {
        extensions: SCAN_EXTENSIONS,
        skipDirs: SKIP_DIRS,
      })
    );
  }

  const violations = [];
  for (const relPath of relFiles) {
    scanSingleFile(relPath, violations);
  }

  if (violations.length > 0) {
    console.error(`Style check failed with ${violations.length} violation(s):`);
    for (const msg of violations) {
      console.error(`  - ${msg}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`check-style passed across ${relFiles.length} file(s) with 0 violations.`);
}

main();
