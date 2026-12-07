/**
 * @file Serialized async repository managing canonical state, O(1) indexes, and cache invalidation.
 * @description Guarantees safe concurrent mutations via single-writer lock without dropping queue writes.
 * @module @necxchange/backend/db/repository
 */

import { buildIndexes } from './indexes.js';
import { createMongoStore } from './mongoStore.js';
import { createBackendSeedData } from './seed.js';
import { createAtomicStore } from './store.js';

function invalidateCacheTags(cache, tags) {
  if (!cache) {
    return;
  }
  for (const tag of tags) {
    cache.invalidateTag(tag);
  }
}

async function runSerializedMutation(holder, store, cache, params) {
  const outcome = await params.mutatorFn(holder);
  Object.assign(holder, { indexes: buildIndexes(holder.state) });
  await store.persist(holder.state);
  invalidateCacheTags(cache, params.tags);
  return outcome;
}

function selectPersistenceStore(options, seedFn) {
  const useMongo = Boolean(options.mongoUri && options.dataDir !== ':memory:');
  if (useMongo) {
    return {
      mode: 'mongodb',
      store: createMongoStore({
        mongoUri: options.mongoUri,
        dbName: options.mongoDbName,
        createSeedFn: seedFn,
        clientFactory: options.mongoClientFactory,
      }),
    };
  }
  return {
    mode: options.dataDir === ':memory:' ? 'memory' : 'json',
    store: createAtomicStore({ dataDir: options.dataDir, createSeedFn: seedFn }),
  };
}

/**
 * Initialize a thread-safe (promise-queue serialized) async repository instance.
 *
 * @param {{ dataDir: string, mongoUri?: string, mongoDbName?: string, mongoClientFactory?: Function, clock?: { nowMs: () => number }, isTest?: boolean, cache?: object|null }} options - Repository config.
 * @returns {Promise<object>} Loaded repository controller.
 */
export async function createRepository(options) {
  const clock = options.clock || { nowMs: () => Date.now() };
  const seedFn = () =>
    createBackendSeedData({ nowMs: clock.nowMs(), isTest: Boolean(options.isTest) });
  const { mode, store } = selectPersistenceStore(options, seedFn);
  const initial = await store.load();
  const holder = { state: initial, indexes: buildIndexes(initial) };

  return {
    mode,
    close: () => store.close(),
    snapshot: () => holder,
    mutate: (mutatorFn, tags = []) =>
      store.enqueue(() => runSerializedMutation(holder, store, options.cache, { mutatorFn, tags })),
    resetToSeed: () =>
      store.enqueue(async () => {
        const fresh = seedFn();
        Object.assign(holder, { state: fresh, indexes: buildIndexes(fresh) });
        await store.persist(holder.state);
        if (options.cache) {
          options.cache.clear();
        }
        return { seeded: true };
      }),
  };
}
