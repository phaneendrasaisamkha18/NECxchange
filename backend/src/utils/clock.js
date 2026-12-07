/**
 * @file Injectable clock utility for deterministic time and deadline testing.
 * @description Allows unit/concurrency tests to advance simulated hours/days without real delays.
 * @module @necxchange/backend/utils/clock
 */

/**
 * Create a mutable clock controller defaulting to system wall-clock time.
 *
 * @param {number|null} [initialMs=null] - Optional fixed start epoch milliseconds.
 * @returns {{ nowMs: () => number, nowIso: () => string, advanceMs: (deltaMs: number) => number, setMs: (epochMs: number) => void }} Clock interface.
 */
export function createClock(initialMs = null) {
  let fixedMs = initialMs;

  return {
    nowMs() {
      return fixedMs === null ? Date.now() : fixedMs;
    },
    nowIso() {
      const value = fixedMs === null ? Date.now() : fixedMs;
      return new Date(value).toISOString();
    },
    advanceMs(deltaMs) {
      const current = fixedMs === null ? Date.now() : fixedMs;
      fixedMs = current + deltaMs;
      return fixedMs;
    },
    setMs(epochMs) {
      fixedMs = epochMs;
    },
  };
}
