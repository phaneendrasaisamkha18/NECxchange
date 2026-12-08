/**
 * @file Verifies gzip bundle budgets for production frontend Vite output.
 * @description Ensures initial JS stays <= 200 KB gzip and every lazy route chunk stays <= 80 KB gzip.
 * @module @necxchange/scripts/check-bundle
 */

import path from 'node:path';
import zlib from 'node:zlib';
import { listFilesSyncInside, readFileSyncInside } from '../backend/src/db/fileStore.js';

const KB_DIVISOR = 1024;
const MAX_ENTRY_GZIP_KB = 200;
const MAX_CHUNK_GZIP_KB = 80;
const DIST_ASSETS_REL = 'frontend/dist/assets';
const JS_EXTENSION_SET = new Set(['.js']);

function measureAssetGzipKb(relPath) {
  const raw = readFileSyncInside(process.cwd(), relPath, 'buffer');
  return zlib.gzipSync(raw).length / KB_DIVISOR;
}

function collectJsAssets() {
  const relFiles = listFilesSyncInside(process.cwd(), DIST_ASSETS_REL, {
    extensions: JS_EXTENSION_SET,
  });
  if (relFiles.length === 0) {
    throw new Error(`No JS assets found under ${DIST_ASSETS_REL}. Run "npm run build" first.`);
  }
  return relFiles
    .map((relPath) => ({ name: path.basename(relPath), gzipKb: measureAssetGzipKb(relPath) }))
    .sort((first, second) => second.gzipKb - first.gzipKb);
}

function verifyBundleBudgets() {
  const assets = collectJsAssets();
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
