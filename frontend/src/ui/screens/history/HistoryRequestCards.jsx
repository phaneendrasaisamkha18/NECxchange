/**
 * @file Subcomponents for buyer locked meetup, pending queue, and completed purchase cards.
 * @description Separated cleanly from HistoryRequestsTab to keep every file well under 250 lines.
 * @module @necxchange/frontend/ui/screens/history/HistoryRequestCards
 */

import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, LifeBuoy, MapPin, ShieldAlert } from 'lucide-react';
import { QUEUE_SLOTS } from '../../../lib/constants.js';
import { formatCurrency, getCategoryLabel } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';
import { Button } from '../../components/Button.jsx';
import { InspectionChecklistBox } from '../../components/InspectionChecklistBox.jsx';
import { OtpBanner } from '../../components/OtpBanner.jsx';

/**
 * Computes CSS border/background tone for a single FIFO slot badge without nested ternaries.
 * @param {boolean} isCurrent - True if slot matches student's current rank.
 * @param {boolean} isLocked - True if buyer currently holds the seller lock.
 * @returns {string} Tailwind badge styling class string.
 */
function resolveSlotClass(isCurrent, isLocked) {
  if (isCurrent && isLocked) {
    return 'border-amber bg-amber-tint text-amber font-bold';
  }
  if (isCurrent) {
    return 'border-navy bg-navy text-white font-bold';
  }
  return 'border-hairline bg-white text-slate';
}

/**
 * Renders visual FIFO queue rank indicator steps (#1, #2, #3) with active lock state.
 * @param {object} props - Current user queue rank, total queue depth, and lock status.
 * @returns {JSX.Element} FIFO slot indicator strip.
 */
export function FifoTracker(props) {
  const { currentRank, totalInQueue, isLocked = false } = props;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-hairline bg-paper px-3 py-2 font-mono text-xs">
      <span className="font-semibold uppercase text-slate">FIFO Track:</span>
      {QUEUE_SLOTS.map((slot) => (
        <span
          key={slot}
          className={`rounded border px-2 py-0.5 tabular-nums ${resolveSlotClass(slot === currentRank, isLocked)}`}
        >
          #{slot}
        </span>
      ))}
      <span className="ml-auto tabular-nums text-slate">
        {isLocked ? 'Locked #1' : `${totalInQueue} active`}
      </span>
    </div>
  );
}

/**
 * Renders footer action links on locked meetup buyer card.
 * @param {object} props - Request, listing, sellerReportInfo, reported boolean, busy id, handlers.
 * @returns {JSX.Element} Action bar with Open Listing, Cancel, Need help, and Report Issue buttons.
 */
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
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2">
      <div className="flex items-center gap-3">
        <Link
          to={`/item/${listing.id}`}
          className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-teal hover:underline"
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

/**
 * Renders locked meetup metadata header (Seller rank badge, title, phone, meet-up spot).
 * @param {object} props - Request and listing objects.
 * @returns {JSX.Element} Top summary header for LockedMeetupCard.
 */
function LockedCardHeader(props) {
  const { request, listing } = props;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-amber bg-amber-tint px-2 py-0.5 font-mono text-xs font-medium uppercase text-amber">
            RANK #{request.position} · SELLER LOCK
          </span>
          <span className="font-mono text-xs text-slate">{getCategoryLabel(listing.category)}</span>
        </div>
        <Link
          to={`/item/${listing.id}`}
          className="block font-serif text-lg font-semibold text-navy hover:text-teal hover:underline"
        >
          {listing.itemName}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums text-slate">
          <span>
            Seller: <strong className="text-ink">{listing.sellerName}</strong>{' '}
            <span className="font-mono text-xs">({listing.sellerPhone})</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} aria-hidden="true" />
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
 * Renders one locked meetup buyer card with inspection checklist, OTP code, Need Help, and Report actions.
 * @param {object} props - Joined request+listing item, reported boolean, busy listing id, and handlers.
 * @returns {JSX.Element} Locked meetup history card.
 */
export function LockedMeetupCard(props) {
  const { item, reported, busyListingId, onInspect, onCancel, onNeedHelp, onReport } = props;
  const { request, listing, sellerReportInfo } = item;

  return (
    <div className="card-surface space-y-4 border-t-[3px] border-t-navy p-5">
      <LockedCardHeader request={request} listing={listing} />
      <FifoTracker currentRank={request.position} totalInQueue={request.position} isLocked />
      <InspectionChecklistBox
        inspection={listing.inspection}
        partyRole="buyer"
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
            Waiting for senior to initiate 4-digit OTP handover (10-minute timer, 3-attempt limit).
          </span>
          <Link
            to={`/item/${listing.id}`}
            className="shrink-0 font-semibold text-teal hover:underline"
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
 * Renders an active waiting FIFO queue position card cleanly.
 * @param {object} props - Request entry, reported flag, cancel and report handlers.
 * @returns {JSX.Element} Queue row card.
 */
export function PendingQueueCard(props) {
  const { request, listing, sellerReportInfo, reported, onCancel, onReport } = props;
  const priceCopy = listing.mode === 'Donate' ? '₹0 FREE' : formatCurrency(listing.price);
  return (
    <div className="card-surface space-y-3 border-l-[3px] border-l-navy p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to={`/item/${listing.id}`}
            className="font-serif text-lg font-semibold text-navy hover:text-teal hover:underline"
          >
            {listing.itemName}
          </Link>
          <div className="mt-0.5 font-mono text-xs tabular-nums text-slate">
            RANK <strong>#{request.position}</strong> · {priceCopy} · {listing.sellerName} (
            {listing.sellerYear} Yr {listing.sellerBranch})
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
