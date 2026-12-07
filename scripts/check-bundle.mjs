/**
 * @file Verifies gzip bundle budgets for production frontend Vite output.
 * @description Ensures initial JS stays <= 200 KB gzip and every lazy route chunk stays <= 80 KB gzip.
 * @module @necxchange/scripts/check-bundle
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const KB_DIVISOR = 1024;
const MAX_ENTRY_GZIP_KB = 200;
const MAX_CHUNK_GZIP_KB = 80;
const DIST_ASSETS = path.resolve(process.cwd(), 'frontend', 'dist', 'assets');

function measureFileGzipKb(filePath) {
  const raw = fs.readFileSync(filePath);
  return zlib.gzipSync(raw).length / KB_DIVISOR;
}

function collectJsAssets(assetsDir) {
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Missing build directory: ${assetsDir}. Run "npm run build" first.`);
  }
  return fs
    .readdirSync(assetsDir)
    .filter((name) => name.endsWith('.js'))
    .map((name) => ({ name, gzipKb: measureFileGzipKb(path.join(assetsDir, name)) }))
    .sort((first, second) => second.gzipKb - first.gzipKb);
}

function verifyBundleBudgets() {
  const assets = collectJsAssets(DIST_ASSETS);
  if (assets.length === 0) {
    throw new Error('No JavaScript bundles found in frontend/dist/assets.');
  }

  const violations = [];
  for (const asset of assets) {
    const isEntry = asset.name.startsWith('index-');
    const limitKb = isEntry ? MAX_ENTRY_GZIP_KB : MAX_CHUNK_GZIP_KB;
    if (asset.gzipKb > limitKb) {
      violations.push(`${asset.name}: ${asset.gzipKb.toFixed(2)} KB gzip > ${limitKb} KB budget`);
    }
  }

  const entry = assets.find((item) => item.name.startsWith('index-'));
  const entryReport = entry ? `${entry.name} (${entry.gzipKb.toFixed(2)} KB gzip)` : 'none';
  process.stdout.write(`check-bundle verified ${assets.length} JS chunks; entry: ${entryReport}\n`);

  if (violations.length > 0) {
    throw new Error(`Bundle size budget exceeded:\n${violations.join('\n')}`);
  }
}

verifyBundleBudgets();
