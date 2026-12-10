/**
 * @file Hardened Fetch HTTP client with strict API-vs-local isolation, retry/backoff, coalescing, and wake-up probes.
 * @description Never silently splits data to localStorage when `VITE_API_BASE_URL` is configured; surfaces cold-start wake-up UX.
 * @module @necxchange/frontend/services/api/httpClient
 */

import {
  clearTimer,
  computeJitteredDelay,
  readSessionFlag,
  scheduleTimer,
  sleepMs,
  syncServerTimeOffset,
  writeSessionFlag,
} from '../../lib/clock';
import {
  API_TIMEOUT_MS,
  HEALTH_RETRY_BASE_MS,
  HEALTH_RETRY_MAX_MS,
  WAKEUP_PROBE_TIMEOUT_MS,
} from '../../lib/constants';
import { readAdminToken, readApiToken } from '../storage';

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
const WAKEUP_SESSION_KEY = 'nec_api_wakeup_pinged_v1';

function normalizeApiBaseUrl(rawUrl) {
  const cleaned = String(rawUrl || '')
    .trim()
    .replace(/\/+$/, '');
  if (!cleaned) {
    return '';
  }
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
}

const RAW_BASE_URL = normalizeApiBaseUrl(import.meta.env?.VITE_API_BASE_URL);
const HAS_BACKEND = Boolean(RAW_BASE_URL);

const statusState = {
  hasBackend: HAS_BACKEND,
  connectionState: HAS_BACKEND ? 'connecting' : 'local',
  retryDelayMs: HEALTH_RETRY_BASE_MS,
  timerId: null,
};
const listeners = new Set();
const inFlightGets = new Map();

function notifyListeners() {
  const snapshot = getServiceStatus();
  for (const listener of listeners) {
    listener(snapshot);
  }
}

/**
 * Retrieve current backend connectivity state (`local`, `connecting`, `online`, `waking`, or `unreachable`).
 *
 * @returns {{ hasBackend: boolean, isOfflineFallback: boolean, connectionState: string }} Connection state snapshot.
 */
export function getServiceStatus() {
  return {
    hasBackend: statusState.hasBackend,
    isOfflineFallback:
      statusState.connectionState === 'waking' || statusState.connectionState === 'unreachable',
    connectionState: statusState.connectionState,
  };
}

/**
 * Subscribe UI components to API connection state transitions cleanly.
 *
 * @param {(status: { hasBackend: boolean, isOfflineFallback: boolean, connectionState: string }) => void} listener - Callback function.
 * @returns {() => void} Unsubscribe cleanup handler.
 */
export function subscribeServiceStatus(listener) {
  listeners.add(listener);
  listener(getServiceStatus());
  return () => {
    listeners.delete(listener);
  };
}

function setConnectionState(nextState) {
  if (!statusState.hasBackend || statusState.connectionState === nextState) {
    return;
  }
  statusState.connectionState = nextState;
  notifyListeners();
}

function createAbortBundle(externalSignal, timeoutMs = API_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = scheduleTimer(() => controller.abort(), timeoutMs);
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  return { signal: controller.signal, clear: () => clearTimer(timer) };
}

/**
 * Probe `/api/health` immediately when retrying after a cold-start unreachable banner.
 *
 * @returns {Promise<boolean>} True when backend responds healthy.
 */
export async function probeApiHealthNow() {
  if (!statusState.hasBackend) {
    return false;
  }
  const abort = createAbortBundle(undefined, API_TIMEOUT_MS);
  try {
    setConnectionState('connecting');
    const res = await fetch(`${RAW_BASE_URL}/health`, { signal: abort.signal });
    if (res.ok) {
      statusState.retryDelayMs = HEALTH_RETRY_BASE_MS;
      setConnectionState('online');
      return true;
    }
  } catch {
    // Still waking up or unavailable
  } finally {
    abort.clear();
  }
  setConnectionState('unreachable');
  return false;
}

/**
 * Fire one silent non-blocking `GET /health` wake-up ping per browser session in API mode (never in local mode).
 *
 * @returns {void}
 */
export function triggerSilentBackendWakeup() {
  if (!statusState.hasBackend || readSessionFlag(WAKEUP_SESSION_KEY)) {
    return;
  }
  writeSessionFlag(WAKEUP_SESSION_KEY, '1');
  const abort = createAbortBundle(undefined, WAKEUP_PROBE_TIMEOUT_MS);
  fetch(`${RAW_BASE_URL}/health`, { signal: abort.signal })
    .then((res) => {
      if (res.ok) {
        setConnectionState('online');
      }
    })
    .catch(() => undefined)
    .finally(() => abort.clear());
}

function scheduleRecoveryProbe() {
  if (!statusState.hasBackend || statusState.timerId !== null || typeof window === 'undefined') {
    return;
  }
  statusState.timerId = scheduleTimer(async () => {
    statusState.timerId = null;
    if (await probeApiHealthNow()) {
      return;
    }
    statusState.retryDelayMs = Math.min(
      HEALTH_RETRY_MAX_MS,
      statusState.retryDelayMs * RETRY_BACKOFF_FACTOR
    );
    scheduleRecoveryProbe();
  }, statusState.retryDelayMs);
}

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
  setConnectionState('online');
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
  setConnectionState('waking');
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

async function runWithBackoff(path, options) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = buildRequestHeaders(options.headers);
  const maxAttempts = isRetryableRequest(method, headers) ? MAX_TRANSIENT_RETRIES : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const step = await trySingleAttempt(path, options, headers, { attempt, maxAttempts });
    if (step.done) {
      return step.response;
    }
  }
  return { ok: false, data: null, error: 'NEC campus server unreachable.' };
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
 * Route domain calls strictly to REST API when `VITE_API_BASE_URL` is configured, or to localStorage fallback when unset.
 *
 * @param {() => Promise<object>} apiFn - HTTP API operation.
 * @param {() => Promise<object>} localFn - Local storage standalone operation.
 * @returns {Promise<object>} Uniform `{ ok, data, error }` response.
 */
export async function withBackendOrFallback(apiFn, localFn) {
  return statusState.hasBackend ? apiFn() : localFn();
}
