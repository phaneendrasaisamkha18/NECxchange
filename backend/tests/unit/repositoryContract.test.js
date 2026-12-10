/**
 * @file Repository contract tests executing identically across file and MongoDB adapters (Phase 7 / D3).
 * @description Verifies seeding, empty-boot production mode, persistence across reloads, O(1) index sync, reset, and ping.
 * @module @necxchange/backend/tests/unit/repositoryContract
 */

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRepository } from '../../src/db/repository.js';
import { createClock } from '../../src/utils/clock.js';

function applyFakeBulkOp(col, op) {
  if (op.replaceOne) {
    const key = Object.keys(op.replaceOne.filter)[0];
    col.set(String(Reflect.get(op.replaceOne.filter, key)), { ...op.replaceOne.replacement });
    return;
  }
  if (op.deleteMany) {
    const key = Object.keys(op.deleteMany.filter)[0];
    const matcher = Reflect.get(op.deleteMany.filter, key);
    for (const rem of matcher.$in) {
      col.delete(String(rem));
    }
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
      command: async () => ({ ok: 1 }),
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
        updateMany: async () => ({ modifiedCount: 0 }),
        deleteMany: async () => ({ deletedCount: 0 }),
        insertMany: async () => ({ insertedCount: 0 }),
      }),
    }),
  });
}

async function runContractSuite(driver, createRepoFn) {
  const seededRepo = await createRepoFn({ seedDemoData: true });
  expect(seededRepo.mode).toBe(driver === 'file' ? 'json' : 'mongodb');
  expect(await seededRepo.ping()).toBe(true);

  const initialSnap = seededRepo.snapshot();
  expect(initialSnap.state.users.length).toBeGreaterThanOrEqual(8);
  expect(initialSnap.indexes.usersByRegId.get('22NEC0000501')?.id).toBeTruthy();

  await seededRepo.mutate(
    ({ state }) => {
      state.listings.push({
        id: 'lst_contract_1',
        sellerId: state.users[0].id,
        sellerGender: state.users[0].gender,
        sellerBranch: state.users[0].branch,
        sellerYear: state.users[0].year,
        sellerName: state.users[0].fullName,
        itemName: 'Contract Verified Drafter',
        category: 'drafter',
        mode: 'Donate',
        price: 0,
        status: 'Available',
        createdAt: '2026-12-08T10:00:00.000Z',
      });
    },
    ['listings']
  );
  await seededRepo.close();

  const reloadedRepo = await createRepoFn({ seedDemoData: true });
  const reloadedSnap = reloadedRepo.snapshot();
  expect(reloadedSnap.indexes.listingsById.get('lst_contract_1')?.itemName).toBe(
    'Contract Verified Drafter'
  );

  await reloadedRepo.resetToSeed();
  const resetSnap = reloadedRepo.snapshot();
  expect(resetSnap.indexes.listingsById.get('lst_contract_1')).toBeUndefined();
  expect(resetSnap.state.users.length).toBeGreaterThanOrEqual(8);
  await reloadedRepo.close();
}

describe('Phase 7 Repository Contract Suite (file vs mongo adapters)', () => {
  it('enforces identical contract semantics across file store and mongo adapter', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'necxchange-contract-'));
    const mongoBacking = new Map();
    const mongoFactory = createFakeMongoClientFactory(mongoBacking);
    const clock = createClock(new Date('2026-12-08T10:00:00.000Z').getTime());

    try {
      await runContractSuite('file', ({ seedDemoData }) =>
        createRepository({ dataDir: tmpDir, dbDriver: 'file', clock, isTest: true, seedDemoData })
      );

      await runContractSuite('mongo', ({ seedDemoData }) =>
        createRepository({
          dataDir: tmpDir,
          dbDriver: 'mongo',
          mongoUri: 'mongodb://contract.local:27017/necxchange',
          mongoDbName: 'necxchange',
          mongoClientFactory: mongoFactory,
          clock,
          isTest: true,
          seedDemoData,
        })
      );

      const emptyDir = await fs.mkdtemp(path.join(os.tmpdir(), 'necxchange-empty-'));
      try {
        const emptyFileRepo = await createRepository({
          dataDir: emptyDir,
          dbDriver: 'file',
          clock,
          seedDemoData: false,
        });
        expect(emptyFileRepo.snapshot().state.users).toEqual([]);
        expect(emptyFileRepo.snapshot().state.listings).toEqual([]);
        await emptyFileRepo.close();
      } finally {
        await fs.rm(emptyDir, { recursive: true, force: true });
      }
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
