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
      className="card-interactive group flex flex-col overflow-hidden transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#DCD9D0] bg-[#F2F0EA]">
        <img
          src={listing.photoDataUrl}
          alt={listing.itemName}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <div className="absolute left-2.5 top-2.5">
          <span className="inline-flex items-center rounded border border-[#DCD9D0] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
            {listing.sellerBranch}
          </span>
        </div>
        <div className="absolute right-2.5 top-2.5">
          <Badge status={listing.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475569]">
            <span className="inline-flex items-center gap-1 uppercase tracking-wider text-[#163052]">
              <CatIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {getCategoryLabel(listing.category)}
            </span>
            <span className="font-mono text-[11px] uppercase text-[#475569]">
              {listing.sellerYear} YR SENIOR
            </span>
          </div>
          <h3 className="line-clamp-2 font-serif text-lg font-semibold leading-snug text-[#18181B] group-hover:text-[#163052]">
            {listing.itemName}
          </h3>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#E4E1D8] bg-[#F2F0EA] p-2.5 text-xs">
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                Branch &amp; Usage
              </div>
              <div className="mt-0.5 truncate font-semibold text-[#18181B]">
                {listing.sellerBranch} · {listing.usage}
              </div>
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                Meet-up Spot
              </div>
              <div className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate font-medium text-[#18181B]">
                <MapPin
                  className="h-3 w-3 shrink-0 text-[#163052]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate">{listing.meetUpSpot || 'Campus Spot (On Lock)'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              {isDonate ? (
                <span className="inline-flex items-center rounded border border-[#BBF7D0] bg-[#F0FDF4] px-2 py-0.5 font-mono text-xs font-bold text-[#15803D]">
                  ₹0 FREE
                </span>
              ) : (
                <>
                  <span className="text-lg font-bold text-[#18181B]">
                    {formatCurrency(listing.price)}
                  </span>
                  {listing.originalPrice > 0 && (
                    <span className="text-xs text-[#64748B] line-through">
                      {formatCurrency(listing.originalPrice)}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {!isDonate && savings > 0 && (
                <span className="rounded border border-[#BBF7D0] bg-[#F0FDF4] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#15803D]">
                  SAVE {formatCurrency(savings)}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded border border-[#E4E1D8] bg-[#F2F0EA] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#475569]">
                <Users className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                {queueCount} IN QUEUE
              </span>
            </div>
          </div>

          <div className="pt-1">
            {isLocked ? (
              <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] px-3 py-2 text-xs font-semibold text-[#475569]">
                <Lock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Locked — View Queue Status</span>
              </span>
            ) : (
              <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#163052] bg-[#163052] px-3 py-2 text-xs font-semibold text-white group-hover:bg-[#10243E]">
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
