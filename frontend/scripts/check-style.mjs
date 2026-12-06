import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(frontendRoot, '..');

const TEXT_EXTENSIONS = new Set(['.js', '.jsx', '.mjs', '.css', '.html', '.md']);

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

const filesToScan = [
  ...collectFiles(path.join(frontendRoot, 'src')),
  ...collectFiles(path.join(frontendRoot, 'index.html')),
  ...collectFiles(path.join(frontendRoot, 'README.md')),
  ...collectFiles(path.join(repoRoot, 'README.md')),
];

const RULES = [
  {
    name: 'Emoji detected',
    pattern: /\p{Emoji_Presentation}/u,
  },
  {
    name: 'Banned Tailwind color (purple/violet/fuchsia/pink/indigo)',
    pattern:
      /\b(?:bg|text|border|ring|fill|stroke|outline|shadow|accent|decoration|divide|placeholder|from|via|to)-(?:purple|violet|fuchsia|pink|indigo)(?:-[\w/[\]#]+)?\b/,
  },
  {
    name: 'Banned Tailwind gradient class',
    pattern:
      /\bbg-gradient(?:-[a-z0-9-]+)?\b|\b(?:from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black|transparent|current|primary|navy|canvas|forest|accent|success|danger|\[#)[a-z0-9#[\]/%-]*\b/,
  },
  {
    name: 'Banned glow shadow or animate-pulse',
    pattern: /\banimate-pulse\b|\bshadow-glow\b|\bdrop-shadow-glow\b|shadow-\[[^\]]*0_0_/,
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

const violations = [];

for (const filePath of filesToScan) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const relPath = path.relative(repoRoot, filePath);

  lines.forEach((line, idx) => {
    for (const rule of RULES) {
      if (rule.pattern.test(line)) {
        violations.push(`${relPath}:${idx + 1}: [${rule.name}] ${line.trim()}`);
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
