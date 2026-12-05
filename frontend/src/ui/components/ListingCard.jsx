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
      className="card-interactive group flex flex-col overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#163052] transition-all duration-150"
    >
      <div className="relative aspect-[16/10] w-full bg-[#F2F0EA] border-b border-[#DCD9D0] overflow-hidden">
        <img
          src={listing.photoDataUrl}
          alt={listing.itemName}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute top-2.5 left-2.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-white border border-[#DCD9D0] font-mono text-[10px] font-semibold uppercase tracking-wider text-[#163052]">
            {listing.sellerBranch}
          </span>
        </div>
        <div className="absolute top-2.5 right-2.5">
          <Badge status={listing.status} />
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#475569]">
            <span className="inline-flex items-center gap-1 uppercase tracking-wider text-[#163052]">
              <CatIcon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              {getCategoryLabel(listing.category)}
            </span>
            <span className="font-mono text-[11px] text-[#475569] uppercase">
              {listing.sellerYear} YR SENIOR
            </span>
          </div>
          <h3 className="font-serif text-lg font-semibold text-[#18181B] leading-snug line-clamp-2 group-hover:text-[#163052]">
            {listing.itemName}
          </h3>
        </div>

        <div className="space-y-3">
          <div className="rounded-lg bg-[#F2F0EA] border border-[#E4E1D8] p-2.5 grid grid-cols-2 gap-2 text-xs">
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                Branch &amp; Usage
              </div>
              <div className="font-semibold text-[#18181B] truncate mt-0.5">
                {listing.sellerBranch} · {listing.usage}
              </div>
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
                Meet-up Spot
              </div>
              <div className="inline-flex items-center gap-1 font-medium text-[#18181B] truncate mt-0.5 max-w-full">
                <MapPin className="w-3 h-3 text-[#163052] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">
                  {listing.meetUpSpot || 'Campus Spot (On Lock)'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              {isDonate ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#F0FDF4] border border-[#BBF7D0] font-mono text-xs font-bold text-[#15803D]">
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
                <span className="font-mono text-[10px] font-semibold text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] px-1.5 py-0.5 rounded tabular-nums">
                  SAVE {formatCurrency(savings)}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[#475569] bg-[#F2F0EA] border border-[#E4E1D8] px-2 py-0.5 rounded font-mono text-[10px] font-semibold tabular-nums">
                <Users className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                {queueCount} IN QUEUE
              </span>
            </div>
          </div>

          <div className="pt-1">
            {isLocked ? (
              <span className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCD9D0] bg-[#F2F0EA] text-[#475569] font-semibold text-xs">
                <Lock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Locked — View Queue Status</span>
              </span>
            ) : (
              <span className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#163052] bg-[#163052] group-hover:bg-[#10243E] text-white font-semibold text-xs">
                <span>Request Item</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
