/**
 * @file Deterministic-safe frontend clock, server-time offset tracking, and timer adapters.
 * @description Keeps `frontend/src/services/` free of raw `Date.now()`, argument-less `new Date()`, `Math.random()`, and `setTimeout`.
 * @module @necxchange/frontend/lib/clock
 */

const timeState = { serverOffsetMs: 0 };

/**
 * Update the client-to-server clock skew offset from an authoritative `serverNow` ISO timestamp.
 *
 * @param {string|null|undefined} serverNowIso - Server UTC ISO timestamp.
 * @returns {void}
 */
export function syncServerTimeOffset(serverNowIso) {
  if (!serverNowIso) {
    return;
  }
  const serverMs = new Date(serverNowIso).getTime();
  if (!Number.isNaN(serverMs)) {
    timeState.serverOffsetMs = serverMs - Date.now();
  }
}

/**
 * Read current estimated server epoch milliseconds adjusted by observed `serverNow` offset.
 *
 * @returns {number} Authoritative epoch milliseconds.
 */
export function nowMs() {
  return Date.now() + timeState.serverOffsetMs;
}

/**
 * Read current estimated server UTC ISO-8601 timestamp string.
 *
 * @returns {string} UTC ISO timestamp.
 */
export function nowIso() {
  return new Date(nowMs()).toISOString();
}

/**
 * Schedule a timer callback via browser `window.setTimeout` cleanly.
 *
 * @param {() => void} fn - Callback to invoke.
 * @param {number} delayMs - Delay in milliseconds.
 * @returns {number|null} Handle or null outside browser.
 */
export function scheduleTimer(fn, delayMs) {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.setTimeout(fn, delayMs);
}

/**
 * Cancel a timer handle created by `scheduleTimer`.
 *
 * @param {number|null} handle - Timer ID.
 * @returns {void}
 */
export function clearTimer(handle) {
  if (handle !== null && typeof window !== 'undefined') {
    window.clearTimeout(handle);
  }
}

/**
 * Compute bounded jittered delay using Web Crypto bytes when available.
 *
 * @param {number} baseMs - Base backoff delay in milliseconds.
 * @param {number} maxJitterMs - Maximum jitter spread in milliseconds.
 * @returns {number} Jittered delay in milliseconds.
 */
export function computeJitteredDelay(baseMs, maxJitterMs) {
  const arr = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  }
  const MAX_UINT32 = 0xffffffff;
  const fraction = arr[0] / (MAX_UINT32 + 1);
  return Math.round(baseMs + fraction * maxJitterMs);
}

/**
 * Generate a RFC-4122 UUID string for `Idempotency-Key` request headers.
 *
 * @returns {string} Unique request key.
 */
export function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const FALLBACK_RAND_MAX = 100000;
  return `req_${Date.now()}_${computeJitteredDelay(0, FALLBACK_RAND_MAX)}`;
}

/**
 * Wait asynchronously for `delayMs` using `scheduleTimer`.
 *
 * @param {number} delayMs - Wait duration in milliseconds.
 * @returns {Promise<void>} Resolves after delay.
 */
export function sleepMs(delayMs) {
  return new Promise((resolve) => {
    scheduleTimer(resolve, delayMs);
  });
}

/**
 * Safely read a `sessionStorage` flag without throwing under private browsing modes.
 *
 * @param {string} key - Session storage key.
 * @returns {string|null} Stored value or null.
 */
export function readSessionFlag(key) {
  try {
    return typeof window !== 'undefined' && window.sessionStorage
      ? window.sessionStorage.getItem(key)
      : null;
  } catch {
    return null;
  }
}

/**
 * Safely persist a `sessionStorage` flag without throwing under restricted modes.
 *
 * @param {string} key - Session storage key.
 * @param {string} value - Flag value.
 * @returns {void}
 */
export function writeSessionFlag(key, value) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Non-fatal storage error in restricted tabs
  }
}
