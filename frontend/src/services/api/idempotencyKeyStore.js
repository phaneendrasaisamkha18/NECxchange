/**
 * @file Client-side Idempotency-Key rotation tracker preventing 422/409 reuse across distinct submissions.
 * @description Reuses a UUID across automatic retries of one request, then rotates once settled or payload changes.
 * @module @necxchange/frontend/services/api/idempotencyKeyStore
 */

import { generateUuid } from '../../lib/clock';

const MAX_IDEMPOTENCY_TRACKED = 64;
const trackedIdemKeys = new Map();

/**
 * Resolve an active `Idempotency-Key`, rotating to a fresh UUID whenever settled or serialized payload changed.
 *
 * @param {string} path - Request API path.
 * @param {unknown} body - Serialized request body payload.
 * @param {Record<string, string>} headers - Prepared request headers.
 * @returns {{ key: string|null, nextHeaders: Record<string, string> }} Bound key and updated headers map.
 */
export function resolveRequestIdempotencyKey(path, body, headers) {
  const rawKey = headers['Idempotency-Key'] || headers['idempotency-key'];
  if (!rawKey) {
    return { key: null, nextHeaders: headers };
  }
  const payloadSig = JSON.stringify([path, body ?? null]);
  const prev = trackedIdemKeys.get(rawKey);
  const shouldRotate = Boolean(prev && (prev.settled || prev.payloadSig !== payloadSig));
  const activeKey = shouldRotate ? generateUuid() : rawKey;
  if (trackedIdemKeys.size >= MAX_IDEMPOTENCY_TRACKED) {
    trackedIdemKeys.clear();
  }
  trackedIdemKeys.set(activeKey, { payloadSig, settled: false });
  return { key: activeKey, nextHeaders: { ...headers, 'Idempotency-Key': activeKey } };
}

/**
 * Mark an `Idempotency-Key` as settled so subsequent user submissions rotate to a new UUID.
 *
 * @param {string|null} key - Active Idempotency-Key tracked for the completed request.
 * @returns {void}
 */
export function markIdempotencyKeySettled(key) {
  if (!key) {
    return;
  }
  const prev = trackedIdemKeys.get(key);
  if (prev) {
    trackedIdemKeys.set(key, { ...prev, settled: true });
  }
}
