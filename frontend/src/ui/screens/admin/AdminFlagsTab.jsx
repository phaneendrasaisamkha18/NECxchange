/**
 * @file Wrong-OTP Handover Flags admin tab displaying 7-day blocked buyers.
 * @description Renders flagged student accounts currently under 7-day handover request blocks.
 * @module @necxchange/frontend/ui/screens/admin/AdminFlagsTab
 */

import { KeyRound } from 'lucide-react';
import { formatDate, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';

/**
 * Renders Wrong-OTP Handover Flags tab displaying 7-day blocked buyers.
 * @param {object} props - Wrong-OTP flags list.
 * @returns {JSX.Element} Flags panel.
 */
export function AdminFlagsTab(props) {
  const { flags } = props;
  if (flags.length === 0) {
    return (
      <EmptyState
        icon={KeyRound}
        title="No wrong-OTP flags"
        description="Buyers who enter 3 wrong OTPs during handover are flagged here with a 7-day request block."
      />
    );
  }
  return (
    <div className="space-y-3">
      {flags.map((flag) => (
        <div
          key={flag.id}
          className="card-surface flex flex-wrap items-center justify-between gap-3 border-l-[3px] border-l-amber p-4"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Badge status="Medium" label="3 WRONG OTPS" />
              <span className="text-sm font-semibold tabular-nums text-ink">
                {flag.buyerName}{' '}
                <span className="font-mono text-xs text-slate">({flag.buyerRegId})</span>
              </span>
            </div>
            <p className="text-sm tabular-nums text-slate">
              Listing: <strong>{flag.listingTitle}</strong> · Flagged{' '}
              <span className="font-mono text-xs">{formatDateTime(flag.flaggedAt)}</span>
            </p>
          </div>
          <div className="rounded border border-amber bg-amber-tint px-3 py-1 font-mono text-xs font-medium tabular-nums text-amber">
            BLOCKED UNTIL {formatDate(flag.blockedUntil)}
          </div>
        </div>
      ))}
    </div>
  );
}
