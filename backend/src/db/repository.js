/**
 * @file Serialized async repository managing canonical state, O(1) indexes, atomic DB ops, and cache invalidation.
 * @description Guarantees safe concurrent mutations across JSON fallback and hardened MongoDB Atlas storage.
 * @module @necxchange/backend/db/repository
 */

import { captureStateWatermarks } from './incrementalIndexes.js';
import { buildIndexes } from './indexes.js';
import { createMongoStore } from './mongoStore.js';
import { createBackendSeedData, createEmptyBackendState } from './seed.js';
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
  const beforeLens = params.patchIndexes ? captureStateWatermarks(holder.state) : null;
  const outcome = await params.mutatorFn(holder);
  if (typeof params.patchIndexes === 'function') {
    params.patchIndexes({ state: holder.state, indexes: holder.indexes, outcome, beforeLens });
  } else {
    Object.assign(holder, { indexes: buildIndexes(holder.state) });
  }
  await store.persist(holder.state);
  if (store.atomic && typeof params.afterMongoPersist === 'function') {
    await params.afterMongoPersist(store.atomic, holder);
  }
  invalidateCacheTags(cache, params.tags);
  return outcome;
}

function selectPersistenceStore(options, seedFn) {
  const useMongo = Boolean(
    options.dbDriver !== 'file' && options.mongoUri && options.dataDir !== ':memory:'
  );
  if (useMongo) {
    return {
      mode: 'mongodb',
      store: createMongoStore({
        mongoUri: options.mongoUri,
        dbName: options.mongoDbName,
        createSeedFn: seedFn,
        seedDemoData: options.seedDemoData !== false,
        clientFactory: options.mongoClientFactory,
      }),
    };
  }
  return {
    mode: options.dataDir === ':memory:' ? 'memory' : 'json',
    store: createAtomicStore({ dataDir: options.dataDir, createSeedFn: seedFn }),
  };
}

function buildResetHandler({ holder, store, seedFn, cache }) {
  return () =>
    store.enqueue(async () => {
      const fresh = seedFn();
      Object.assign(holder, { state: fresh, indexes: buildIndexes(fresh) });
      await store.persist(holder.state);
      if (store.atomic) {
        await store.atomic.reconcileCounters(fresh.users, fresh.requests);
      }
      if (cache) {
        cache.clear();
      }
      return { seeded: true };
    });
}

/**
 * Initialize a serialized async repository instance backed by MongoDB or atomic JSON persistence.
 *
 * @param {{ dataDir: string, dbDriver?: 'file'|'mongo', mongoUri?: string, mongoDbName?: string, mongoClientFactory?: Function, clock?: { nowMs: () => number }, isTest?: boolean, seedDemoData?: boolean, cache?: object|null }} options - Repository config.
 * @returns {Promise<object>} Loaded repository controller.
 */
export async function createRepository(options) {
  const clock = options.clock || { nowMs: () => Date.now() };
  const seedDemoData = options.seedDemoData !== false;
  const seedFn = () =>
    seedDemoData
      ? createBackendSeedData({ nowMs: clock.nowMs(), isTest: Boolean(options.isTest) })
      : createEmptyBackendState();
  const { mode, store } = selectPersistenceStore(options, seedFn);
  const initial = await store.load();
  const holder = { state: initial, indexes: buildIndexes(initial) };

  return {
    mode,
    atomic: store.atomic || null,
    ping: async () => (typeof store.ping === 'function' ? store.ping() : true),
    close: () => store.close(),
    snapshot: () => holder,
    mutate: (mutatorFn, tags = [], afterMongoPersist = null, patchIndexes = null) =>
      store.enqueue(() =>
        runSerializedMutation(holder, store, options.cache, {
          mutatorFn,
          tags,
          afterMongoPersist,
          patchIndexes,
        })
      ),
    resetToSeed: buildResetHandler({ holder, store, seedFn, cache: options.cache }),
  };
}
