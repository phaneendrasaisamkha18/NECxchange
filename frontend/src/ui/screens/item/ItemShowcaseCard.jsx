/**
 * @file Left-column primary gear showcase card with price, condition, and locked-buyer privacy box.
 * @description Ensures phone/classroom details stay redacted unless the viewer is the seller or locked buyer #1.
 * @module @necxchange/frontend/ui/screens/item/ItemShowcaseCard
 */

import { Lock, MapPin, Phone } from 'lucide-react';
import { formatCurrency, formatDateTime, getCategoryLabel } from '../../../lib/format.js';
import { Badge } from '../../components/Badge.jsx';

/**
 * Renders unlocked meet-up phone and classroom details when accessible to viewer.
 * @param {object} props - Listing record with unlocked private fields.
 * @returns {JSX.Element} Unlocked meet-up details box or redacted privacy banner.
 */
function MeetupPrivacyBlock(props) {
  const { listing } = props;
  if (!listing.meetUpSpot) {
    return (
      <div className="card-stone flex items-start gap-2.5 p-3.5 text-sm text-slate">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-navy" strokeWidth={1.75} aria-hidden="true" />
        <span>
          Seller phone number, classroom, and campus meet-up spot remain hidden for privacy and
          unlock only for the locked buyer (#1).
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-lg border border-emerald bg-emerald-tint p-4 text-sm text-emerald">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong>Meet-up Spot:</strong> {listing.meetUpSpot} ({listing.meetUpTime})
        </span>
      </div>
      <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
        <Phone className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>
          <strong>Phone:</strong> {listing.sellerPhone} · <strong>Room:</strong>{' '}
          {listing.sellerBlock} {listing.sellerClassNo}-{listing.sellerSection}
        </span>
      </div>
      {listing.status === 'Fixed/Locked' && listing.lockedAt && (
        <div className="pt-1 font-mono text-xs tabular-nums text-slate">
          Locked {formatDateTime(listing.lockedAt)} · Auto-releases after 48h if incomplete (no
          penalty).
        </div>
      )}
    </div>
  );
}

/**
 * Renders listing price and optional crossed-out original retail baseline.
 * @param {object} props - Listing record.
 * @returns {JSX.Element} Price comparison display row.
 */
function ItemPriceRow(props) {
  const { listing } = props;
  const isDonate = listing.mode === 'Donate';
  return (
    <div className="flex items-baseline gap-3 tabular-nums">
      <span className={`font-mono text-2xl font-medium ${isDonate ? 'text-emerald' : 'text-ink'}`}>
        {isDonate ? '₹0 FREE (Donation)' : formatCurrency(listing.price)}
      </span>
      {listing.originalPrice > 0 && listing.mode === 'Sell' && (
        <span className="font-mono text-sm text-slate-muted line-through">
          {formatCurrency(listing.originalPrice)}
        </span>
      )}
    </div>
  );
}

/**
 * Renders the main left-column gear photo, title, metadata, and seller privacy section.
 * @param {object} props - Listing detail record.
 * @returns {JSX.Element} Primary item detail card.
 */
export function ItemShowcaseCard(props) {
  const { listing } = props;

  return (
    <div className="card-surface overflow-hidden lg:col-span-7">
      <div className="aspect-[16/10] border-b border-hairline bg-paper">
        <img
          src={listing.photoDataUrl}
          alt={listing.itemName}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="font-mono text-xs font-medium uppercase tracking-wider text-navy">
              {getCategoryLabel(listing.category)} · {listing.usage} used
            </span>
            <h1 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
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
          <p className="text-sm leading-relaxed text-slate">{listing.description}</p>
        )}

        <div className="space-y-3 border-t border-hairline pt-4">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-slate">
              Seller &amp; Meet-up Privacy
            </h2>
            <span className="rounded border border-hairline bg-paper px-2 py-0.5 font-mono text-xs font-medium text-navy">
              {listing.sellerBranch} · {listing.sellerYear} YR
            </span>
          </div>
          <div className="text-sm font-semibold text-ink">{listing.sellerName}</div>
          <MeetupPrivacyBlock listing={listing} />
        </div>
      </div>
    </div>
  );
}
