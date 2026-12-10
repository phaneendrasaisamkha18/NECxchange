/**
 * @file Accessible campus gear listing card with category tag, price, and request queue summary.
 * @description Renders lazy-loaded 320x200 imagery with explicit dimensions and tabular numerals.
 * @module @necxchange/frontend/ui/components/ListingCard
 */

import { Link } from 'react-router-dom';
import { ArrowUpRight, Users } from 'lucide-react';
import { CARD_IMG_HEIGHT, CARD_IMG_WIDTH } from '../../lib/constants.js';
import { formatCurrency, getCategoryLabel } from '../../lib/format.js';
import { AuthenticatedImage } from './AuthenticatedImage.jsx';
import { Badge } from './Badge.jsx';

function formatQueueText(count) {
  if (!count) {
    return 'Queue open (#1 available)';
  }
  const noun = count === 1 ? 'student' : 'students';
  return `${count} ${noun} waiting`;
}

function buildCardMeta(listing, fallbackQueueCount) {
  const count = Number.isFinite(listing.queueCount) ? listing.queueCount : fallbackQueueCount;
  const isDonation = listing.mode === 'Donate' || Number(listing.price) === 0;
  return {
    priceLabel: isDonation ? '₹0 FREE' : formatCurrency(listing.price),
    priceTone: isDonation ? 'text-accent-text' : 'text-ink',
    showOriginalPrice: !isDonation && listing.originalPrice > 0,
    queueText: formatQueueText(count),
    showStatusBadge: listing.status !== 'Available',
  };
}

function ListingCardMedia(props) {
  const { listing, showStatusBadge } = props;
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-canvas">
      <AuthenticatedImage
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

function ListingCardFooter(props) {
  const { meta } = props;
  return (
    <div className="space-y-2 border-t border-border pt-2.5">
      <div className="flex items-baseline justify-between gap-2 tabular-nums">
        <span className={`text-lg font-bold ${meta.priceTone}`}>{meta.priceLabel}</span>
        {meta.showOriginalPrice && (
          <span className="text-xs text-muted line-through">
            {formatCurrency(props.listing.originalPrice)}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Users className="h-3.5 w-3.5 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <span>{meta.queueText}</span>
        </span>
        <span className="inline-flex items-center gap-0.5 font-semibold text-accent-text">
          View
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

/**
 * Renders an interactive campus marketplace listing card linking to item details.
 *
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
      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-card transition-colors hover:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-text"
    >
      <ListingCardMedia listing={listing} showStatusBadge={meta.showStatusBadge} />
      <div className="flex flex-1 flex-col justify-between gap-3.5 p-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-accent-text">
              {getCategoryLabel(listing.category)}
            </span>
            <span className="tabular-nums text-ink-soft">
              {listing.sellerBranch} · {listing.sellerYear} Yr
            </span>
          </div>
          <h3 className="line-clamp-2 font-sans text-lg font-semibold leading-snug text-ink group-hover:text-accent-text">
            {listing.itemName}
          </h3>
          {listing.advisorReason && (
            <p className="line-clamp-1 text-sm font-medium text-ink-soft">
              {listing.advisorReason}
            </p>
          )}
        </div>
        <ListingCardFooter listing={listing} meta={meta} />
      </div>
    </Link>
  );
}
