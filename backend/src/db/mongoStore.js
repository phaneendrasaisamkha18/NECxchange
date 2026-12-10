/**
 * @file Hardened MongoDB persistent storage adapter with TLS/pool bounds, diff sync, and atomic primitives.
 * @description Persists campus collections cleanly in Atlas/local MongoDB and exposes atomic operations for races.
 * @module @necxchange/backend/db/mongoStore
 */

import { MongoClient } from 'mongodb';
import {
  MONGO_MAX_POOL_SIZE,
  MONGO_SERVER_TIMEOUT_MS,
  MONGO_SOCKET_TIMEOUT_MS,
} from '../config/constants.js';
import {
  atomicAcquireListingLockMongo,
  atomicBulkExpireListingsMongo,
  atomicClaimBuyerSlotMongo,
  atomicReleaseBuyerSlotMongo,
  atomicVerifyHandoverOtpMongo,
  reconcileMongoBuyerCounters,
} from './mongoAtomic.js';
import { ensureAllMongoIndexes } from './mongoIndexes.js';
import { createEmptyBackendState } from './seed.js';

const MONGO_INTERNAL_ID = '_id';
const DEFAULT_DB_NAME = 'necxchange';
const COLLECTION_SPECS = Object.freeze([
  ['users', 'id'],
  ['roster', 'regId'],
  ['listings', 'id'],
  ['requests', 'id'],
  ['reports', 'id'],
  ['wrongOtpFlags', 'id'],
  ['notifications', 'id'],
  ['auditEvents', 'id'],
  ['authLockouts', 'key'],
  ['tokenRevocations', 'jti'],
  ['handoverOtps', 'listingId'],
]);
const TTL_DATE_COLLECTIONS = new Set(['authLockouts', 'tokenRevocations', 'handoverOtps']);

function resolveDatabaseName(mongoUri, configuredName) {
  if (configuredName) {
    return configuredName;
  }
  try {
    const parsed = new URL(mongoUri);
    const dbPath = parsed.pathname.replace(/^\/+/, '').trim();
    return dbPath || DEFAULT_DB_NAME;
  } catch {
    return DEFAULT_DB_NAME;
  }
}

function shouldEnableTls(mongoUri) {
  return /^mongodb\+srv:\/\//i.test(String(mongoUri || '')) || /[?&]tls=true/i.test(mongoUri || '');
}

function buildMongoClientOptions(mongoUri) {
  const opts = {
    maxPoolSize: MONGO_MAX_POOL_SIZE,
    serverSelectionTimeoutMS: MONGO_SERVER_TIMEOUT_MS,
    socketTimeoutMS: MONGO_SOCKET_TIMEOUT_MS,
    retryWrites: true,
    ...Object.fromEntries([['w', 'majority']]),
  };
  if (shouldEnableTls(mongoUri)) {
    opts.tls = true;
  }
  return opts;
}

function normalizeLoadedDoc(doc) {
  const clean = { ...doc };
  Reflect.deleteProperty(clean, MONGO_INTERNAL_ID);
  if (clean.expiresAt instanceof Date) {
    clean.expiresAt = clean.expiresAt.toISOString();
  }
  return clean;
}

function toMongoReplacement(collectionName, item) {
  if (!TTL_DATE_COLLECTIONS.has(collectionName) || !item.expiresAt) {
    return { ...item };
  }
  return { ...item, expiresAt: new Date(item.expiresAt) };
}

function buildItemSnapshotMap(items, keyField) {
  const nextMap = new Map();
  for (const item of items) {
    const keyVal = Reflect.get(item, keyField);
    if (keyVal !== undefined && keyVal !== null) {
      nextMap.set(String(keyVal), JSON.stringify(item));
    }
  }
  return nextMap;
}

function buildBulkOperations(collectionName, items, keyField, prevMap) {
  const ops = [];
  const nextMap = new Map();
  for (const item of items) {
    const keyVal = Reflect.get(item, keyField);
    if (keyVal === undefined || keyVal === null) {
      continue;
    }
    const serialized = JSON.stringify(item);
    nextMap.set(String(keyVal), serialized);
    if (prevMap.get(String(keyVal)) !== serialized) {
      ops.push({
        replaceOne: {
          filter: Object.fromEntries([[keyField, String(keyVal)]]),
          replacement: toMongoReplacement(collectionName, item),
          upsert: true,
        },
      });
    }
  }
  return { ops, nextMap };
}

function collectRemovedKeys(prevMap, nextMap) {
  const removed = [];
  for (const existingKey of prevMap.keys()) {
    if (!nextMap.has(existingKey)) {
      removed.push(existingKey);
    }
  }
  return removed;
}

async function syncSingleCollection(db, spec, items, prevSnapshots) {
  const [name, keyField] = spec;
  const prevMap = prevSnapshots.get(name) || new Map();
  const { ops, nextMap } = buildBulkOperations(name, items, keyField, prevMap);
  const removedKeys = collectRemovedKeys(prevMap, nextMap);
  if (removedKeys.length > 0) {
    ops.push({
      deleteMany: {
        filter: Object.fromEntries([[keyField, Object.fromEntries([['$in', removedKeys]])]]),
      },
    });
  }
  if (ops.length > 0) {
    await db.collection(name).bulkWrite(ops, { ordered: false });
  }
  prevSnapshots.set(name, nextMap);
}

async function fetchAllCollections(db) {
  const projection = Object.fromEntries([[MONGO_INTERNAL_ID, 0]]);
  const entries = await Promise.all(
    COLLECTION_SPECS.map(async ([name]) => {
      const docs = await db.collection(name).find({}, { projection }).toArray();
      return [name, docs.map(normalizeLoadedDoc)];
    })
  );
  return Object.fromEntries(entries);
}

function isEmptyRepositoryState(state) {
  return state.users.length === 0 && state.listings.length === 0 && state.roster.length === 0;
}

function seedSnapshotsFromState(state, prevSnapshots) {
  for (const [name, keyField] of COLLECTION_SPECS) {
    const items = Array.isArray(Reflect.get(state, name)) ? Reflect.get(state, name) : [];
    prevSnapshots.set(name, buildItemSnapshotMap(items, keyField));
  }
}

function createSerialMutex() {
  const queueRef = { chain: Promise.resolve() };
  return (operation) => {
    const resultPromise = queueRef.chain.then(operation, operation);
    queueRef.chain = resultPromise.then(
      () => undefined,
      () => undefined
    );
    return resultPromise;
  };
}

async function persistMongoState(runtime, prevSnapshots, state) {
  if (!runtime.db) {
    return;
  }
  for (const spec of COLLECTION_SPECS) {
    const items = Array.isArray(Reflect.get(state, spec[0])) ? Reflect.get(state, spec[0]) : [];
    await syncSingleCollection(runtime.db, spec, items, prevSnapshots);
  }
}

async function loadMongoState(runtime, prevSnapshots, { createSeedFn, seedDemoData }) {
  await runtime.client.connect();
  runtime.db = runtime.client.db(runtime.resolvedDbName);
  await ensureAllMongoIndexes(runtime.db);
  const loaded = await fetchAllCollections(runtime.db);
  if (isEmptyRepositoryState(loaded)) {
    const initial = seedDemoData ? createSeedFn() : createEmptyBackendState();
    await persistMongoState(runtime, prevSnapshots, initial);
    await reconcileMongoBuyerCounters(runtime.db, initial.users, initial.requests);
    return initial;
  }
  seedSnapshotsFromState(loaded, prevSnapshots);
  await reconcileMongoBuyerCounters(runtime.db, loaded.users, loaded.requests);
  return loaded;
}

function buildAtomicAdapter(runtime) {
  return {
    getDb: () => runtime.db,
    claimBuyerSlot: (buyerId, maxActive) =>
      atomicClaimBuyerSlotMongo(runtime.db, buyerId, maxActive),
    releaseBuyerSlot: (buyerId) => atomicReleaseBuyerSlotMongo(runtime.db, buyerId),
    acquireLock: (params) => atomicAcquireListingLockMongo(runtime.db, params),
    verifyHandoverOtp: (params) => atomicVerifyHandoverOtpMongo(runtime.db, params),
    bulkExpireListings: (updates, nowIso) =>
      atomicBulkExpireListingsMongo(runtime.db, updates, nowIso),
    reconcileCounters: (users, requests) =>
      reconcileMongoBuyerCounters(runtime.db, users, requests),
  };
}

async function checkMongoConnectivity(runtime) {
  if (!runtime.db) {
    return false;
  }
  if (typeof runtime.db.command === 'function') {
    await runtime.db.command({ ping: 1 });
  }
  return true;
}

async function closeMongoRuntime(runtime) {
  if (!runtime.client) {
    return;
  }
  await runtime.client.close();
  runtime.client = null;
  runtime.db = null;
}

/**
 * Create a serialized MongoDB persistence adapter matching the `atomicStore` contract cleanly.
 *
 * @param {{ mongoUri: string, dbName?: string, createSeedFn: () => object, seedDemoData?: boolean, clientFactory?: (uri: string, opts: object) => object }} options - Connection config and seed factory.
 * @returns {object} MongoDB store controller with `enqueue`, `load`, `persist`, `ping`, `atomic`, and `close`.
 */
export function createMongoStore({
  mongoUri,
  dbName,
  createSeedFn,
  seedDemoData = true,
  clientFactory,
}) {
  const prevSnapshots = new Map();
  const runtime = { client: null, db: null, resolvedDbName: resolveDatabaseName(mongoUri, dbName) };
  const makeClient = clientFactory || ((uri, opts) => new MongoClient(uri, opts));
  const clientOpts = buildMongoClientOptions(mongoUri);
  return {
    enqueue: createSerialMutex(),
    load: () => {
      runtime.client = makeClient(mongoUri, clientOpts);
      return loadMongoState(runtime, prevSnapshots, { createSeedFn, seedDemoData });
    },
    persist: (state) => persistMongoState(runtime, prevSnapshots, state),
    ping: () => checkMongoConnectivity(runtime),
    atomic: buildAtomicAdapter(runtime),
    close: () => closeMongoRuntime(runtime),
  };
}
