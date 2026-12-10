/**
 * @file Idempotent MongoDB index definitions and buyer-counter reconciliation helpers.
 * @description Creates compound query indexes matching production access paths (`IXSCAN`) and TTL expiry indexes.
 * @module @necxchange/backend/db/mongoIndexes
 */

/** @type {ReadonlyArray<[string, string]>} */
const BASE_UNIQUE_COLLECTIONS = Object.freeze([
  ['users', 'id'],
  ['users', 'regId'],
  ['users', 'phone'],
  ['roster', 'regId'],
  ['listings', 'id'],
  ['requests', 'id'],
  ['studentRequestCounters', 'userId'],
  ['reports', 'id'],
  ['wrongOtpFlags', 'id'],
  ['notifications', 'id'],
  ['auditEvents', 'id'],
  ['resetOtps', 'regId'],
  ['authLockouts', 'key'],
  ['tokenRevocations', 'jti'],
  ['handoverOtps', 'listingId'],
]);

/** @type {ReadonlyArray<[string, Record<string, 1|-1>]>} */
const COMPOUND_INDEX_SPECS = Object.freeze([
  ['listings', { sellerGender: 1, status: 1, category: 1, createdAt: -1 }],
  ['listings', { sellerGender: 1, status: 1, sellerBranch: 1, createdAt: -1 }],
  ['listings', { status: 1, lockExpiresAt: 1 }],
  ['listings', { sellerId: 1, createdAt: -1 }],
  ['requests', { buyerId: 1, status: 1 }],
  ['requests', { listingId: 1, status: 1, createdAt: 1 }],
  ['reports', { status: 1, urgency: 1, createdAt: -1 }],
  ['reports', { reportedUserId: 1 }],
  ['wrongOtpFlags', { buyerId: 1, flaggedAt: -1 }],
  ['notifications', { userId: 1, createdAt: -1 }],
  ['auditEvents', { listingId: 1, createdAt: -1 }],
]);

const TTL_COLLECTIONS = Object.freeze([
  'idempotencyKeys',
  'resetOtps',
  'authLockouts',
  'tokenRevocations',
  'handoverOtps',
]);

/**
 * Build TTL index creation tasks cleanly across bounded ephemeral collections.
 *
 * @param {import('mongodb').Db} db - MongoDB database handle.
 * @returns {Array<Promise<string>>} Index creation promises.
 */
function buildTtlIndexTasks(db) {
  return [
    db
      .collection('idempotencyKeys')
      .createIndex({ userId: 1, route: 1, key: 1 }, { unique: true, background: true }),
    ...TTL_COLLECTIONS.map((col) =>
      db.collection(col).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, background: true })
    ),
  ];
}

/**
 * Create all unique, compound, and TTL indexes idempotently across MongoDB collections.
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database instance.
 * @returns {Promise<void>} Resolves once all index commands settle.
 */
export async function ensureAllMongoIndexes(db) {
  const uniqueTasks = BASE_UNIQUE_COLLECTIONS.map(([col, field]) =>
    db
      .collection(col)
      .createIndex(Object.fromEntries([[field, 1]]), { unique: true, background: true })
  );
  const queryTasks = COMPOUND_INDEX_SPECS.map(([col, keys]) =>
    db.collection(col).createIndex(keys, { background: true })
  );
  await Promise.allSettled([...uniqueTasks, ...queryTasks, ...buildTtlIndexTasks(db)]);
}

/**
 * Tally active (`pending` or `locked`) requests into a per-buyer count map.
 *
 * @param {Map<string, number>} counts - Mutable buyer counter map.
 * @param {Array<{ buyerId: string, status: string }>} requests - Queue request docs.
 * @returns {void}
 */
function tallyActiveRequests(counts, requests) {
  for (const req of requests) {
    if (req.status === 'pending' || req.status === 'locked') {
      counts.set(req.buyerId, (counts.get(req.buyerId) || 0) + 1);
    }
  }
}

/**
 * Build canonical per-buyer active request counter records from queue requests state.
 *
 * @param {Array<{ id: string }>} users - User documents.
 * @param {Array<{ buyerId: string, status: string }>} requests - Request documents.
 * @returns {Array<{ userId: string, activeCount: number }>} Computed counter snapshots.
 */
export function computeBuyerCounterDocs(users, requests) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const user of users || []) {
    counts.set(user.id, 0);
  }
  tallyActiveRequests(counts, requests || []);
  return Array.from(counts.entries()).map(([userId, activeCount]) => ({ userId, activeCount }));
}
