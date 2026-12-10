/**
 * @file Subcomponents for buyer locked meetup, pending queue, and completed purchase cards.
 * @description Uses clean Plus Jakarta Sans/Inter typography and formatPersonName without forbidden style tokens.
 * @module @necxchange/frontend/ui/screens/history/HistoryRequestCards
 */

import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, LifeBuoy, MapPin, ShieldAlert } from 'lucide-react';
import { QUEUE_SLOTS } from '../../../lib/constants.js';
import { formatCurrency, formatPersonName, getCategoryLabel } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';
import { OtpBanner } from '../../components/OtpBanner.jsx';

function resolveSlotClass(isCurrent, isLocked) {
  if (isCurrent && isLocked) {
    return 'border-amber bg-amber-tint text-amber font-bold';
  }
  if (isCurrent) {
    return 'border-ink bg-ink text-card font-bold';
  }
  return 'border-border bg-card text-ink-soft';
}

/**
 * Renders visual queue rank indicator steps (#1, #2, #3) with active lock state.
 *
 * @param {object} props - Current user queue rank, total queue depth, and lock status.
 * @returns {JSX.Element} Queue slot indicator strip.
 */
export function FifoTracker(props) {
  const { currentRank, totalInQueue, isLocked = false } = props;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 text-xs">
      <span className="font-semibold text-ink-soft">Queue Order:</span>
      {QUEUE_SLOTS.map((slot) => (
        <span
          key={slot}
          className={`rounded border px-2 py-0.5 tabular-nums ${resolveSlotClass(slot === currentRank, isLocked)}`}
        >
          #{slot}
        </span>
      ))}
      <span className="ml-auto tabular-nums text-ink-soft">
        {isLocked ? 'Locked #1' : `${totalInQueue} active`}
      </span>
    </div>
  );
}

function LockedCardActions(props) {
  const {
    request,
    listing,
    sellerReportInfo,
    reported,
    busyListingId,
    onCancel,
    onNeedHelp,
    onReport,
  } = props;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
      <div className="flex items-center gap-3">
        <Link
          to={`/item/${listing.id}`}
          className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-accent-text hover:underline"
        >
          <span>Open Listing &amp; Queue</span>
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </Link>
        <Button variant="secondary" size="sm" onClick={() => onCancel(request.id, listing.id)}>
          Cancel Request
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="danger"
          size="sm"
          loading={busyListingId === listing.id}
          onClick={() => onNeedHelp(listing.id)}
        >
          <LifeBuoy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Need help
        </Button>
        {!reported && (
          <Button
            variant="danger-plain"
            size="sm"
            onClick={() => onReport({ user: sellerReportInfo, listing })}
          >
            <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Report Issue
          </Button>
        )}
      </div>
    </div>
  );
}

function LockedCardHeader(props) {
  const { request, listing } = props;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="amber">Rank #{request.position} · Seller Lock</Badge>
          <span className="text-xs font-medium text-ink-soft">
            {getCategoryLabel(listing.category)}
          </span>
        </div>
        <Link
          to={`/item/${listing.id}`}
          className="block font-display text-lg font-semibold text-ink hover:text-accent-text hover:underline"
        >
          {listing.itemName}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums text-ink-soft">
          <span>
            Seller: <strong className="text-ink">{formatPersonName(listing.sellerName)}</strong> (
            {listing.sellerPhone})
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin
              className="h-3.5 w-3.5 text-accent-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <strong className="text-ink">{listing.meetUpSpot}</strong> ({listing.meetUpTime})
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge status={listing.mode} />
        <Badge status="Fixed/Locked" />
      </div>
    </div>
  );
}

/**
 * Renders one locked meetup buyer card with buyer inspection checklist, OTP code, Need Help, and Report actions.
 *
 * @param {object} props - Joined request+listing item, reported boolean, busy listing id, and handlers.
 * @returns {JSX.Element} Locked meetup history card.
 */
export function LockedMeetupCard(props) {
  const { item, reported, busyListingId, onInspect, onCancel, onNeedHelp, onReport } = props;
  const { request, listing, sellerReportInfo } = item;

  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-ink p-5">
      <LockedCardHeader request={request} listing={listing} />
      <FifoTracker currentRank={request.position} totalInQueue={request.position} isLocked />
      <InspectionChecklistBox
        inspection={listing.inspection}
        mode="interactive"
        busy={busyListingId === listing.id}
        onSubmit={(checks) => onInspect(listing.id, checks)}
      />
      {listing.otpCode ? (
        <OtpBanner listing={listing} />
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber bg-amber-tint p-3.5 text-sm text-amber">
          <span className="inline-flex items-center gap-2">
            <KeyRound className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Complete inspection above, then ask the senior to initiate the 4-digit handover OTP.
          </span>
          <Link
            to={`/item/${listing.id}`}
            className="shrink-0 font-semibold text-accent-text hover:underline"
          >
            View Item
          </Link>
        </div>
      )}
      <LockedCardActions
        request={request}
        listing={listing}
        sellerReportInfo={sellerReportInfo}
        reported={reported}
        busyListingId={busyListingId}
        onCancel={onCancel}
        onNeedHelp={onNeedHelp}
        onReport={onReport}
      />
    </div>
  );
}

/**
 * Renders an active waiting queue position card cleanly.
 *
 * @param {object} props - Request entry, reported flag, cancel and report handlers.
 * @returns {JSX.Element} Queue row card.
 */
export function PendingQueueCard(props) {
  const { request, listing, sellerReportInfo, reported, onCancel, onReport } = props;
  const priceCopy = listing.mode === 'Donate' ? '₹0 Free' : formatCurrency(listing.price);
  return (
    <div className="card-surface space-y-3 border-l-[3px] border-l-ink p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to={`/item/${listing.id}`}
            className="font-display text-lg font-semibold text-ink hover:text-accent-text hover:underline"
          >
            {listing.itemName}
          </Link>
          <div className="mt-0.5 text-xs tabular-nums text-ink-soft">
            Rank <strong>#{request.position}</strong> · {priceCopy} ·{' '}
            {formatPersonName(listing.sellerName)} ({listing.sellerYear} Yr {listing.sellerBranch})
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge status={request.status} />
          <Button variant="secondary" size="sm" onClick={() => onCancel(request.id, listing.id)}>
            Cancel
          </Button>
          {!reported && (
            <Button
              variant="danger-plain"
              size="sm"
              onClick={() => onReport({ user: sellerReportInfo, listing })}
            >
              <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Report Issue
            </Button>
          )}
        </div>
      </div>
      <FifoTracker currentRank={request.position} totalInQueue={request.position} />
    </div>
  );
}
