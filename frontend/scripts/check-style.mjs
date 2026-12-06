import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendRoot, '..');

const TEXT_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.css', '.html', '.md', '.svg']);

function collectFiles(targetPath) {
  if (!fs.existsSync(targetPath)) return [];
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) return [targetPath];
  const results = [];
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(targetPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (TEXT_EXTENSIONS.has(path.extname(entry.name))) {
      results.push(full);
    }
  }
  return results;
}

const srcAndHtmlFiles = [
  ...collectFiles(path.join(frontendRoot, 'src')),
  ...collectFiles(path.join(frontendRoot, 'index.html')),
];

const filesToScan = [
  ...srcAndHtmlFiles,
  ...collectFiles(path.join(frontendRoot, 'tailwind.config.js')),
  ...collectFiles(path.join(frontendRoot, 'README.md')),
  ...collectFiles(path.join(repoRoot, 'README.md')),
];

const GENERAL_RULES = [
  {
    name: 'Emoji detected',
    pattern: /\p{Emoji_Presentation}/u,
  },
  {
    name: 'Banned color family (purple/violet/fuchsia/pink/indigo)',
    pattern:
      /\b(?:bg|text|border|ring|fill|stroke|outline|shadow|accent|decoration|divide|placeholder|from|via|to)-(?:purple|violet|fuchsia|pink|indigo)(?:-[\w/[\]#]+)?\b|\b(?:purple|violet|fuchsia|pink|indigo)-\d{2,3}\b/i,
  },
  {
    name: 'Banned gradient or gradient mask',
    pattern:
      /\bbg-gradient(?:-[a-z0-9-]+)?\b|\b(?:from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black|transparent|current|primary|navy|canvas|vellum|paper|brass|ink|crimson|forest|accent|success|danger|\[#)[a-z0-9#[\]/%-]*\b|linear-gradient\s*\(|radial-gradient\s*\(|conic-gradient\s*\(|<linearGradient\b|<radialGradient\b|mask(?:-image|Image)\s*:[^;]*gradient/i,
  },
  {
    name: 'Banned glow shadow or animate-pulse',
    pattern:
      /\banimate-pulse\b|\bshadow-glow\b|\bdrop-shadow-glow\b|\bdrop-shadow-\[|\bbox-shadow\s*:\s*[^;]*(?:1[2-9]|[2-9]\d)px|\bshadow-\[[^\]]*0_0_/,
  },
  {
    name: 'Banned glassmorphism (backdrop-blur)',
    pattern: /\bbackdrop-blur(?:-[a-z0-9[\]]+)?\b|backdrop-filter\s*:/i,
  },
  {
    name: 'Banned AI icon from lucide-react',
    pattern: /\b(?:Sparkles|Sparkle|Wand|Wand2|Bot|BotMessageSquare|BrainCircuit|Stars)\b/,
  },
  {
    name: 'Prohibited "UN SDG 12" text',
    pattern: /\bUN\s+SDG\s*12\b/i,
  },
];

const RAW_HEX_PATTERN = /#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{1}|[0-9A-Fa-f]{3}|[0-9A-Fa-f]{5})?\b/;
const LEGACY_OR_UNLISTED_FONT_PATTERN =
  /\b(?:Inter|Source Serif 4|JetBrains Mono|Roboto|Arial|Helvetica Neue|Helvetica|Times New Roman|Cambria|Courier New)\b/;
const SUB_12PX_PATTERN = /\btext-\[(?:[1-9]|10|11)px\]/;

const violations = [];

for (const filePath of filesToScan) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const relPath = path.relative(repoRoot, filePath).replace(/\\/g, '/');
  const isSourceOrHtml = relPath.startsWith('frontend/src/') || relPath === 'frontend/index.html';
  const isTokenConfig = relPath === 'frontend/tailwind.config.js';
  const isSketchFile = relPath.startsWith('frontend/src/ui/components/sketches/');

  lines.forEach((line, idx) => {
    for (const rule of GENERAL_RULES) {
      if (rule.pattern.test(line)) {
        violations.push(`${relPath}:${idx + 1}: [${rule.name}] ${line.trim()}`);
      }
    }

    if (isSourceOrHtml) {
      const hexMatch = line.match(RAW_HEX_PATTERN);
      if (hexMatch) {
        violations.push(
          `${relPath}:${idx + 1}: [Raw hex outside tailwind.config.js (${hexMatch[0]})] ${line.trim()}`
        );
      }
      if (SUB_12PX_PATTERN.test(line)) {
        violations.push(`${relPath}:${idx + 1}: [Font size below 12px] ${line.trim()}`);
      }
    }

    if (isSourceOrHtml || isTokenConfig) {
      if (LEGACY_OR_UNLISTED_FONT_PATTERN.test(line)) {
        violations.push(`${relPath}:${idx + 1}: [Disallowed font family] ${line.trim()}`);
      }
    }

    if (isSketchFile) {
      const opacityMatch = line.match(
        /\b(?:SKETCH_OPACITY(?:_ADMIN)?\s*=\s*|opacity\s*[:=]\s*\{?\s*)(0?\.\d+|1(?:\.0+)?)/
      );
      if (opacityMatch && Number(opacityMatch[1]) > 0.055) {
        violations.push(
          `${relPath}:${idx + 1}: [Sketch opacity (${opacityMatch[1]}) exceeds 0.055] ${line.trim()}`
        );
      }
    }
  });
}

if (violations.length > 0) {
  console.error('Style & governance check failed with the following violations:');
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(`check:style passed cleanly across ${filesToScan.length} files.`);
