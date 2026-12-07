/**
 * @file Seller listings history tab and portal notifications tab components.
 * @description Renders senior listings with OTP lock timers, completed summaries, and alert read actions.
 * @module @necxchange/frontend/ui/screens/history/HistoryListingsAndAlerts
 */

import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  LifeBuoy,
  Package,
  ShieldAlert,
} from 'lucide-react';
import { MAX_OTP_ATTEMPTS } from '../../../lib/constants.js';
import { formatCountdown, formatCurrency, formatDateTime } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';
import { FifoTracker } from './HistoryRequestsTab.jsx';

/**
 * Renders Seller listing card header + status pills.
 * @param {object} props - Seller listing row.
 * @returns {JSX.Element} Card header block.
 */
function SellerListingCardHeader(props) {
  const { listing } = props;
  const priceText =
    listing.mode === 'Donate' ? '₹0 FREE (DONATION)' : formatCurrency(listing.price);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <Link
          to={`/item/${listing.id}`}
          className="font-serif text-lg font-semibold text-navy hover:text-teal hover:underline"
        >
          {listing.itemName}
        </Link>
        <div className="font-mono text-xs tabular-nums text-slate">
          {priceText} · SPOT: {listing.meetUpSpot || 'Campus'} ({listing.meetUpTime || 'TBD'})
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge status={listing.mode} />
        <Badge status={listing.status} />
      </div>
    </div>
  );
}

/**
 * Renders locked-buyer OTP timer alert box for a senior seller's active locked item.
 * @param {object} props - Seller listing record with lockedBuyer snapshot.
 * @returns {JSX.Element} Amber lock notice box.
 */
function SellerLockedNoticeBox(props) {
  const { listing } = props;
  const otpInfo = listing.otpPending
    ? `4-DIGIT OTP ACTIVE · ${formatCountdown(listing.otpExpiresAt)} LEFT · ATTEMPTS ${listing.otpAttempts || 0}/${MAX_OTP_ATTEMPTS}`
    : 'Open listing to send 4-digit handover OTP (10m timer)';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber bg-amber-tint p-3.5 text-sm">
      <div className="space-y-0.5">
        <div className="font-bold text-amber">
          Seller Lock on #1: {listing.lockedBuyer.name} ({listing.lockedBuyer.year} Yr{' '}
          {listing.lockedBuyer.branch})
        </div>
        <div className="font-mono text-xs tabular-nums text-amber">{otpInfo}</div>
      </div>
      <span className="inline-flex items-center gap-1 rounded border border-amber bg-white px-2 py-1 font-mono text-xs font-medium text-amber">
        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        {MAX_OTP_ATTEMPTS} wrong OTPs = 7d block
      </span>
    </div>
  );
}

/**
 * Renders footer action row on a senior listing card (link, Need help, and Report Issue).
 * @param {object} props - Listing record, locked flag, target buyer, reported boolean, busy id, handlers.
 * @returns {JSX.Element} Card footer action bar.
 */
function SellerListingFooterRow(props) {
  const { listing, isLocked, targetBuyer, reported, busyListingId, onNeedHelp, onReport } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2">
      <Link
        to={`/item/${listing.id}`}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-teal hover:underline"
      >
        <span>{isLocked ? 'Complete Inspection & Verify OTP' : 'Manage Queue & Details'}</span>
        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
      </Link>
      <div className="flex items-center gap-2">
        {isLocked && (
          <Button
            variant="danger"
            size="sm"
            loading={busyListingId === listing.id}
            onClick={() => onNeedHelp(listing.id)}
          >
            <LifeBuoy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Need help
          </Button>
        )}
        {targetBuyer && !reported && (
          <Button
            variant="danger-plain"
            size="sm"
            onClick={() => onReport({ user: targetBuyer, listing })}
          >
            <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Report Issue
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Renders completed seller handover summary box cleanly outside main card component.
 * @param {object} props - Completed listing record.
 * @returns {JSX.Element} Verified handover summary card.
 */
function SellerCompletedBox(props) {
  const { listing } = props;
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald bg-emerald-tint p-3 text-xs">
        <span className="flex items-center gap-2 font-mono font-medium text-emerald">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          HANDOVER SUMMARY ({listing.status.toUpperCase()})
        </span>
        <span className="font-mono text-xs tabular-nums text-slate">
          {formatDateTime(listing.completedAt)}
        </span>
      </div>
      <InspectionChecklistBox inspection={listing.inspection} mode="summary" />
    </div>
  );
}

/**
 * Precomputes seller listing flags outside JSX render to keep complexity minimal.
 * @param {object} listing - Listing record.
 * @param {Set<string>} reportedKeys - Set of already-reported listing+target pairs.
 * @returns {object} Derived status flags and target buyer reference.
 */
function buildSellerCardState(listing, reportedKeys) {
  const targetBuyer = listing.lockedBuyer || listing.completedBuyer;
  const reported = Boolean(targetBuyer) && reportedKeys.has(`${listing.id}:${targetBuyer.id}`);
  const isCompleted = listing.status === 'Sold' || listing.status === 'Donated';
  const isLocked = listing.status === 'Fixed/Locked';
  return {
    targetBuyer,
    reported,
    isCompleted,
    isLocked,
    showLockedNotice: Boolean(isLocked && listing.lockedBuyer),
    topBorder: isCompleted ? 'border-t-emerald' : 'border-t-navy',
  };
}

/**
 * Renders one senior listing history card with tracker, lock info, completion record, and Need help button.
 * @param {object} props - Listing record, reported Set, busy listing id, Need help & report callbacks.
 * @returns {JSX.Element} Seller listing card.
 */
function SellerListingHistoryCard(props) {
  const { listing, reportedKeys, busyListingId, onNeedHelp, onReport } = props;
  const meta = buildSellerCardState(listing, reportedKeys);

  return (
    <div className={`card-surface border-t-[3px] ${meta.topBorder} space-y-3 p-4 sm:p-5`}>
      <SellerListingCardHeader listing={listing} />
      {!meta.isCompleted && (
        <FifoTracker currentRank={1} totalInQueue={listing.queueCount} isLocked={meta.isLocked} />
      )}
      {meta.showLockedNotice && <SellerLockedNoticeBox listing={listing} />}
      {meta.isCompleted && <SellerCompletedBox listing={listing} />}
      <SellerListingFooterRow
        listing={listing}
        isLocked={meta.isLocked}
        targetBuyer={meta.targetBuyer}
        reported={meta.reported}
        busyListingId={busyListingId}
        onNeedHelp={onNeedHelp}
        onReport={onReport}
      />
    </div>
  );
}

/**
 * Renders My Listings tab showing senior's posted items and active locks.
 * @param {object} props - User profile, myListings array, reported Set, busy id, handlers.
 * @returns {JSX.Element} My Listings tab body.
 */
export function ListingsHistoryTab(props) {
  const { userYear, myListings, reportedKeys, busyListingId, onNeedHelp, onReport } = props;
  if (myListings.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No listings posted yet"
        description={
          userYear === '1st'
            ? '2nd–4th year seniors can post academic gear to sell or donate.'
            : 'Post used academic gear to sell or donate free to juniors.'
        }
      />
    );
  }
  return (
    <div className="space-y-3">
      {myListings.map((listing) => (
        <SellerListingHistoryCard
          key={listing.id}
          listing={listing}
          reportedKeys={reportedKeys}
          busyListingId={busyListingId}
          onNeedHelp={onNeedHelp}
          onReport={onReport}
        />
      ))}
    </div>
  );
}

/**
 * Renders portal notifications list with unread highlight and mark-read actions.
 * @param {object} props - Notifications array and mark-read callback.
 * @returns {JSX.Element} Alerts tab section.
 */
export function AlertsHistoryTab(props) {
  const { notifications, onMarkRead } = props;
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
          Portal Notifications ({notifications.length})
        </h2>
      </div>
      {notifications.length === 0 ? (
        <EmptyState title="No notifications yet" />
      ) : (
        <div className="space-y-2">
          {notifications.map((note) => (
            <div
              key={note.id}
              className={`card-surface flex items-start justify-between gap-3 p-3.5 ${
                !note.read ? 'border-l-[3px] border-l-teal bg-paper' : ''
              }`}
            >
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-ink">{note.title}</div>
                <p className="text-sm text-slate">{note.message}</p>
                <div className="font-mono text-xs tabular-nums text-slate-muted">
                  {formatDateTime(note.createdAt)}
                </div>
              </div>
              {!note.read && (
                <Button variant="ghost" size="sm" onClick={() => onMarkRead(note.id)}>
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
