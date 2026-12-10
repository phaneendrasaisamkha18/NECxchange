/**
 * @file Verified portal identity and honest session status indicator.
 * @description Shows Verified NEC student session only when authenticated against live API, or Demo mode when API is unconfigured.
 * @module @necxchange/frontend/ui/components/PortalTrustStrip
 */

import { ShieldCheck } from 'lucide-react';
import { formatPersonName, maskIdentityCode } from '../../lib/format.js';
import { IdText } from './IdText.jsx';

function resolveSessionLabel(user, serviceStatus) {
  if (!serviceStatus || !serviceStatus.hasBackend) {
    return 'Demo mode (this device only)';
  }
  if (serviceStatus.isOfflineFallback) {
    return 'Server waking up...';
  }
  return user ? 'Verified NEC student session' : '';
}

/**
 * Renders the honest portal identity strip for authenticated students or local fallback notice.
 *
 * @param {object} props - Signed-in user record and serviceStatus snapshot.
 * @returns {JSX.Element | null} Accessible trust bar or null when unnecessary.
 */
export function PortalTrustStrip(props) {
  const user = props?.user || null;
  const serviceStatus = props?.serviceStatus;
  const sessionLabel = resolveSessionLabel(user, serviceStatus);

  if (!user) {
    if (!sessionLabel) {
      return null;
    }
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-4 py-2.5 text-sm text-ink-soft">
        <span className="font-medium text-ink">{sessionLabel}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-ink-soft shadow-card">
      <div className="flex items-center gap-2 font-medium text-ink">
        <ShieldCheck
          className="h-4 w-4 shrink-0 text-accent-text"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>
          <strong className="font-semibold text-ink">{user.gender} Portal</strong>
          {sessionLabel ? ` · ${sessionLabel}` : ''} · {formatPersonName(user.fullName)} (
          {user.year} Year · {user.branch})
        </span>
      </div>
      <IdText className="text-ink-soft">{maskIdentityCode(user.regId)}</IdText>
    </div>
  );
}
