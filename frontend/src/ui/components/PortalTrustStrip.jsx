/**
 * @file Verified portal identity, session mode indicator, masked verification ID, and safety trust strip.
 * @description Displays honest backend vs local demo session indicators and masked Reg IDs with WCAG AA contrast.
 * @module @necxchange/frontend/ui/components/PortalTrustStrip
 */

import { ShieldCheck } from 'lucide-react';
import { maskIdentityCode } from '../../lib/format.js';

function resolveSessionLabel(user, serviceStatus) {
  if (!serviceStatus || !serviceStatus.hasBackend) {
    return 'Demo mode (this device only)';
  }
  if (serviceStatus.isOfflineFallback) {
    return 'Server waking up...';
  }
  return user ? 'Verified NEC student session' : 'Live NEC backend connected';
}

/**
 * Renders the campus governance trust strip for authenticated or public portal views.
 *
 * @param {object} props - Optional signed-in user record and serviceStatus snapshot.
 * @returns {JSX.Element} Accessible trust strip banner.
 */
export function PortalTrustStrip(props) {
  const user = props?.user || null;
  const sessionLabel = resolveSessionLabel(user, props?.serviceStatus);

  if (!user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-paper px-4 py-2 text-xs text-slate">
        <span className="inline-flex items-center gap-2 font-medium text-ink-2">
          <ShieldCheck
            className="h-4 w-4 shrink-0 text-teal"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-navy">NEC Campus Welfare</strong> — Separate Male
            &amp; Female Portals · Roster Verified · 4-Digit OTP Handover
          </span>
        </span>
        <span className="rounded border border-hairline bg-white px-2 py-0.5 font-mono text-ink-2">
          {sessionLabel}
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper px-4 py-2 text-xs text-slate">
      <div className="flex items-center gap-2 font-medium text-ink-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-teal" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong className="font-semibold text-navy">{user.gender} Portal</strong> — {sessionLabel}{' '}
          ({user.branch}, {user.year} Year)
        </span>
      </div>
      <span className="font-mono text-ink-2">ID: {maskIdentityCode(user.regId)}</span>
    </div>
  );
}
