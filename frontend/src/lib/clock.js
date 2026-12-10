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
