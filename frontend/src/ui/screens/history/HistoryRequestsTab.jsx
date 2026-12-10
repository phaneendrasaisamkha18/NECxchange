/**
 * @file Modular buyer requests tab combining locked meetups, active queues, and verified handovers.
 * @description Delegates individual card layout cleanly to HistoryRequestCards.
 * @module @necxchange/frontend/ui/screens/history/HistoryRequestsTab
 */

import { Link } from 'react-router-dom';
import { CheckCircle2, History as HistoryIcon } from 'lucide-react';
import { formatCurrency, formatDateTime, formatPersonName } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';
import { FifoTracker, LockedMeetupCard, PendingQueueCard } from './HistoryRequestCards.jsx';

export { FifoTracker };

function formatCompletionLabel(status) {
  return status === 'Donated' ? 'Donated · Handover Complete' : 'Sold · Handover Complete';
}

function CompletedPurchaseRow({ listing, sellerReportInfo, reported, onReport }) {
  const priceLabel = listing.mode === 'Donate' ? '₹0 Donation' : formatCurrency(listing.price);
  return (
    <div className="card-surface space-y-3 border-l-[3px] border-l-accent-text p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 text-accent-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Link
              to={`/item/${listing.id}`}
              className="font-display text-lg font-semibold text-ink hover:text-accent-text hover:underline"
            >
              {listing.itemName}
            </Link>
          </div>
          <div className="text-xs tabular-nums text-ink-soft">
            From {formatPersonName(listing.sellerName)} · {priceLabel} · Verified{' '}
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
      <div className="border-t border-border pt-2 text-xs font-semibold text-accent-text">
        {formatCompletionLabel(listing.status)}
      </div>
    </div>
  );
}

function CompletedPurchasesSection(props) {
  const { purchases, reportedKeys, onReport } = props;
  if (purchases.length === 0) {
    return null;
  }
  return (
    <section className="space-y-3">
      <h2 className="font-display text-base font-semibold text-ink">
        Completed Handovers ({purchases.length})
      </h2>
      {purchases.map(({ request, listing, sellerReportInfo }) => (
        <CompletedPurchaseRow
          key={request.id}
          request={request}
          listing={listing}
          sellerReportInfo={sellerReportInfo}
          reported={reportedKeys.has(`${listing.id}:${sellerReportInfo.id}`)}
          onReport={onReport}
        />
      ))}
    </section>
  );
}

function renderQueueBuckets(props) {
  const { history, reportedKeys, busyListingId, onInspect, onCancel, onNeedHelp, onReport } = props;
  return (
    <div className="space-y-6">
      {history.lockedMeetups.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-amber">
            Seller Lock Active · Ready for Inspection &amp; OTP ({history.lockedMeetups.length})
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
          <h2 className="font-display text-base font-semibold text-ink">
            Active Request Queue Positions ({history.activeQueues.length})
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
 * Renders buyer requests tab combining locked meetups, pending queue positions, and verified completions.
 *
 * @param {object} props - History object, reported keys Set, busy id, handlers, and browse callback.
 * @returns {JSX.Element} Requests tab panel.
 */
export function HistoryRequestsTab(props) {
  if (props.requestsCount === 0) {
    return (
      <EmptyState
        icon={HistoryIcon}
        title="No requests or completed purchases yet"
        description="Browse the marketplace to request an item or explore ₹0 Donation Box gear."
        actionLabel="Browse Campus Gear"
        onAction={props.onBrowse}
      />
    );
  }
  return renderQueueBuckets(props);
}

/**
 * Renders top History tab selector bar cleanly.
 *
 * @param {object} props - Tab metadata, active tab id, and selection handler.
 * @returns {JSX.Element} Tab bar button group.
 */
export function HistoryTabStrip(props) {
  const { tabs, activeTab, onSelect } = props;
  return (
    <div className="card-surface inline-flex flex-wrap items-center gap-1.5 p-2">
      {tabs.map((tab) => {
        const TabIcon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text sm:min-h-[38px] ${
              activeTab === tab.id
                ? 'bg-ink text-card'
                : 'text-ink-soft hover:bg-canvas hover:text-ink'
            }`}
          >
            <TabIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
