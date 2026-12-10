/**
 * @file Idempotency-Key HTTP middleware backed by LRU cache and optional MongoDB TTL collection.
 * @description Prevents duplicate mutations on retries, returns 422 on payload mismatch, and 409 while in-flight.
 * @module @necxchange/backend/middleware/idempotency
 */

import crypto from 'node:crypto';
import { IDEMPOTENCY_TTL_MS } from '@necxchange/shared';
import {
  HTTP_BAD_REQUEST,
  HTTP_CONFLICT,
  HTTP_INTERNAL,
  HTTP_OK,
  HTTP_UNPROCESSABLE,
  RETRY_AFTER_INFLIGHT_SEC,
} from '../config/constants.js';

const MAX_KEY_LEN = 128;
const MONGO_DUPLICATE_KEY_CODE = 11000;

function hashCanonicalBody(body) {
  const serialized = JSON.stringify(body === undefined ? null : body);
  return crypto.createHash('sha256').update(serialized).digest('hex');
}

function sendInFlightConflict(res) {
  res.set('Retry-After', RETRY_AFTER_INFLIGHT_SEC);
  res.status(HTTP_CONFLICT).json({
    ok: false,
    data: null,
    error: 'Duplicate request is currently in progress. Retry shortly.',
    code: 'ERR_IDEMPOTENCY_IN_FLIGHT',
  });
}

function sendMismatchError(res) {
  res.status(HTTP_UNPROCESSABLE).json({
    ok: false,
    data: null,
    error: 'Idempotency-Key cannot be reused with a different request payload.',
    code: 'ERR_IDEMPOTENCY_MISMATCH',
  });
}

async function readStoredRecord(cache, repo, scope) {
  const cached = cache ? cache.get(scope.cacheKey) : null;
  if (cached) {
    return cached;
  }
  const db = repo?.atomic?.getDb();
  if (!db) {
    return null;
  }
  return db
    .collection('idempotencyKeys')
    .findOne({ userId: scope.userId, route: scope.route, key: scope.key });
}

async function insertIdempotencyMongo(db, record) {
  try {
    await db.collection('idempotencyKeys').insertOne(record);
    return true;
  } catch (err) {
    if (err?.code === MONGO_DUPLICATE_KEY_CODE) {
      return false;
    }
    throw err;
  }
}

async function markInFlight({ cache, repo, scope, record }) {
  if (cache) {
    cache.set(scope.cacheKey, record, { ttlMs: IDEMPOTENCY_TTL_MS, tags: ['idempotency'] });
  }
  const db = repo?.atomic?.getDb();
  return db ? insertIdempotencyMongo(db, record) : true;
}

async function saveCompletedRecord({ cache, repo, scope, record }) {
  if (cache) {
    cache.set(scope.cacheKey, record, { ttlMs: IDEMPOTENCY_TTL_MS, tags: ['idempotency'] });
  }
  const db = repo?.atomic?.getDb();
  if (!db) {
    return;
  }
  await db
    .collection('idempotencyKeys')
    .replaceOne({ userId: scope.userId, route: scope.route, key: scope.key }, record, {
      upsert: true,
    });
}

async function clearFailedRecord(cache, repo, scope) {
  if (cache) {
    cache.invalidateTag('idempotency');
  }
  const db = repo?.atomic?.getDb();
  if (db) {
    await db
      .collection('idempotencyKeys')
      .deleteOne({ userId: scope.userId, route: scope.route, key: scope.key });
  }
}

function buildScope(req, rawKey) {
  const userId = req.user?.id || 'anonymous';
  const route = `${req.baseUrl || ''}${req.path || ''}`;
  const key = rawKey.trim();
  return { userId, route, key, cacheKey: `idem:${userId}:${route}:${key}` };
}

function attachResponseRecorder({ res, cache, repo, clock, scope, payloadHash }) {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const status = res.statusCode || HTTP_OK;
    if (status >= HTTP_INTERNAL) {
      void clearFailedRecord(cache, repo, scope);
      return originalJson(body);
    }
    const expiresAt = new Date(clock.nowMs() + IDEMPOTENCY_TTL_MS);
    const record = { ...scope, payloadHash, inFlight: false, status, body, expiresAt };
    void saveCompletedRecord({ cache, repo, scope, record });
    return originalJson(body);
  };
}

function handleExistingRecord(res, existing, payloadHash) {
  if (existing.inFlight) {
    sendInFlightConflict(res);
    return true;
  }
  if (existing.payloadHash !== payloadHash) {
    sendMismatchError(res);
    return true;
  }
  res.set('Idempotent-Replay', 'true');
  res.status(existing.status).json(existing.body);
  return true;
}

async function runIdempotencyFlow({ cache, repo, clock, req, res, next, trimmed }) {
  const scope = buildScope(req, trimmed);
  const payloadHash = hashCanonicalBody(req.body);
  const existing = await readStoredRecord(cache, repo, scope);
  if (existing && handleExistingRecord(res, existing, payloadHash)) {
    return;
  }
  const record = {
    ...scope,
    payloadHash,
    inFlight: true,
    expiresAt: new Date(clock.nowMs() + IDEMPOTENCY_TTL_MS),
  };
  if (!(await markInFlight({ cache, repo, scope, record }))) {
    sendInFlightConflict(res);
    return;
  }
  res.on('close', () => {
    if (!res.writableEnded) {
      void clearFailedRecord(cache, repo, scope);
    }
  });
  attachResponseRecorder({ res, cache, repo, clock, scope, payloadHash });
  next();
}

/**
 * Create Express middleware enforcing `Idempotency-Key` replay, conflict, and mismatch semantics.
 *
 * @param {{ cache: object, repo: object, clock: { nowMs: () => number } }} deps - Middleware dependencies.
 * @returns {Function} Express async middleware.
 */
export function createIdempotencyMiddleware({ cache, repo, clock }) {
  return async function idempotencyMiddleware(req, res, next) {
    const rawKey = req.get('Idempotency-Key');
    if (rawKey === undefined) {
      next();
      return;
    }
    const trimmed = String(rawKey).trim();
    if (!trimmed || trimmed.length > MAX_KEY_LEN) {
      res.status(HTTP_BAD_REQUEST).json({
        ok: false,
        data: null,
        error: 'Idempotency-Key must be a non-empty string up to 128 characters.',
        code: 'ERR_INVALID_IDEMPOTENCY_KEY',
      });
      return;
    }
    try {
      await runIdempotencyFlow({ cache, repo, clock, req, res, next, trimmed });
    } catch (err) {
      next(err);
    }
  };
}
