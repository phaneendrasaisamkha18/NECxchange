/**
 * @file Validated path-confined filesystem gateway (`resolveInside`) used across backend storage, logs, and CLI scripts.
 * @description Rejects traversal (`..`), absolute paths, null bytes, and symlink escapes before performing atomic writes or reads.
 * @module @necxchange/backend/db/fileStore
 */

import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { RENAME_MAX_RETRIES, RENAME_RETRY_DELAY_MS } from '../config/constants.js';

const TEMP_MAX_WAIT_STEP = 1;

function assertValidRelativeToken(targetName) {
  if (typeof targetName !== 'string' || targetName.length === 0) {
    throw new Error('File path must be a non-empty relative string.');
  }
  if (targetName.includes('\0')) {
    throw new Error('Path contains illegal null byte.');
  }
  const hasAbsolutePrefix =
    path.isAbsolute(targetName) ||
    /^[A-Za-z]:/.test(targetName) ||
    targetName.startsWith('/') ||
    targetName.startsWith('\\');
  if (hasAbsolutePrefix) {
    throw new Error(`Absolute path disallowed: ${targetName}`);
  }
}

function findNearestExistingPath(startPath, stopAtPath) {
  let cursor = startPath;
  while (cursor && cursor !== stopAtPath && !fsSync.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) {
      break;
    }
    cursor = parent;
  }
  return cursor;
}

function assertNoSymlinkEscape(resolvedBase, candidate) {
  if (!fsSync.existsSync(resolvedBase)) {
    return;
  }
  const realBase = fsSync.realpathSync(resolvedBase);
  const existing = findNearestExistingPath(candidate, resolvedBase);
  if (!fsSync.existsSync(existing)) {
    return;
  }
  const realTarget = fsSync.realpathSync(existing);
  const realRel = path.relative(realBase, realTarget);
  if (realRel === '..' || realRel.startsWith(`..${path.sep}`) || path.isAbsolute(realRel)) {
    throw new Error(`Symlink escapes base directory: ${candidate}`);
  }
}

/**
 * Resolve a relative filename safely inside `baseDir`, blocking traversal, absolute paths, null bytes, and symlink escapes.
 *
 * @param {string} baseDir - Trusted root directory.
 * @param {string} targetName - Relative path or filename inside `baseDir`.
 * @returns {string} Validated resolved path inside `baseDir`.
 * @throws {Error} When path violates confinement rules.
 */
export function resolveInside(baseDir, targetName) {
  assertValidRelativeToken(targetName);
  const resolvedBase = path.resolve(baseDir);
  const candidate = path.resolve(resolvedBase, targetName);
  const rel = path.relative(resolvedBase, candidate);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new Error(`Path escapes base directory: ${targetName}`);
  }
  assertNoSymlinkEscape(resolvedBase, candidate);
  return candidate;
}

function isRetryableWindowsFsErr(err) {
  return Boolean(err && (err.code === 'EPERM' || err.code === 'EBUSY'));
}

async function trySingleRename(tempPath, targetPath, attempt) {
  try {
    await fs.rename(tempPath, targetPath);
    return true;
  } catch (err) {
    if (!isRetryableWindowsFsErr(err) || attempt === RENAME_MAX_RETRIES) {
      throw err;
    }
    await new Promise((resolve) =>
      setTimeout(resolve, RENAME_RETRY_DELAY_MS * (attempt + TEMP_MAX_WAIT_STEP))
    );
    return false;
  }
}

async function renameWithWindowsRetry(tempPath, targetPath) {
  for (let attempt = 0; attempt <= RENAME_MAX_RETRIES; attempt += 1) {
    if (await trySingleRename(tempPath, targetPath, attempt)) {
      return;
    }
  }
}

/**
 * Read a UTF-8 file safely from inside `baseDir`.
 *
 * @param {string} baseDir - Trusted directory.
 * @param {string} fileName - Relative filename inside `baseDir`.
 * @returns {Promise<string>} File UTF-8 text.
 */
export async function readTextInside(baseDir, fileName) {
  const safePath = resolveInside(baseDir, fileName);
  return fs.readFile(safePath, 'utf8');
}

/**
 * Atomically write UTF-8 contents to `fileName` inside `baseDir` via temp file + rename.
 *
 * @param {string} baseDir - Trusted directory.
 * @param {string} fileName - Target relative filename.
 * @param {string} content - Serialized UTF-8 text payload.
 * @returns {Promise<void>} Resolves once committed.
 */
export async function writeAtomicInside(baseDir, fileName, content) {
  const safeDir = path.resolve(baseDir);
  await fs.mkdir(safeDir, { recursive: true });
  const targetPath = resolveInside(safeDir, fileName);
  const tempPath = resolveInside(safeDir, `${fileName}.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tempPath, content, 'utf8');
  await renameWithWindowsRetry(tempPath, targetPath);
}

/**
 * Check synchronously whether a relative path exists as a regular file inside `baseDir`.
 *
 * @param {string} baseDir - Trusted directory.
 * @param {string} relPath - Relative file path.
 * @returns {boolean} True when path exists and is a file.
 */
export function fileExistsSyncInside(baseDir, relPath) {
  const safePath = resolveInside(baseDir, relPath);
  return fsSync.existsSync(safePath) && fsSync.statSync(safePath).isFile();
}

/**
 * Copy `srcRelPath` to `destRelPath` inside `baseDir` only if destination does not yet exist.
 *
 * @param {string} baseDir - Root directory.
 * @param {string} srcRelPath - Template source path.
 * @param {string} destRelPath - Target file path.
 * @param {(raw: string) => string} [transformFn] - Optional content transformer.
 * @returns {boolean} True if created, false if preserved.
 */
export function copyIfMissingSyncInside(baseDir, srcRelPath, destRelPath, transformFn) {
  const destPath = resolveInside(baseDir, destRelPath);
  if (fsSync.existsSync(destPath)) {
    return false;
  }
  const srcPath = resolveInside(baseDir, srcRelPath);
  const raw = fsSync.readFileSync(srcPath, 'utf8');
  fsSync.mkdirSync(path.dirname(destPath), { recursive: true });
  fsSync.writeFileSync(destPath, transformFn ? transformFn(raw) : raw, 'utf8');
  return true;
}

function rotateBackupChain(safeDir, fileName, maxBackups) {
  for (let idx = maxBackups - 1; idx >= 1; idx -= 1) {
    const src = resolveInside(safeDir, `${fileName}.${idx}`);
    const dst = resolveInside(safeDir, `${fileName}.${idx + 1}`);
    if (fsSync.existsSync(src)) {
      fsSync.renameSync(src, dst);
    }
  }
}

/**
 * Append a log line to `fileName` inside `baseDir`, rotating up to `maxBackups` when size exceeds `maxBytes`.
 *
 * @param {string} baseDir - Log directory.
 * @param {string} fileName - Active log filename.
 * @param {{ line: string, maxBytes: number, maxBackups: number }} opts - Line text and rotation bounds.
 * @returns {void}
 */
export function appendRotatingLogInside(baseDir, fileName, { line, maxBytes, maxBackups }) {
  const safeDir = path.resolve(baseDir);
  fsSync.mkdirSync(safeDir, { recursive: true });
  const activePath = resolveInside(safeDir, fileName);
  if (fsSync.existsSync(activePath) && fsSync.statSync(activePath).size >= maxBytes) {
    rotateBackupChain(safeDir, fileName, maxBackups);
    fsSync.renameSync(activePath, resolveInside(safeDir, `${fileName}.1`));
  }
  fsSync.appendFileSync(activePath, `${line}\n`, 'utf8');
}

function recordMatchingFile(baseDir, safePath, extensions, out) {
  if (!extensions || extensions.has(path.extname(safePath))) {
    out.push(path.relative(path.resolve(baseDir), safePath).replace(/\\/g, '/'));
  }
}

function shouldRecurseDirectory(stat, safePath, skipDirs) {
  return stat.isDirectory() && !(skipDirs && skipDirs.has(path.basename(safePath)));
}

function collectWalkEntries(baseDir, relTarget, filters, out) {
  const safePath = resolveInside(baseDir, relTarget);
  if (!fsSync.existsSync(safePath)) {
    return;
  }
  const stat = fsSync.statSync(safePath);
  if (stat.isFile()) {
    recordMatchingFile(baseDir, safePath, filters.extensions, out);
    return;
  }
  if (!shouldRecurseDirectory(stat, safePath, filters.skipDirs)) {
    return;
  }
  for (const child of fsSync.readdirSync(safePath)) {
    collectWalkEntries(
      baseDir,
      relTarget === '.' ? child : path.join(relTarget, child),
      filters,
      out
    );
  }
}

/**
 * Create a symlink/junction inside `baseDir` (used by unit tests verifying symlink-escape rejection).
 *
 * @param {string} targetDir - Link destination path.
 * @param {string} baseDir - Trusted base directory containing link.
 * @param {string} linkName - Relative link name inside `baseDir`.
 * @returns {Promise<void>} Resolves once link is created.
 */
export async function createTestJunctionInside(targetDir, baseDir, linkName) {
  const linkPath = resolveInside(baseDir, linkName);
  await fs.symlink(targetDir, linkPath, 'junction');
}

/**
 * List relative file paths inside `baseDir` starting at `relTarget` filtered by extension and skipped directories.
 *
 * @param {string} baseDir - Root directory.
 * @param {string} relTarget - Starting relative file or folder (`'.'` for baseDir itself).
 * @param {{ extensions?: Set<string>|null, skipDirs?: Set<string>|null }} [filters] - Extension and directory filters.
 * @returns {string[]} Matching forward-slash relative file paths.
 */
export function listFilesSyncInside(baseDir, relTarget, filters = {}) {
  const output = [];
  collectWalkEntries(baseDir, relTarget, filters, output);
  return output;
}

/**
 * Synchronously read UTF-8 text or raw Buffer from a confined file inside `baseDir`.
 *
 * @param {string} baseDir - Trusted root directory.
 * @param {string} relPath - Relative file path inside `baseDir`.
 * @param {'utf8'|'buffer'} [encoding='utf8'] - Return text or Buffer.
 * @returns {string|Buffer} File contents.
 */
export function readFileSyncInside(baseDir, relPath, encoding = 'utf8') {
  const safePath = resolveInside(baseDir, relPath);
  return encoding === 'buffer'
    ? fsSync.readFileSync(safePath)
    : fsSync.readFileSync(safePath, 'utf8');
}
