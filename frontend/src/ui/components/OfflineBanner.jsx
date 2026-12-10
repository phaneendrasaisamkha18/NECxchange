/**
 * @file Calm aria-live connection and cold-start wake-up banner when API backend is waking or unreachable.
 * @description Shows Render cold-start wake-up feedback with manual Retry without splitting API data into localStorage.
 * @module @necxchange/frontend/ui/components/OfflineBanner
 */

import React, { useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import * as services from '../../services';
import { useApp } from '../../state/AppContext';

/**
 * Render an accessible live notice whenever configured backend API is waking up or unreachable.
 *
 * @returns {import('react').ReactElement|null} Status banner or null when connected or in local demo mode.
 */
export function OfflineBanner() {
  const { serviceStatus } = useApp();
  const [retrying, setRetrying] = useState(false);

  if (!serviceStatus || !serviceStatus.hasBackend || !serviceStatus.isOfflineFallback) {
    return null;
  }

  const handleRetry = async () => {
    setRetrying(true);
    await services.probeApiHealthNow();
    setRetrying(false);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-mode-banner"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-amber bg-amber-tint px-4 py-2 text-center text-xs font-medium text-amber"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>
          Connecting to NEC campus server (free-tier wake-up can take up to 60s). Drafts stay safe.
        </span>
      </span>
      <button
        type="button"
        onClick={handleRetry}
        disabled={retrying}
        className="inline-flex min-h-[28px] items-center gap-1 rounded border border-amber bg-white px-2.5 py-0.5 text-xs font-semibold text-ink hover:bg-paper focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
      >
        <RefreshCw className={`h-3 w-3 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>{retrying ? 'Connecting...' : 'Retry'}</span>
      </button>
    </div>
  );
}
