import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Users, Compass, Shirt, Calculator, BookOpen, Package } from 'lucide-react';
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
  const CatIcon = CATEGORY_ICONS[listing.category] || Package;
  const savings =
    listing.originalPrice > 0 && !isDonate && listing.originalPrice > listing.price
      ? listing.originalPrice - listing.price
      : 0;

  return (
    <Link
      to={`/item/${listing.id}`}
      className="card-interactive group flex flex-col overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] transition-all duration-150"
    >
      <div className="relative aspect-[16/10] w-full bg-[#F1F5F9] border-b border-[#DCE4EE] overflow-hidden">
        <img
          src={listing.photoDataUrl}
          alt={listing.itemName}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute top-2.5 left-2.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-[#BAE6FD] text-[11px] font-bold text-[#0369A1]">
            {listing.sellerBranch}
          </span>
        </div>
        <div className="absolute top-2.5 right-2.5">
          <Badge status={listing.status} />
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#64748B]">
            <span className="inline-flex items-center gap-1 uppercase tracking-wider text-[#0F766E]">
              <CatIcon className="w-3.5 h-3.5" aria-hidden="true" />
              {getCategoryLabel(listing.category)}
            </span>
            <span className="text-[#475569]">{listing.usage} used</span>
          </div>
          <h3 className="text-[15px] font-bold text-[#0F172A] leading-snug line-clamp-2 group-hover:text-[#0F766E]">
            {listing.itemName}
          </h3>
        </div>

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 tabular-nums">
              <span
                className={`text-lg font-bold ${
                  isDonate ? 'text-[#059669]' : 'text-[#0F766E]'
                }`}
              >
                {isDonate ? 'Free' : formatCurrency(listing.price)}
              </span>
              {listing.originalPrice > 0 && !isDonate && (
                <span className="text-xs text-[#64748B] line-through">
                  {formatCurrency(listing.originalPrice)}
                </span>
              )}
            </div>
            {isDonate ? (
              <span className="text-[11px] font-bold text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md">
                Donation Box
              </span>
            ) : savings > 0 ? (
              <span className="text-[11px] font-bold text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-md tabular-nums">
                Save {formatCurrency(savings)}
              </span>
            ) : null}
          </div>

          <div className="pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#475569]">
            <span className="truncate font-medium">
              {listing.sellerName} · {listing.sellerYear} Yr
            </span>
            <span className="inline-flex items-center gap-1.5 shrink-0 font-bold text-[#0F766E]">
              {queueCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[#0369A1] bg-[#E0F2FE] px-1.5 py-0.5 rounded font-semibold tabular-nums">
                  <Users className="w-3 h-3" aria-hidden="true" />
                  {queueCount}
                </span>
              )}
              <span>View</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
