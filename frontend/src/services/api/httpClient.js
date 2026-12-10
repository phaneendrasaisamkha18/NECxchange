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
const MAX_GET_TRANSIENT_RETRIES = 10;
const WAKING_NOTICE_ATTEMPT = 1;
const BASE_RETRY_MS = 500;
const MAX_RETRY_DELAY_MS = 6000;
const JITTER_SPREAD_MS = 250;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const HTTP_BAD_GATEWAY = 502;
const HTTP_SERVICE_UNAVAILABLE = 503;
const HTTP_GATEWAY_TIMEOUT = 504;
const JSON_CONTENT_TYPE = 'application/json';
const API_PREFIX = '/api';
const API_PREFIX_LEN = API_PREFIX.length;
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

function isTransientProxyError(res) {
  if (TRANSIENT_STATUSES.has(res.status)) {
    return true;
  }
  const contentType = res.headers?.get?.('content-type') || '';
  return (
    !res.ok &&
    res.status >= HTTP_INTERNAL_SERVER_ERROR &&
    contentType !== '' &&
    !contentType.includes(JSON_CONTENT_TYPE)
  );
}

function resolveMaxAttempts(method, headers) {
  if (method === 'GET') {
    return MAX_GET_TRANSIENT_RETRIES;
  }
  return isRetryableRequest(method, headers) ? MAX_TRANSIENT_RETRIES : 1;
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
    if (isTransientProxyError(res)) {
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
  if (attempt >= WAKING_NOTICE_ATTEMPT) {
    setConnectionState('waking');
    scheduleRecoveryProbe();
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
    const cappedBaseMs = Math.min(
      MAX_RETRY_DELAY_MS,
      BASE_RETRY_MS * RETRY_BACKOFF_FACTOR ** meta.attempt
    );
    await sleepMs(computeJitteredDelay(cappedBaseMs, JITTER_SPREAD_MS));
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
  const maxAttempts = resolveMaxAttempts(method, nextHeaders);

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

/**
 * Fetch a protected listing image binary with auth headers and return a CSP-safe `blob:` URL.
 *
 * @param {string} rawPath - Relative image path (`/api/listings/:id/image` or `/listings/:id/image`).
 * @param {AbortSignal} [signal] - Optional abort signal.
 * @returns {Promise<string>} Object URL valid under `img-src 'self' data: blob:`, or empty string on error.
 */
export async function fetchAuthorizedImageBlobUrl(rawPath, signal) {
  if (!RAW_BASE_URL || !rawPath) {
    return rawPath || '';
  }
  const cleanPath = rawPath.startsWith(API_PREFIX) ? rawPath.slice(API_PREFIX_LEN) : rawPath;
  const headers = buildRequestHeaders();
  Reflect.deleteProperty(headers, 'Content-Type');
  const abort = createAbortBundle(signal);
  try {
    const res = await fetch(`${RAW_BASE_URL}${cleanPath}`, { headers, signal: abort.signal });
    return res.ok ? URL.createObjectURL(await res.blob()) : '';
  } catch {
    return '';
  } finally {
    abort.clear();
  }
}
