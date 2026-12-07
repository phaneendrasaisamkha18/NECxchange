/**
 * @file MongoDB persistent storage adapter preserving single-writer serialization and diff-based collection writes.
 * @description Persists users, roster, listings/OTP/inspections, FIFO queues, reports, flags, notifications, and audit logs cleanly in Atlas or local MongoDB.
 * @module @necxchange/backend/db/mongoStore
 */

import { MongoClient } from 'mongodb';

const CONNECT_TIMEOUT_MS = 5000;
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
]);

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

function stripInternalId(doc) {
  const clean = { ...doc };
  Reflect.deleteProperty(clean, MONGO_INTERNAL_ID);
  return clean;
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

function buildBulkOperations(items, keyField, prevMap) {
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
          filter: Object.fromEntries([[keyField, keyVal]]),
          replacement: { ...item },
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
  const { ops, nextMap } = buildBulkOperations(items, keyField, prevMap);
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

async function ensureCollectionIndexes(db) {
  const indexTasks = COLLECTION_SPECS.map(([name, keyField]) =>
    db
      .collection(name)
      .createIndex(Object.fromEntries([[keyField, 1]]), { unique: true, background: true })
  );
  await Promise.allSettled(indexTasks);
}

async function fetchAllCollections(db) {
  const projection = Object.fromEntries([[MONGO_INTERNAL_ID, 0]]);
  const entries = await Promise.all(
    COLLECTION_SPECS.map(async ([name]) => {
      const docs = await db.collection(name).find({}, { projection }).toArray();
      return [name, docs.map(stripInternalId)];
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

async function loadMongoState(runtime, prevSnapshots, createSeedFn) {
  await runtime.client.connect();
  runtime.db = runtime.client.db(runtime.resolvedDbName);
  await ensureCollectionIndexes(runtime.db);
  const loaded = await fetchAllCollections(runtime.db);
  if (isEmptyRepositoryState(loaded)) {
    const seeded = createSeedFn();
    await persistMongoState(runtime, prevSnapshots, seeded);
    return seeded;
  }
  seedSnapshotsFromState(loaded, prevSnapshots);
  return loaded;
}

/**
 * Create a serialized MongoDB persistence adapter matching the `atomicStore` contract cleanly.
 *
 * @param {{ mongoUri: string, dbName?: string, createSeedFn: () => object, clientFactory?: (uri: string, opts: object) => object }} options - Connection config and seed factory.
 * @returns {{ enqueue: (fn: () => Promise<unknown>) => Promise<unknown>, load: () => Promise<object>, persist: (state: object) => Promise<void>, close: () => Promise<void> }} MongoDB store controller.
 */
export function createMongoStore({ mongoUri, dbName, createSeedFn, clientFactory }) {
  const prevSnapshots = new Map();
  const runtime = {
    client: null,
    db: null,
    resolvedDbName: resolveDatabaseName(mongoUri, dbName),
  };
  const makeClient =
    clientFactory ||
    ((uri, opts) =>
      new MongoClient(uri, { serverSelectionTimeoutMS: CONNECT_TIMEOUT_MS, ...opts }));

  return {
    enqueue: createSerialMutex(),
    load: () => {
      runtime.client = makeClient(mongoUri, {});
      return loadMongoState(runtime, prevSnapshots, createSeedFn);
    },
    persist: (state) => persistMongoState(runtime, prevSnapshots, state),
    close: async () => {
      if (runtime.client) {
        await runtime.client.close();
        runtime.client = null;
        runtime.db = null;
      }
    },
  };
}
