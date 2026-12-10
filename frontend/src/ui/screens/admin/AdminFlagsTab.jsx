/**
 * @file Wrong-OTP Handover Flags admin tab displaying 7-day blocked buyers.
 * @description Uses IdText, formatPersonName, and clean Inter/Plus Jakarta Sans typography.
 * @module @necxchange/frontend/ui/screens/admin/AdminFlagsTab
 */

import { KeyRound } from 'lucide-react';
import { formatDate, formatDateTime, formatPersonName } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { IdText } from '../../components/IdText.jsx';

/**
 * Renders Wrong-OTP Handover Flags tab displaying 7-day blocked buyers.
 *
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
              <Badge status="Medium" label="3 Wrong OTPs" />
              <span className="text-sm font-semibold text-ink">
                {formatPersonName(flag.buyerName)}{' '}
                <IdText className="text-xs font-normal text-ink-soft">({flag.buyerRegId})</IdText>
              </span>
            </div>
            <p className="text-sm tabular-nums text-ink-soft">
              Listing: <strong>{flag.listingTitle}</strong> · Flagged{' '}
              <span className="text-xs">{formatDateTime(flag.flaggedAt)}</span>
            </p>
          </div>
          <Badge tone="amber">Blocked until {formatDate(flag.blockedUntil)}</Badge>
        </div>
      ))}
    </div>
  );
}
