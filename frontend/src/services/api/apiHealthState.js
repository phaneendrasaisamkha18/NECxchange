/**
 * @file API connectivity state, silent Render wake-up probe, and background recovery timer helpers.
 * @description Keeps cold-start `/health` probes silent while immediately clearing the waking banner on recovery.
 * @module @necxchange/frontend/services/api/apiHealthState
 */

import {
  clearTimer,
  readSessionFlag,
  scheduleTimer,
  sleepMs,
  writeSessionFlag,
} from '../../lib/clock';
import {
  API_TIMEOUT_MS,
  HEALTH_RETRY_BASE_MS,
  HEALTH_RETRY_MAX_MS,
  WAKEUP_PROBE_TIMEOUT_MS,
} from '../../lib/constants';

const RETRY_BACKOFF_FACTOR = 2;
const MAX_MANUAL_HEALTH_PROBES = 4;
const MANUAL_HEALTH_RETRY_MS = 2000;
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

export const RAW_BASE_URL = normalizeApiBaseUrl(import.meta.env?.VITE_API_BASE_URL);
const HAS_BACKEND = Boolean(RAW_BASE_URL);

const statusState = {
  hasBackend: HAS_BACKEND,
  connectionState: HAS_BACKEND ? 'connecting' : 'local',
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

/**
 * Update the tracked API connection state when backend mode is active.
 *
 * @param {'connecting'|'online'|'waking'|'unreachable'} nextState - Target connection state.
 * @returns {void}
 */
export function setConnectionState(nextState) {
  if (!statusState.hasBackend || statusState.connectionState === nextState) {
    return;
  }
  statusState.connectionState = nextState;
  notifyListeners();
}

/**
 * Build an `AbortController` timeout bundle linked to an optional external cancellation signal.
 *
 * @param {AbortSignal|undefined} externalSignal - Optional caller abort signal.
 * @param {number} [timeoutMs=API_TIMEOUT_MS] - Request timeout in milliseconds.
 * @returns {{ signal: AbortSignal, clear: () => void }} Abort bundle.
 */
export function createAbortBundle(externalSignal, timeoutMs = API_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = scheduleTimer(() => controller.abort(), timeoutMs);
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  return { signal: controller.signal, clear: () => clearTimer(timer) };
}

function clearRecoveryTimer() {
  if (statusState.timerId !== null) {
    clearTimer(statusState.timerId);
    statusState.timerId = null;
  }
}

/**
 * Clear pending wake-up probes and transition backend state to `online`.
 *
 * @returns {void}
 */
export function markBackendOnline() {
  clearRecoveryTimer();
  statusState.retryDelayMs = HEALTH_RETRY_BASE_MS;
  setConnectionState('online');
}

async function fetchHealthOnce() {
  const abort = createAbortBundle(undefined, API_TIMEOUT_MS);
  try {
    const res = await fetch(`${RAW_BASE_URL}/health`, { signal: abort.signal });
    return Boolean(res.ok);
  } catch {
    return false;
  } finally {
    abort.clear();
  }
}

async function runHealthProbeLoop(maxAttempts) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (await fetchHealthOnce()) {
      markBackendOnline();
      return true;
    }
    if (attempt < maxAttempts - 1) {
      await sleepMs(MANUAL_HEALTH_RETRY_MS);
    }
  }
  return false;
}

/**
 * Probe `/api/health` cleanly; silent background probes never trigger offline/Retry banner flicker.
 *
 * @param {{ silent?: boolean }} [options] - Optional silent flag for background recovery checks.
 * @returns {Promise<boolean>} True when backend responds healthy.
 */
export async function probeApiHealthNow(options = {}) {
  if (!statusState.hasBackend) {
    return false;
  }
  const silent = Boolean(options?.silent);
  if (!silent) {
    setConnectionState('connecting');
  }
  const maxAttempts = silent ? 1 : MAX_MANUAL_HEALTH_PROBES;
  if (await runHealthProbeLoop(maxAttempts)) {
    return true;
  }
  if (!silent) {
    setConnectionState('unreachable');
    scheduleRecoveryProbe();
  }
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
        markBackendOnline();
      }
    })
    .catch(() => undefined)
    .finally(() => abort.clear());
}

/**
 * Schedule an exponential-backoff silent recovery health probe while the backend is waking.
 *
 * @returns {void}
 */
export function scheduleRecoveryProbe() {
  if (!statusState.hasBackend || statusState.timerId !== null || typeof window === 'undefined') {
    return;
  }
  statusState.timerId = scheduleTimer(async () => {
    statusState.timerId = null;
    if (await probeApiHealthNow({ silent: true })) {
      return;
    }
    statusState.retryDelayMs = Math.min(
      HEALTH_RETRY_MAX_MS,
      statusState.retryDelayMs * RETRY_BACKOFF_FACTOR
    );
    scheduleRecoveryProbe();
  }, statusState.retryDelayMs);
}

/**
 * Route domain calls strictly to REST API when configured, or to localStorage fallback when unset.
 *
 * @param {() => Promise<object>} apiFn - HTTP API operation.
 * @param {() => Promise<object>} localFn - Local storage standalone operation.
 * @returns {Promise<object>} Uniform `{ ok, data, error }` response.
 */
export async function withBackendOrFallback(apiFn, localFn) {
  return statusState.hasBackend ? apiFn() : localFn();
}
