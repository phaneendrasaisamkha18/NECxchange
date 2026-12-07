/**
 * @file Accessible campus gear listing card with category tag, price, and FIFO queue summary.
 * @description Renders lazy-loaded 320x200 imagery with explicit dimensions to prevent layout shift.
 * @module @necxchange/frontend/ui/components/ListingCard
 */

import { Link } from 'react-router-dom';
import { ArrowUpRight, Users } from 'lucide-react';
import { CARD_IMG_HEIGHT, CARD_IMG_WIDTH } from '../../lib/constants.js';
import { formatCurrency, getCategoryLabel } from '../../lib/format.js';
import { Badge } from './Badge.jsx';

/**
 * Formats active FIFO queue text cleanly.
 * @param {number} count - Queue count value.
 * @returns {string} Queue copy string.
 */
function formatQueueText(count) {
  if (!count) {
    return 'Queue open (#1 available)';
  }
  const noun = count === 1 ? 'student' : 'students';
  return `${count} ${noun} waiting`;
}

/**
 * Computes listing card price copy and queue summary cleanly.
 * @param {object} listing - Listing data object.
 * @param {number} fallbackQueueCount - Explicit fallback queue count prop.
 * @returns {object} Pre-resolved display attributes for the listing card.
 */
function buildCardMeta(listing, fallbackQueueCount) {
  const count = Number.isFinite(listing.queueCount) ? listing.queueCount : fallbackQueueCount;
  const isDonation = listing.mode === 'Donate' || Number(listing.price) === 0;
  return {
    priceLabel: isDonation ? '₹0 FREE' : formatCurrency(listing.price),
    priceTone: isDonation ? 'text-emerald' : 'text-ink',
    showOriginalPrice: !isDonation && listing.originalPrice > 0,
    queueText: formatQueueText(count),
    showStatusBadge: listing.status !== 'Available',
  };
}

/**
 * Renders the top media box with overlaid mode/status badges.
 * @param {object} props - Listing record and badge visibility flag.
 * @returns {JSX.Element} Media header element.
 */
function ListingCardMedia(props) {
  const { listing, showStatusBadge } = props;
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-hairline bg-paper">
      <img
        src={listing.photoDataUrl}
        alt={listing.itemName}
        width={CARD_IMG_WIDTH}
        height={CARD_IMG_HEIGHT}
        loading="lazy"
        className="h-full w-full object-cover"
      />
      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        <Badge status={listing.mode} />
        {showStatusBadge && <Badge status={listing.status} />}
      </div>
    </div>
  );
}

/**
 * Renders the card price, queue counter, and view call-to-action footer.
 * @param {object} props - Listing record and resolved card metadata.
 * @returns {JSX.Element} Card footer element.
 */
function ListingCardFooter(props) {
  const { listing, meta } = props;
  return (
    <div className="space-y-2 border-t border-hairline pt-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className={`font-mono text-lg font-bold tabular-nums ${meta.priceTone}`}>
          {meta.priceLabel}
        </span>
        {meta.showOriginalPrice && (
          <span className="font-mono text-xs tabular-nums text-slate-muted line-through">
            {formatCurrency(listing.originalPrice)}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-slate">
        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
          <Users className="h-3.5 w-3.5 text-navy" strokeWidth={1.75} aria-hidden="true" />
          <span>{meta.queueText}</span>
        </span>
        <span className="inline-flex items-center gap-0.5 font-semibold text-navy group-hover:text-teal">
          View
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

/**
 * Renders an interactive campus marketplace listing card linking to item details.
 * @param {object} props - Listing record and optional active queue count.
 * @returns {JSX.Element} Clickable listing card element.
 */
export function ListingCard(props) {
  const { listing, queueCount = 0 } = props;
  const meta = buildCardMeta(listing, queueCount);

  return (
    <Link
      to={`/item/${listing.id}`}
      data-testid={`listing-card-${listing.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-hairline bg-white shadow-sm transition-colors hover:border-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-teal"
    >
      <ListingCardMedia listing={listing} showStatusBadge={meta.showStatusBadge} />
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-medium uppercase tracking-wider text-teal">
              {getCategoryLabel(listing.category)}
            </span>
            <span className="font-mono text-xs text-slate">
              {listing.sellerBranch} · {listing.sellerYear} Yr
            </span>
          </div>
          <h3 className="line-clamp-2 font-serif text-lg font-semibold leading-snug text-ink group-hover:text-teal">
            {listing.itemName}
          </h3>
          {listing.advisorReason && (
            <p className="line-clamp-1 text-xs font-medium text-navy">{listing.advisorReason}</p>
          )}
        </div>
        <ListingCardFooter listing={listing} meta={meta} />
      </div>
    </Link>
  );
}
