/**
 * @file Hardened Fetch HTTP client with strict API-vs-local isolation, retry/backoff, coalescing, and wake-up probes.
 * @description Never silently splits data to localStorage when `VITE_API_BASE_URL` is configured; surfaces cold-start wake-up UX.
 * @module @necxchange/frontend/services/api/httpClient
 */

import { computeJitteredDelay, sleepMs, syncServerTimeOffset } from '../../lib/clock';
import { readAdminToken, readApiToken } from '../storage';
import {
  RAW_BASE_URL,
  createAbortBundle,
  getServiceStatus,
  markBackendOnline,
  probeApiHealthNow,
  scheduleRecoveryProbe,
  setConnectionState,
  subscribeServiceStatus,
  triggerSilentBackendWakeup,
  withBackendOrFallback,
} from './apiHealthState';
import { markIdempotencyKeySettled, resolveRequestIdempotencyKey } from './idempotencyKeyStore';

const RETRY_BACKOFF_FACTOR = 2;
const MAX_TRANSIENT_RETRIES = 3;
const BASE_RETRY_MS = 450;
const JITTER_SPREAD_MS = 250;
const HTTP_BAD_GATEWAY = 502;
const HTTP_SERVICE_UNAVAILABLE = 503;
const HTTP_GATEWAY_TIMEOUT = 504;
const TRANSIENT_STATUSES = new Set([
  HTTP_BAD_GATEWAY,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_GATEWAY_TIMEOUT,
]);
const inFlightGets = new Map();

export {
  getServiceStatus,
  probeApiHealthNow,
  subscribeServiceStatus,
  triggerSilentBackendWakeup,
  withBackendOrFallback,
};

function buildRequestHeaders(extraHeaders) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  const token = readApiToken();
  const adminToken = readAdminToken();
  if (token) {
    Object.assign(headers, { Authorization: `Bearer ${token}` });
  }
  if (adminToken) {
    Object.assign(headers, { 'x-admin-token': adminToken });
  }
  return headers;
}

function parseEnvelope(payload) {
  syncServerTimeOffset(payload?.serverNow);
  markBackendOnline();
  return { ok: Boolean(payload.ok), data: payload.data ?? null, error: payload.error ?? null };
}

function isRetryableRequest(method, headers) {
  if (method === 'GET') {
    return true;
  }
  return Boolean(headers && (headers['Idempotency-Key'] || headers['idempotency-key']));
}

async function executeAttempt(path, options, headers) {
  const abort = createAbortBundle(options.signal);
  try {
    const res = await fetch(`${RAW_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: abort.signal,
    });
    if (TRANSIENT_STATUSES.has(res.status)) {
      const transientErr = new Error(`HTTP ${res.status}`);
      transientErr.isTransient = true;
      throw transientErr;
    }
    return parseEnvelope(await res.json());
  } finally {
    abort.clear();
  }
}

function handleAttemptFailure(err, attempt, maxAttempts, externalSignal) {
  if (externalSignal?.aborted) {
    return { aborted: true };
  }
  const isLast = attempt >= maxAttempts - 1;
  const nonTransientParseErr = Boolean(err && !err.isTransient && err.name === 'SyntaxError');
  if (isLast || nonTransientParseErr) {
    setConnectionState('waking');
    scheduleRecoveryProbe();
    return { done: true };
  }
  return { done: false };
}

async function trySingleAttempt(path, options, headers, meta) {
  try {
    return { done: true, response: await executeAttempt(path, options, headers) };
  } catch (err) {
    const state = handleAttemptFailure(err, meta.attempt, meta.maxAttempts, options.signal);
    if (state.aborted) {
      return { done: true, response: { ok: false, data: null, error: 'Request cancelled.' } };
    }
    if (state.done) {
      return {
        done: true,
        response: { ok: false, data: null, error: 'NEC campus server waking up or unreachable.' },
      };
    }
    const delay = computeJitteredDelay(
      BASE_RETRY_MS * RETRY_BACKOFF_FACTOR ** meta.attempt,
      JITTER_SPREAD_MS
    );
    await sleepMs(delay);
    return { done: false };
  }
}

async function executeAttemptLoop(path, options, nextHeaders, maxAttempts) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const step = await trySingleAttempt(path, options, nextHeaders, { attempt, maxAttempts });
    if (step.done) {
      return step.response;
    }
  }
  return { ok: false, data: null, error: 'NEC campus server unreachable.' };
}

async function runWithBackoff(path, options) {
  const method = (options.method || 'GET').toUpperCase();
  const { key, nextHeaders } = resolveRequestIdempotencyKey(
    path,
    options.body,
    buildRequestHeaders(options.headers)
  );
  const maxAttempts = isRetryableRequest(method, nextHeaders) ? MAX_TRANSIENT_RETRIES : 1;

  try {
    return await executeAttemptLoop(path, options, nextHeaders, maxAttempts);
  } finally {
    markIdempotencyKeySettled(key);
  }
}

/**
 * Execute an HTTP API request with GET coalescing, exponential backoff + jitter on GET/idempotent POSTs, and wake-up tracking.
 *
 * @param {string} path - API path beginning with `/`.
 * @param {{ method?: string, body?: unknown, headers?: Record<string, string>, signal?: AbortSignal }} [options] - Request config.
 * @returns {Promise<{ ok: boolean, data: any, error: string|null }>} Normalized API envelope.
 */
export function apiRequest(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' || options.signal) {
    return runWithBackoff(path, options);
  }
  const cacheKey = `${path}::${readApiToken() || 'anon'}`;
  if (inFlightGets.has(cacheKey)) {
    return inFlightGets.get(cacheKey);
  }
  const pending = runWithBackoff(path, options).finally(() => inFlightGets.delete(cacheKey));
  inFlightGets.set(cacheKey, pending);
  return pending;
}
