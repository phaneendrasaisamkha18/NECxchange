/**
 * @file Automatic retry hook when API connectivity recovers from waking or unreachable state.
 * @description Prevents views stuck on transient cold-start error cards from staying stale once backend comes online.
 * @module @necxchange/frontend/lib/useAutoRetryOnOnline
 */

import { useEffect, useRef } from 'react';

/**
 * Re-run a view's loader once when connectivity transitions back to `online` while an error is shown.
 *
 * @param {{ error?: string, connectionState?: string, onRetry: () => void }} params - Hook config.
 * @returns {void}
 */
export function useAutoRetryOnOnline({ error, connectionState, onRetry }) {
  const prevConnRef = useRef(connectionState);
  const retriedRef = useRef(false);

  useEffect(() => {
    if (!error) {
      retriedRef.current = false;
    }
    const recovered = prevConnRef.current !== 'online' && connectionState === 'online';
    prevConnRef.current = connectionState;
    if (error && recovered && !retriedRef.current) {
      retriedRef.current = true;
      onRetry();
    }
  }, [error, connectionState, onRetry]);
}
