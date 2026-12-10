/**
 * @file Atomic conditional MongoDB operations for anti-hoarding counters, locks, OTPs, and idempotency.
 * @description Executes race-safe `findOneAndUpdate` and bounded `bulkWrite` primitives directly against MongoDB.
 * @module @necxchange/backend/db/mongoAtomic
 */

import { MAX_SWEEP_BATCH } from '../../../shared/src/clock.js';
import { MAX_ACTIVE_REQUESTS } from '../../../shared/src/constants.js';
import { computeBuyerCounterDocs } from './mongoIndexes.js';

/**
 * Verify Mongo collection handle exposes `findOneAndUpdate`.
 *
 * @param {import('mongodb').Collection<any>|undefined|null} col - Collection handle.
 * @returns {boolean} True when atomic `findOneAndUpdate` is supported.
 */
function hasMongoWriteApi(col) {
  return Boolean(col && typeof col.findOneAndUpdate === 'function');
}

/**
 * Recompute per-buyer active request counters from queue state and upsert into MongoDB on boot.
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database.
 * @param {Array<{ id: string }>} users - Loaded users list.
 * @param {Array<{ buyerId: string, status: string }>} requests - Loaded queue requests list.
 * @returns {Promise<void>} Resolves once counter collection matches canonical queue state.
 */
export async function reconcileMongoBuyerCounters(db, users, requests) {
  const col = db?.collection('studentRequestCounters');
  const docs = computeBuyerCounterDocs(users, requests);
  if (!col || typeof col.bulkWrite !== 'function' || docs.length === 0) {
    return;
  }
  const ops = docs.map((entry) => ({
    replaceOne: { filter: { userId: entry.userId }, replacement: entry, upsert: true },
  }));
  await col.bulkWrite(ops, { ordered: false });
}

/**
 * Atomically increment a buyer's active request counter only when below `maxActive`.
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database.
 * @param {string} buyerId - Student user ID.
 * @param {number} [maxActive=MAX_ACTIVE_REQUESTS] - Active cap.
 * @returns {Promise<boolean>} True if slot was claimed atomically, false if cap reached.
 */
export async function atomicClaimBuyerSlotMongo(db, buyerId, maxActive = MAX_ACTIVE_REQUESTS) {
  const col = db?.collection('studentRequestCounters');
  if (!col || !hasMongoWriteApi(col)) {
    return true;
  }
  if (typeof col.updateOne === 'function') {
    await col.updateOne(
      { userId: buyerId },
      { $setOnInsert: { userId: buyerId, activeCount: 0 } },
      { upsert: true }
    );
  }
  const updated = await col.findOneAndUpdate(
    { userId: buyerId, activeCount: { $lt: maxActive } },
    { $inc: { activeCount: 1 } },
    { returnDocument: 'after' }
  );
  return Boolean(updated);
}

/**
 * Atomically decrement a buyer's active request counter on cancel, no-show, completion, or rollback.
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database.
 * @param {string} buyerId - Student user ID.
 * @returns {Promise<void>} Resolves after counter decrement.
 */
export async function atomicReleaseBuyerSlotMongo(db, buyerId) {
  const col = db?.collection('studentRequestCounters');
  if (!col || !hasMongoWriteApi(col) || !buyerId) {
    return;
  }
  await col.findOneAndUpdate(
    { userId: buyerId, activeCount: { $gt: 0 } },
    { $inc: { activeCount: -1 } },
    { returnDocument: 'after' }
  );
}

/**
 * Atomically transition an Available listing into `Fixed/Locked` only when currently unlocked.
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database.
 * @param {{ listingId: string, sellerId: string, lockFields: Record<string, unknown> }} params - Conditional lock args.
 * @returns {Promise<object|null>} Updated listing or null when race lost.
 */
export async function atomicAcquireListingLockMongo(db, { listingId, sellerId, lockFields }) {
  const col = db?.collection('listings');
  if (!col || !hasMongoWriteApi(col)) {
    return null;
  }
  return col.findOneAndUpdate(
    { id: listingId, sellerId, status: 'Available' },
    { $set: lockFields },
    { returnDocument: 'after' }
  );
}

/**
 * Build conditional filter matching active lock owner and unexpired lock/OTP deadlines.
 *
 * @param {{ listingId: string, sellerId: string, lockOwnerId: string, otpCode: string, nowIso: string }} params - Verification filter inputs.
 * @returns {Record<string, unknown>} Mongo filter document.
 */
function buildVerifyOtpFilter(params) {
  return {
    id: params.listingId,
    sellerId: params.sellerId,
    status: 'Fixed/Locked',
    lockedBuyerId: params.lockOwnerId,
    otpCode: params.otpCode,
    lockExpiresAt: { $gt: params.nowIso },
    otpExpiresAt: { $gt: params.nowIso },
  };
}

/**
 * Atomically verify handover OTP conditionally on active lock owner and unexpired lock/OTP windows.
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database.
 * @param {{ listingId: string, sellerId: string, lockOwnerId: string, otpCode: string, nowIso: string, finalStatus: string }} params - Verification args.
 * @returns {Promise<object|null>} Updated completed listing or null when condition failed.
 */
export async function atomicVerifyHandoverOtpMongo(db, params) {
  const col = db?.collection('listings');
  if (!col || !hasMongoWriteApi(col)) {
    return null;
  }
  const update = {
    status: params.finalStatus,
    completedAt: params.nowIso,
    otpCode: null,
    otpExpiresAt: null,
    otpAttempts: 0,
  };
  return col.findOneAndUpdate(
    buildVerifyOtpFilter(params),
    { $set: update },
    { returnDocument: 'after' }
  );
}

/**
 * Apply batched conditional lock-expiry updates cleanly (`<= 200` ops per tick).
 *
 * @param {import('mongodb').Db} db - Connected MongoDB database.
 * @param {Array<{ id: string, fields: Record<string, unknown> }>} updates - Expired listing patch list.
 * @param {string} nowIso - Current UTC ISO timestamp.
 * @returns {Promise<void>} Resolves once batch finishes.
 */
export async function atomicBulkExpireListingsMongo(db, updates, nowIso) {
  const col = db?.collection('listings');
  if (!col || typeof col.bulkWrite !== 'function' || updates.length === 0) {
    return;
  }
  const ops = updates.slice(0, MAX_SWEEP_BATCH).map((entry) => ({
    updateOne: {
      filter: {
        id: entry.id,
        status: 'Fixed/Locked',
        $or: [{ lockExpiresAt: { $lte: nowIso } }, { lockExpiresAt: null }],
      },
      update: { $set: entry.fields },
    },
  }));
  await col.bulkWrite(ops, { ordered: false });
}
