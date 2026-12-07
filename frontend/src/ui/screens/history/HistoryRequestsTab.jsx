/**
 * @file Modular buyer requests tab combining locked meetups, active queues, and verified handovers.
 * @description Delegates individual card layout cleanly to HistoryRequestCards.
 * @module @necxchange/frontend/ui/screens/history/HistoryRequestsTab
 */

import { Link } from 'react-router-dom';
import { CheckCircle2, History as HistoryIcon } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';
import { FifoTracker, LockedMeetupCard, PendingQueueCard } from './HistoryRequestCards.jsx';

export { FifoTracker };

/**
 * Renders completed buyer purchases list with verification summaries.
 * @param {object} props - Completed purchase list, reported Set, and report handler.
 * @returns {JSX.Element | null} Completed handover cards section.
 */
function CompletedPurchasesSection(props) {
  const { purchases, reportedKeys, onReport } = props;
  if (purchases.length === 0) {
    return null;
  }
  return (
    <section className="space-y-3">
      <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-emerald">
        Completed Handover Summary Cards ({purchases.length})
      </h2>
      {purchases.map(({ request, listing, sellerReportInfo }) => {
        const reported = reportedKeys.has(`${listing.id}:${sellerReportInfo.id}`);
        const priceLabel =
          listing.mode === 'Donate' ? '₹0 DONATION' : formatCurrency(listing.price);
        return (
          <div
            key={request.id}
            className="card-surface space-y-3 border-l-[3px] border-l-emerald p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 text-emerald"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <Link
                    to={`/item/${listing.id}`}
                    className="font-serif text-lg font-semibold text-ink hover:text-teal hover:underline"
                  >
                    {listing.itemName}
                  </Link>
                </div>
                <div className="font-mono text-xs tabular-nums text-slate">
                  FROM {listing.sellerName} · {priceLabel} · VERIFIED{' '}
                  {formatDateTime(listing.completedAt)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge status={listing.status} />
                {!reported && (
                  <Button
                    variant="danger-plain"
                    size="sm"
                    onClick={() => onReport({ user: sellerReportInfo, listing })}
                  >
                    Report Issue
                  </Button>
                )}
              </div>
            </div>
            <InspectionChecklistBox inspection={listing.inspection} mode="summary" />
          </div>
        );
      })}
    </section>
  );
}

/**
 * Renders buyer requests tab combining locked meetups, pending FIFO positions, and verified completions.
 * @param {object} props - History object, reported keys Set, busy id, handlers, and browse callback.
 * @returns {JSX.Element} Requests tab panel.
 */
function renderQueueBuckets(props) {
  const { history, reportedKeys, busyListingId, onInspect, onCancel, onNeedHelp, onReport } = props;
  return (
    <div className="space-y-6">
      {history.lockedMeetups.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-amber">
            Seller Lock Active · Ready for 4-Digit OTP Handover ({history.lockedMeetups.length})
          </h2>
          {history.lockedMeetups.map((item) => (
            <LockedMeetupCard
              key={item.request.id}
              item={item}
              reported={reportedKeys.has(`${item.listing.id}:${item.sellerReportInfo.id}`)}
              busyListingId={busyListingId}
              onInspect={onInspect}
              onCancel={onCancel}
              onNeedHelp={onNeedHelp}
              onReport={onReport}
            />
          ))}
        </section>
      )}
      {history.activeQueues.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
            Active FIFO Queue Positions ({history.activeQueues.length})
          </h2>
          {history.activeQueues.map((row) => (
            <PendingQueueCard
              key={row.request.id}
              request={row.request}
              listing={row.listing}
              sellerReportInfo={row.sellerReportInfo}
              reported={reportedKeys.has(`${row.listing.id}:${row.sellerReportInfo.id}`)}
              onCancel={onCancel}
              onReport={onReport}
            />
          ))}
        </section>
      )}
      <CompletedPurchasesSection
        purchases={history.completedPurchases}
        reportedKeys={reportedKeys}
        onReport={onReport}
      />
    </div>
  );
}

/**
 * Renders buyer requests tab combining locked meetups, pending FIFO positions, and verified completions.
 * @param {object} props - History object, reported keys Set, busy id, handlers, and browse callback.
 * @returns {JSX.Element} Requests tab panel.
 */
export function HistoryRequestsTab(props) {
  if (props.requestsCount === 0) {
    return (
      <EmptyState
        icon={HistoryIcon}
        title="No requests or completed purchases yet"
        description="Browse the marketplace to join a FIFO request queue or explore ₹0 Donation Box gear."
        actionLabel="Browse Campus Gear"
        onAction={props.onBrowse}
      />
    );
  }
  return renderQueueBuckets(props);
}
