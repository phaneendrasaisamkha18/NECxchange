/**
 * @file Verified portal identity and campus-rule trust banner.
 * @description Displays isolated portal verification details for both public auth views and signed-in views.
 * @module @necxchange/frontend/ui/components/PortalTrustStrip
 */

import { ShieldCheck } from 'lucide-react';

/**
 * Renders the campus governance trust strip for authenticated or public portal views.
 * @param {object} props - Optional signed-in user record.
 * @returns {JSX.Element} Accessible trust strip banner.
 */
export function PortalTrustStrip(props) {
  const user = props?.user || null;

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
        <span className="font-mono text-ink-2">Narayana Engineering College, Nellore</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-paper px-4 py-2 text-xs text-slate">
      <div className="flex items-center gap-2 font-medium text-ink-2">
        <ShieldCheck className="h-4 w-4 shrink-0 text-teal" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong className="font-semibold text-navy">{user.gender} Portal</strong> — Peer items are
          isolated to verified NEC {user.gender.toLowerCase()} students ({user.branch}, {user.year}{' '}
          Year)
        </span>
      </div>
      <span className="font-mono text-ink-2">Reg ID: {user.regId}</span>
    </div>
  );
}
