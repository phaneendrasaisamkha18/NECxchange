/**
 * @file Atomic JSON file persistence with single-writer serialization and memory-store test mode.
 * @description Prevents partial file writes and lost updates via temp-file write -> rename and mutex queue.
 * @module @necxchange/backend/db/store
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {
  JSON_INDENT_SPACES,
  RENAME_MAX_RETRIES,
  RENAME_RETRY_DELAY_MS,
} from '../config/constants.js';

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
    await sleepMs(RENAME_RETRY_DELAY_MS * (attempt + 1));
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

async function atomicWriteJson(filePath, data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, JSON_INDENT_SPACES), 'utf8');
  await renameWithWindowsRetry(tempPath, filePath);
}

async function loadFromDiskOrSeed(dbPath, createSeedFn) {
  try {
    const raw = await fs.readFile(dbPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.listings)) {
      return parsed;
    }
  } catch {
    // Fallback to initial deterministic campus seed
  }
  const seeded = createSeedFn();
  await atomicWriteJson(dbPath, seeded);
  return seeded;
}

/**
 * Create a serialized persistence adapter over a directory on disk or in-memory state.
 *
 * @param {{ dataDir: string, createSeedFn: () => object }} options - Storage location and seed factory.
 * @returns {{ load: () => Promise<object>, persist: (state: object) => Promise<void>, enqueue: (fn: () => Promise<unknown>) => Promise<unknown> }} Store controller.
 */
export function createAtomicStore({ dataDir, createSeedFn }) {
  const isMemory = dataDir === ':memory:';
  const dbPath = isMemory ? null : path.join(dataDir, 'necxchange-db.json');
  const queueRef = { chain: Promise.resolve() };

  function enqueue(operation) {
    const resultPromise = queueRef.chain.then(operation, operation);
    queueRef.chain = resultPromise.then(
      () => undefined,
      () => undefined
    );
    return resultPromise;
  }

  return {
    enqueue,
    load: () =>
      isMemory ? Promise.resolve(createSeedFn()) : loadFromDiskOrSeed(dbPath, createSeedFn),
    persist: (state) => (isMemory || !dbPath ? Promise.resolve() : atomicWriteJson(dbPath, state)),
    close: () => Promise.resolve(),
  };
}
