/**
 * @file Polite visibility-aware polling hook (C6) for queue and handover live updates.
 * @description Polls at most every 15s in API mode, pauses when tab hidden, backs off on error, and aborts on unmount.
 * @module @necxchange/frontend/lib/usePolitePolling
 */

import { useEffect, useRef } from 'react';
import { clearTimer, scheduleTimer } from './clock';
import { POLL_INTERVAL_MS, POLL_MAX_BACKOFF_MS } from './constants';

const BACKOFF_FACTOR = 2;

function isTabVisible() {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

function attachVisibilityPolling(fnRef) {
  const state = { stopped: false, delayMs: POLL_INTERVAL_MS, timerId: null, ctrl: null };
  const scheduleNext = () => {
    clearTimer(state.timerId);
    if (!state.stopped && isTabVisible()) {
      state.timerId = scheduleTimer(runTick, state.delayMs);
    }
  };
  const runTick = async () => {
    if (state.stopped || !isTabVisible()) {
      return;
    }
    state.ctrl?.abort();
    state.ctrl = new AbortController();
    const res = await fnRef.current(state.ctrl.signal).catch(() => ({ ok: false }));
    const nextDelay = Math.min(POLL_MAX_BACKOFF_MS, state.delayMs * BACKOFF_FACTOR);
    state.delayMs = res && res.ok ? POLL_INTERVAL_MS : nextDelay;
    scheduleNext();
  };
  const handleVisibility = () => (isTabVisible() ? runTick() : clearTimer(state.timerId));
  scheduleNext();
  document.addEventListener('visibilitychange', handleVisibility);
  return () => {
    state.stopped = true;
    clearTimer(state.timerId);
    state.ctrl?.abort();
    document.removeEventListener('visibilitychange', handleVisibility);
  };
}

/**
 * Schedule polite background polling that backs off on errors, pauses on hidden tabs, and aborts on unmount.
 *
 * @param {(signal: AbortSignal) => Promise<{ ok?: boolean }|void>} pollFn - Async refresh callback.
 * @param {boolean} enabled - Active only in API mode when view requires live status.
 * @returns {void}
 */
export function usePolitePolling(pollFn, enabled) {
  const fnRef = useRef(pollFn);
  useEffect(() => {
    fnRef.current = pollFn;
  }, [pollFn]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return undefined;
    }
    return attachVisibilityPolling(fnRef);
  }, [enabled]);
}
