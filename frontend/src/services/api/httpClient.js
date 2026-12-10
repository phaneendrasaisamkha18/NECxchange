/**
 * @file Fetch HTTP client with AbortController timeouts, offline detection, and backoff recovery.
 * @description Connects UI services to the Express backend when `VITE_API_BASE_URL` is configured.
 * @module @necxchange/frontend/services/api/httpClient
 */

import { clearTimer, scheduleTimer, syncServerTimeOffset } from '../../lib/clock';
import { API_TIMEOUT_MS, HEALTH_RETRY_BASE_MS, HEALTH_RETRY_MAX_MS } from '../../lib/constants';
import { readAdminToken, readApiToken } from '../storage';

const RETRY_BACKOFF_FACTOR = 2;
const HTTP_SERVER_ERR_START = 500;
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

const statusState = {
  hasBackend: Boolean(RAW_BASE_URL),
  isOfflineFallback: false,
  retryDelayMs: HEALTH_RETRY_BASE_MS,
  timerId: null,
};
const listeners = new Set();

function notifyListeners() {
  const snapshot = getServiceStatus();
  for (const listener of listeners) {
    listener(snapshot);
  }
}

/**
 * Retrieve current backend connectivity and offline fallback mode state.
 *
 * @returns {{ hasBackend: boolean, isOfflineFallback: boolean }} Connection state snapshot.
 */
export function getServiceStatus() {
  return { hasBackend: statusState.hasBackend, isOfflineFallback: statusState.isOfflineFallback };
}

/**
 * Subscribe UI components to API online/offline fallback state transitions.
 *
 * @param {(status: { hasBackend: boolean, isOfflineFallback: boolean }) => void} listener - Callback function.
 * @returns {() => void} Unsubscribe cleanup handler.
 */
export function subscribeServiceStatus(listener) {
  listeners.add(listener);
  listener(getServiceStatus());
  return () => {
    listeners.delete(listener);
  };
}

function scheduleHealthRecoveryProbe() {
  if (!statusState.hasBackend || statusState.timerId !== null || typeof window === 'undefined') {
    return;
  }
  statusState.timerId = scheduleTimer(async () => {
    statusState.timerId = null;
    try {
      const controller = new AbortController();
      const timeout = scheduleTimer(() => controller.abort(), API_TIMEOUT_MS);
      const res = await fetch(`${RAW_BASE_URL}/health`, { signal: controller.signal });
      clearTimer(timeout);
      if (res.ok) {
        markApiOnline();
        return;
      }
    } catch {
      // Retry with exponential backoff
    }
    statusState.retryDelayMs = Math.min(
      HEALTH_RETRY_MAX_MS,
      statusState.retryDelayMs * RETRY_BACKOFF_FACTOR
    );
    scheduleHealthRecoveryProbe();
  }, statusState.retryDelayMs);
}

/**
 * Mark backend API unreachable and begin automatic health recovery polling.
 *
 * @returns {void}
 */
function enterOfflineFallbackMode() {
  if (!statusState.hasBackend || statusState.isOfflineFallback) {
    return;
  }
  statusState.isOfflineFallback = true;
  notifyListeners();
  scheduleHealthRecoveryProbe();
}

/**
 * Reset offline fallback state directly when live API calls succeed.
 *
 * @returns {void}
 */
function markApiOnline() {
  if (!statusState.isOfflineFallback) {
    return;
  }
  statusState.isOfflineFallback = false;
  statusState.retryDelayMs = HEALTH_RETRY_BASE_MS;
  notifyListeners();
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

function createAbortBundle(externalSignal) {
  const controller = new AbortController();
  const timer = scheduleTimer(() => controller.abort(), API_TIMEOUT_MS);
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  return {
    signal: controller.signal,
    clear: () => clearTimer(timer),
  };
}

function normalizeApiEnvelope(payload) {
  return {
    ok: Boolean(payload.ok),
    data: payload.data ?? null,
    error: payload.error ?? null,
  };
}

function buildNetworkError(err) {
  const networkErr = new Error(err?.message || 'Backend unreachable.');
  networkErr.isNetworkFailure = true;
  return networkErr;
}

function parseSuccessEnvelope(payload) {
  syncServerTimeOffset(payload?.serverNow);
  markApiOnline();
  return normalizeApiEnvelope(payload);
}

/**
 * Execute a JSON HTTP request against `VITE_API_BASE_URL` with timeout protection.
 *
 * @param {string} path - API path beginning with `/`.
 * @param {{ method?: string, body?: unknown, headers?: Record<string, string>, signal?: AbortSignal }} [options] - Request config.
 * @returns {Promise<{ ok: boolean, data: any, error: string|null }>} Normalized API envelope.
 */
export async function apiRequest(path, options = {}) {
  const abort = createAbortBundle(options.signal);
  try {
    const res = await fetch(`${RAW_BASE_URL}${path}`, {
      method: options.method || 'GET',
      headers: buildRequestHeaders(options.headers),
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: abort.signal,
    });
    if (res.status >= HTTP_SERVER_ERR_START) {
      throw new Error(`HTTP ${res.status}`);
    }
    return parseSuccessEnvelope(await res.json());
  } catch (err) {
    if (options.signal?.aborted) {
      return { ok: false, data: null, error: 'Request cancelled.' };
    }
    throw buildNetworkError(err);
  } finally {
    abort.clear();
  }
}

/**
 * Execute `apiFn` when backend is configured and online, falling back seamlessly to `localFn` on outage.
 *
 * @param {() => Promise<object>} apiFn - HTTP API operation.
 * @param {() => Promise<object>} localFn - Local storage offline operation.
 * @returns {Promise<object>} Uniform `{ ok, data, error }` response.
 */
export async function withBackendOrFallback(apiFn, localFn) {
  if (!statusState.hasBackend || statusState.isOfflineFallback) {
    return localFn();
  }
  try {
    return await apiFn();
  } catch (err) {
    if (err && err.isNetworkFailure) {
      enterOfflineFallbackMode();
    }
    return localFn();
  }
}
