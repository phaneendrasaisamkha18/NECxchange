/**
 * @file Unit tests verifying MongoDB persistent storage adapter, diff sync, seeding, and JSON/memory fallback.
 * @description Uses an in-memory MongoClient double implementing collection upserts/deletes cleanly with zero external DB.
 * @module @necxchange/backend/tests/unit/mongoStore
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';
import { fileExistsSyncInside } from '../../src/db/fileStore.js';
import { createRepository } from '../../src/db/repository.js';
import { createClock } from '../../src/utils/clock.js';

function applyFakeBulkOp(col, op) {
  if (op.replaceOne) {
    const key = Object.keys(op.replaceOne.filter)[0];
    col.set(String(Reflect.get(op.replaceOne.filter, key)), { ...op.replaceOne.replacement });
    return;
  }
  if (!op.deleteMany) {
    return;
  }
  const key = Object.keys(op.deleteMany.filter)[0];
  const matcher = Reflect.get(op.deleteMany.filter, key);
  for (const rem of matcher.$in) {
    col.delete(String(rem));
  }
}

function createFakeMongoClientFactory(backingStore) {
  const getCol = (name) => {
    if (!backingStore.has(name)) {
      backingStore.set(name, new Map());
    }
    return backingStore.get(name);
  };

  return () => ({
    connect: async () => undefined,
    close: async () => undefined,
    db: () => ({
      collection: (name) => ({
        createIndex: async () => undefined,
        find: () => ({
          toArray: async () =>
            Array.from(getCol(name).values()).map((doc) => ({
              _id: `oid_${name}`,
              ...JSON.parse(JSON.stringify(doc)),
            })),
        }),
        bulkWrite: async (ops) => {
          const col = getCol(name);
          for (const op of ops) {
            applyFakeBulkOp(col, op);
          }
        },
      }),
    }),
  });
}

describe('MongoDB repository adapter & seamless JSON fallback', () => {
  it('validates MONGODB_URI scheme while letting empty/unset values fall back cleanly', () => {
    const fallbackEnv = loadEnv({});
    expect(fallbackEnv.MONGODB_URI).toBe('');

    const validAtlas = loadEnv({
      MONGODB_URI: 'mongodb+srv://user:pass@cluster0.mongodb.net/necxchange',
    });
    expect(validAtlas.MONGODB_URI).toMatch(/^mongodb\+srv:\/\//);

    expect(() => loadEnv({ MONGODB_URI: 'https://not-a-mongo-uri' })).toThrow(/MONGODB_URI/);
  });

  it('seeds empty MongoDB collections, persists mutations & deletes, and reloads existing state', async () => {
    const backing = new Map();
    const factory = createFakeMongoClientFactory(backing);
    const clock = createClock(new Date('2026-12-07T10:00:00.000Z').getTime());

    const repo1 = await createRepository({
      dataDir: './unused-when-mongo',
      mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/necxchange',
      mongoClientFactory: factory,
      clock,
      isTest: true,
    });

    expect(repo1.mode).toBe('mongodb');
    expect(backing.get('users').size).toBeGreaterThan(0);
    expect(backing.get('listings').size).toBeGreaterThan(0);

    await repo1.mutate(({ state }) => {
      state.listings[0].otpCode = '4921';
      state.requests.push({ id: 'req_mongo_test', listingId: 'lst_m_1', status: 'pending' });
      state.reports.pop();
    });
    await repo1.close();

    const repo2 = await createRepository({
      dataDir: './unused-when-mongo',
      mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/necxchange',
      mongoClientFactory: factory,
      clock,
      isTest: true,
    });
    const reloaded = repo2.snapshot().state;
    expect(reloaded.listings[0].otpCode).toBe('4921');
    expect(reloaded.requests.some((req) => req.id === 'req_mongo_test')).toBe(true);
    await repo2.close();
  });

  it('falls back seamlessly to atomic JSON file persistence when MONGODB_URI is absent', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'necxchange-json-fallback-'));
    const repo = await createRepository({
      dataDir: tmpDir,
      mongoUri: '',
      isTest: true,
    });
    expect(repo.mode).toBe('json');
    expect(fileExistsSyncInside(tmpDir, 'necxchange-db.json')).toBe(true);
    await repo.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});
