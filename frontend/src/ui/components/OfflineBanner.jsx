/**
 * @file Calm aria-live offline fallback banner when API backend is temporarily unreachable.
 * @description Informs students clearly that local fallback mode is saving changes cleanly on device.
 * @module @necxchange/frontend/ui/components/OfflineBanner
 */

import React from 'react';
import { WifiOff } from 'lucide-react';
import { useApp } from '../../state/AppContext';

/**
 * Render an accessible live notice whenever the client switches to localStorage fallback mode.
 *
 * @returns {import('react').ReactElement|null} Status banner or null when connected.
 */
export function OfflineBanner() {
  const { serviceStatus } = useApp();
  if (!serviceStatus || !serviceStatus.isOfflineFallback) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-mode-banner"
      className="border-b border-amber bg-amber-tint px-4 py-2 text-center text-xs font-medium text-amber"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Offline mode: changes are saved on this device</span>
      </span>
    </div>
  );
}
