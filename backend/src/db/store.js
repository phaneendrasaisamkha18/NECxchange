/**
 * @file Atomic JSON file persistence with single-writer serialization and memory-store test mode.
 * @description Delegates all filesystem I/O cleanly through `fileStore.js` confined path primitives.
 * @module @necxchange/backend/db/store
 */

import { JSON_INDENT_SPACES } from '../config/constants.js';
import { readTextInside, writeAtomicInside } from './fileStore.js';

const DB_FILENAME = 'necxchange-db.json';

async function loadFromDiskOrSeed(dataDir, createSeedFn) {
  try {
    const raw = await readTextInside(dataDir, DB_FILENAME);
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.listings)) {
      return {
        authLockouts: [],
        tokenRevocations: [],
        handoverOtps: [],
        ...parsed,
      };
    }
  } catch {
    // Fallback to initial deterministic campus seed
  }
  const seeded = createSeedFn();
  await writeAtomicInside(dataDir, DB_FILENAME, JSON.stringify(seeded, null, JSON_INDENT_SPACES));
  return seeded;
}

/**
 * Create a serialized persistence adapter over a directory on disk or in-memory state.
 *
 * @param {{ dataDir: string, createSeedFn: () => object }} options - Storage location and seed factory.
 * @returns {{ load: () => Promise<object>, persist: (state: object) => Promise<void>, enqueue: (fn: () => Promise<unknown>) => Promise<unknown>, close: () => Promise<void> }} Store controller.
 */
export function createAtomicStore({ dataDir, createSeedFn }) {
  const isMemory = dataDir === ':memory:';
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
      isMemory ? Promise.resolve(createSeedFn()) : loadFromDiskOrSeed(dataDir, createSeedFn),
    persist: (state) =>
      isMemory
        ? Promise.resolve()
        : writeAtomicInside(dataDir, DB_FILENAME, JSON.stringify(state, null, JSON_INDENT_SPACES)),
    close: () => Promise.resolve(),
  };
}
