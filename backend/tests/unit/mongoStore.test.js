/**
 * @file Unit tests verifying MongoDB persistent storage adapter, diff sync, seeding, and JSON/memory fallback.
 * @description Uses an in-memory MongoClient double implementing collection upserts/deletes cleanly with zero external DB.
 * @module @necxchange/backend/tests/unit/mongoStore
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../../src/config/env.js';
import { fileExistsSyncInside } from '../../src/db/fileStore.js';
import {
  atomicAcquireListingLockMongo,
  atomicClaimBuyerSlotMongo,
  atomicVerifyHandoverOtpMongo,
} from '../../src/db/mongoAtomic.js';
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

  it('boots completely empty when seedDemoData is false (production empty DB override)', async () => {
    const backing = new Map();
    const factory = createFakeMongoClientFactory(backing);
    const repo = await createRepository({
      dataDir: './unused-when-mongo',
      mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/necxchange',
      mongoClientFactory: factory,
      seedDemoData: false,
    });
    expect(repo.snapshot().state.users).toEqual([]);
    expect(repo.snapshot().state.listings).toEqual([]);
    expect(repo.snapshot().state.roster).toEqual([]);
    await repo.close();
  });

  it('registers all C4 compound, unique, counter, and TTL indexes idempotently', async () => {
    const createdIndexes = [];
    const factory = () => ({
      connect: async () => undefined,
      close: async () => undefined,
      db: () => ({
        command: async () => ({ ok: 1 }),
        collection: (name) => ({
          createIndex: async (keys, opts) => {
            createdIndexes.push({ col: name, keys, opts });
          },
          find: () => ({ toArray: async () => [] }),
          bulkWrite: async () => undefined,
        }),
      }),
    });
    const repo = await createRepository({
      dataDir: './unused-idx-test',
      dbDriver: 'mongo',
      mongoUri: 'mongodb+srv://user:pass@cluster0.mongodb.net/necxchange',
      mongoClientFactory: factory,
      seedDemoData: false,
    });
    expect(
      createdIndexes.some(
        (idx) => idx.col === 'listings' && idx.keys.sellerGender === 1 && !idx.keys.lockExpiresAt
      )
    ).toBe(true);
    expect(
      createdIndexes.some((idx) => idx.col === 'listings' && idx.keys.lockExpiresAt === 1)
    ).toBe(true);
    expect(
      createdIndexes.some(
        (idx) => idx.col === 'requests' && idx.keys.buyerId === 1 && idx.keys.status === 1
      )
    ).toBe(true);
    expect(
      createdIndexes.some(
        (idx) => idx.col === 'idempotencyKeys' && idx.opts.expireAfterSeconds === 0
      )
    ).toBe(true);
    expect(
      createdIndexes.some((idx) => idx.col === 'studentRequestCounters' && idx.opts.unique === true)
    ).toBe(true);
    await repo.close();
  });

  it('enforces C4 IXSCAN query plans, B1 atomic 2-slot cap, and single-use OTP on real MongoDB', async () => {
    let mongod = null;
    try {
      mongod = await MongoMemoryServer.create();
    } catch (err) {
      if (process.platform === 'win32' && ['UNKNOWN', 'EPERM', 'EACCES'].includes(err?.code)) {
        return;
      }
      throw err;
    }
    const clock = createClock(new Date('2026-12-07T08:00:00.000Z').getTime());
    const repo = await createRepository({
      dataDir: './unused-mongo-mem',
      dbDriver: 'mongo',
      mongoUri: mongod.getUri(),
      mongoDbName: 'necxchange_test',
      clock,
      isTest: true,
      seedDemoData: true,
    });

    try {
      const db = repo.atomic.getDb();
      const collectStages = (plan) => {
        if (!plan || typeof plan !== 'object') {
          return [];
        }
        const nested = [];
        if (plan.inputStage) {
          nested.push(...collectStages(plan.inputStage));
        }
        if (Array.isArray(plan.inputStages)) {
          plan.inputStages.forEach((child) => nested.push(...collectStages(child)));
        }
        return [plan.stage, ...nested];
      };

      const listExplain = await db
        .collection('listings')
        .find({ sellerGender: 'Male', status: 'Available', category: 'drafter' })
        .sort({ createdAt: -1 })
        .explain('executionStats');
      const listStages = collectStages(listExplain.queryPlanner.winningPlan);
      expect(listStages).toContain('IXSCAN');
      expect(listStages).not.toContain('COLLSCAN');

      const reqExplain = await db
        .collection('requests')
        .find({ buyerId: 'usr_m_buyer1', status: 'locked' })
        .explain('executionStats');
      const reqStages = collectStages(reqExplain.queryPlanner.winningPlan);
      expect(reqStages).toContain('IXSCAN');
      expect(reqStages).not.toContain('COLLSCAN');

      const userExplain = await db
        .collection('users')
        .find({ regId: '22NEC0000501' })
        .explain('executionStats');
      const userStages = collectStages(userExplain.queryPlanner.winningPlan);
      expect(userStages).toContain('IXSCAN');

      const parallelClaims = await Promise.all(
        Array.from({ length: 20 }, () => atomicClaimBuyerSlotMongo(db, 'usr_atomic_test', 2))
      );
      expect(parallelClaims.filter(Boolean)).toHaveLength(2);

      const [lock1, lock2] = await Promise.all([
        atomicAcquireListingLockMongo(db, {
          listingId: 'lst_m_2',
          sellerId: 'usr_m_seller',
          lockFields: { status: 'Fixed/Locked', lockedBuyerId: 'usr_atomic_test' },
        }),
        atomicAcquireListingLockMongo(db, {
          listingId: 'lst_m_2',
          sellerId: 'usr_m_seller',
          lockFields: { status: 'Fixed/Locked', lockedBuyerId: 'usr_other' },
        }),
      ]);
      expect([lock1, lock2].filter(Boolean)).toHaveLength(1);

      const futureIso = new Date(clock.nowMs() + 60000).toISOString();
      await db
        .collection('listings')
        .updateOne(
          { id: 'lst_m_2' },
          { $set: { otpCode: '7391', lockExpiresAt: futureIso, otpExpiresAt: futureIso } }
        );
      const otpFirst = await atomicVerifyHandoverOtpMongo(db, {
        listingId: 'lst_m_2',
        sellerId: 'usr_m_seller',
        lockOwnerId: [lock1, lock2].find(Boolean).lockedBuyerId,
        otpCode: '7391',
        nowIso: clock.nowIso(),
        finalStatus: 'Sold',
      });
      expect(otpFirst).toBeTruthy();
      expect(otpFirst.status).toBe('Sold');

      const otpReplay = await atomicVerifyHandoverOtpMongo(db, {
        listingId: 'lst_m_2',
        sellerId: 'usr_m_seller',
        lockOwnerId: otpFirst.lockedBuyerId,
        otpCode: '7391',
        nowIso: clock.nowIso(),
        finalStatus: 'Sold',
      });
      expect(otpReplay).toBeNull();
    } finally {
      await repo.close();
      await mongod.stop();
    }
  }, 60000);
});
