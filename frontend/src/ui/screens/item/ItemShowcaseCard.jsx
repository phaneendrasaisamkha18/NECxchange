/**
 * @file Left-column primary gear showcase card with price, condition, and locked-buyer privacy box.
 * @description Ensures phone/classroom details stay redacted unless the viewer is the seller or locked buyer #1.
 * @module @necxchange/frontend/ui/screens/item/ItemShowcaseCard
 */

import { Lock, MapPin, Phone } from 'lucide-react';
import {
  formatCurrency,
  formatDateTime,
  formatPersonName,
  getCategoryLabel,
} from '../../../lib/format.js';
import { AuthenticatedImage } from '../../components/AuthenticatedImage.jsx';
import { Badge } from '../../components/Badge.jsx';

function MeetupPrivacyBlock(props) {
  const { listing } = props;
  if (!listing.meetUpSpot) {
    return (
      <div className="card-stone flex items-start gap-2.5 p-3.5 text-sm text-ink-soft">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
        <span>
          Seller phone number, classroom, and campus meet-up spot remain hidden for privacy and
          unlock only for the locked buyer (#1).
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-emerald bg-emerald-tint p-4 text-sm text-accent-text">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong>Meet-up Spot:</strong> {listing.meetUpSpot} ({listing.meetUpTime})
        </span>
      </div>
      <div className="flex items-center gap-2 text-xs tabular-nums">
        <Phone className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong>Phone:</strong> {listing.sellerPhone} · <strong>Room:</strong>{' '}
          {listing.sellerBlock} {listing.sellerClassNo}-{listing.sellerSection}
        </span>
      </div>
      {listing.status === 'Fixed/Locked' && listing.lockedAt && (
        <div className="pt-1 text-xs tabular-nums text-ink-soft">
          Locked {formatDateTime(listing.lockedAt)} · Auto-releases after 48h if incomplete (no
          penalty).
        </div>
      )}
    </div>
  );
}

function ItemPriceRow(props) {
  const { listing } = props;
  const isDonate = listing.mode === 'Donate';
  return (
    <div className="flex items-baseline gap-3 tabular-nums">
      <span className={`text-2xl font-bold ${isDonate ? 'text-accent-text' : 'text-ink'}`}>
        {isDonate ? '₹0 Free (Donation)' : formatCurrency(listing.price)}
      </span>
      {listing.originalPrice > 0 && listing.mode === 'Sell' && (
        <span className="text-sm text-muted line-through">
          {formatCurrency(listing.originalPrice)}
        </span>
      )}
    </div>
  );
}

/**
 * Renders the main left-column gear photo, title, metadata, and seller privacy section.
 *
 * @param {object} props - Listing detail record.
 * @returns {JSX.Element} Primary item detail card.
 */
export function ItemShowcaseCard(props) {
  const { listing } = props;

  return (
    <div className="card-surface overflow-hidden lg:col-span-7">
      <div className="aspect-[16/10] border-b border-border bg-canvas">
        <AuthenticatedImage
          src={listing.photoDataUrl}
          alt={listing.itemName}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-semibold text-accent-text">
              {getCategoryLabel(listing.category)} · {listing.usage} used
            </span>
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              {listing.itemName}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge status={listing.mode} />
            <Badge status={listing.status} />
          </div>
        </div>

        <ItemPriceRow listing={listing} />
        {listing.description && (
          <p className="text-sm leading-relaxed text-ink-soft">{listing.description}</p>
        )}

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-ink-soft">Seller &amp; Meet-up Privacy</h2>
            <span className="rounded border border-border bg-canvas px-2 py-0.5 text-xs font-medium tabular-nums text-ink">
              {listing.sellerBranch} · {listing.sellerYear} Yr
            </span>
          </div>
          <div className="text-sm font-semibold text-ink">
            {formatPersonName(listing.sellerName)}
          </div>
          <MeetupPrivacyBlock listing={listing} />
        </div>
      </div>
    </div>
  );
}
