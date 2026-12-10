/**
 * @file Seller listings history tab and portal notifications tab components.
 * @description Renders senior listings with OTP lock timers, completed footers, and alert read actions.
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
import {
  formatCountdown,
  formatCurrency,
  formatDateTime,
  formatPersonName,
} from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';
import { FifoTracker } from './HistoryRequestsTab.jsx';

function SellerListingCardHeader(props) {
  const { listing } = props;
  const priceText =
    listing.mode === 'Donate' ? '₹0 Free (Donation)' : formatCurrency(listing.price);
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <Link
          to={`/item/${listing.id}`}
          className="font-display text-lg font-semibold text-ink hover:text-accent-text hover:underline"
        >
          {listing.itemName}
        </Link>
        <div className="text-xs tabular-nums text-ink-soft">
          {priceText} · Spot: {listing.meetUpSpot || 'Campus'} ({listing.meetUpTime || 'TBD'})
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge status={listing.mode} />
        <Badge status={listing.status} />
      </div>
    </div>
  );
}

function SellerLockedNoticeBox(props) {
  const { listing } = props;
  const otpInfo = listing.otpPending
    ? `4-digit OTP active · ${formatCountdown(listing.otpExpiresAt)} left · Attempts ${listing.otpAttempts || 0}/${MAX_OTP_ATTEMPTS}`
    : 'Open listing to send 4-digit handover OTP (10m timer)';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber bg-amber-tint p-3.5 text-sm">
      <div className="space-y-0.5">
        <div className="font-semibold text-amber">
          Seller Lock on #1: {formatPersonName(listing.lockedBuyer.name)} (
          {listing.lockedBuyer.year} Yr {listing.lockedBuyer.branch})
        </div>
        <div className="text-xs tabular-nums text-amber">{otpInfo}</div>
      </div>
      <span className="inline-flex items-center gap-1 rounded border border-amber bg-card px-2 py-1 text-xs font-semibold text-amber">
        <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        {MAX_OTP_ATTEMPTS} wrong OTPs = 7d block
      </span>
    </div>
  );
}

function SellerListingFooterRow(props) {
  const { listing, isLocked, targetBuyer, reported, busyListingId, onNeedHelp, onReport } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
      <Link
        to={`/item/${listing.id}`}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-accent-text hover:underline"
      >
        <span>{isLocked ? 'Manage Inspection & Verify OTP' : 'Manage Queue & Details'}</span>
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

function SellerCompletedBox(props) {
  const { listing } = props;
  const footerText =
    listing.status === 'Donated' ? 'Donated · Handover Complete' : 'Sold · Handover Complete';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald bg-emerald-tint p-3 text-xs">
        <span className="flex items-center gap-2 font-semibold text-accent-text">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{footerText}</span>
        </span>
        <span className="text-xs tabular-nums text-ink-soft">
          {formatDateTime(listing.completedAt)}
        </span>
      </div>
      <InspectionChecklistBox inspection={listing.inspection} mode="summary" />
    </div>
  );
}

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
    topBorder: isCompleted ? 'border-t-accent-text' : 'border-t-ink',
  };
}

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
 *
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
 *
 * @param {object} props - Notifications array and mark-read callback.
 * @returns {JSX.Element} Alerts tab section.
 */
export function AlertsHistoryTab(props) {
  const { notifications, onMarkRead } = props;
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-ink" strokeWidth={1.75} aria-hidden="true" />
        <h2 className="font-display text-base font-semibold text-ink">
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
                !note.read ? 'border-l-[3px] border-l-accent-text bg-canvas' : ''
              }`}
            >
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-ink">{note.title}</div>
                <p className="text-sm text-ink-soft">{note.message}</p>
                <div className="text-xs tabular-nums text-muted">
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
