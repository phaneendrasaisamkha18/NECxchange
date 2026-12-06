import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Users,
  Compass,
  Shirt,
  Calculator,
  BookOpen,
  Package,
  MapPin,
  Lock,
} from 'lucide-react';
import { Badge } from './Badge';
import { formatCurrency, getCategoryLabel } from '../../lib/format';

const CATEGORY_ICONS = {
  drafter: Compass,
  'lab apron': Shirt,
  'scientific calculator': Calculator,
  books: BookOpen,
  other: Package,
};

export function ListingCard({ listing, queueCount = 0 }) {
  const isDonate = listing.mode === 'Donate';
  const isLocked = listing.status === 'Fixed/Locked';
  const CatIcon = CATEGORY_ICONS[listing.category] || Package;
  const savings =
    listing.originalPrice > 0 && !isDonate && listing.originalPrice > listing.price
      ? listing.originalPrice - listing.price
      : 0;

  return (
    <Link
      to={`/item/${listing.id}`}
      className="card-interactive group flex flex-col overflow-hidden transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 focus-visible:ring-offset-vellum"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-hairline bg-paper">
        <img
          src={listing.photoDataUrl}
          alt={listing.itemName}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute left-2.5 top-2.5">
          <span className="inline-flex items-center rounded border border-navy bg-white px-2 py-0.5 font-mono text-xs font-medium uppercase tracking-[0.08em] text-navy">
            {listing.sellerBranch}
          </span>
        </div>
        <div className="absolute right-2.5 top-2.5">
          <Badge status={listing.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.08em]">
            <span className="inline-flex items-center gap-1 text-navy">
              <CatIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {getCategoryLabel(listing.category)}
            </span>
            <span className="text-slate">{listing.sellerYear} YR SENIOR</span>
          </div>
          <h3 className="line-clamp-2 font-serif text-lg font-semibold text-ink group-hover:text-teal">
            {listing.itemName}
          </h3>
        </div>

        <div className="space-y-3">
          <dl className="divide-y divide-hairline border-y border-hairline text-sm">
            <div className="flex items-center justify-between gap-2 py-2">
              <dt className="text-slate">Branch &amp; Usage</dt>
              <dd className="truncate font-medium text-ink">
                {listing.sellerBranch} · {listing.usage}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2">
              <dt className="text-slate">Meet-up Spot</dt>
              <dd className="inline-flex min-w-0 items-center gap-1 font-medium text-ink">
                <MapPin
                  className="h-3.5 w-3.5 shrink-0 text-navy"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{listing.meetUpSpot || 'Campus Spot (On Lock)'}</span>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              {isDonate ? (
                <Badge status="Donate" />
              ) : (
                <>
                  <span className="font-mono text-lg font-medium text-ink">
                    {formatCurrency(listing.price)}
                  </span>
                  {listing.originalPrice > 0 && (
                    <span className="font-mono text-sm text-slate-muted line-through">
                      {formatCurrency(listing.originalPrice)}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2 font-mono text-xs text-slate">
              {!isDonate && savings > 0 && (
                <span className="font-medium text-emerald">SAVE {formatCurrency(savings)}</span>
              )}
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {queueCount} IN QUEUE
              </span>
            </div>
          </div>

          <div className="pt-1">
            {isLocked ? (
              <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-muted bg-paper px-3 py-2 text-sm font-medium text-slate">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Locked — View Queue Status</span>
              </span>
            ) : (
              <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-navy bg-navy px-3 py-2 text-sm font-medium text-white group-hover:bg-navy-hover">
                <span>Request Item</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
