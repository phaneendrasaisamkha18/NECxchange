import React, { useEffect, useState } from 'react';
import { KeyRound, Clock, ArrowRight } from 'lucide-react';
import { formatCountdown } from '../../lib/format';

export function OtpBanner({ listing, onOpenItem }) {
  const [countdown, setCountdown] = useState(() => formatCountdown(listing?.otpExpiresAt));

  useEffect(() => {
    setCountdown(formatCountdown(listing?.otpExpiresAt));
    const timer = setInterval(() => {
      setCountdown(formatCountdown(listing?.otpExpiresAt));
    }, 1000);
    return () => clearInterval(timer);
  }, [listing?.otpExpiresAt]);

  if (!listing?.otpCode) return null;

  const expired = new Date(listing.otpExpiresAt).getTime() <= Date.now();

  return (
    <div className="rounded-lg border border-[#FDE68A] bg-[#FEF3C7] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-[#92400E]">
          <div className="w-6 h-6 rounded bg-white border border-[#FDE68A] flex items-center justify-center">
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider">
            Handover OTP (Prototype Mode)
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white border border-[#FDE68A] text-xs font-semibold text-[#92400E] tabular-nums">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          {expired ? 'Expired — ask seller to resend' : `Expires in ${countdown}`}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#78350F]">{listing.itemName}</p>
          <p className="text-xs text-[#78350F] leading-relaxed">
            Inspect the gear in person with <strong>{listing.sellerName}</strong>
            {listing.meetUpSpot ? ` at ${listing.meetUpSpot}` : ''}, then share this 4-digit OTP to complete handover.
          </p>
        </div>

        <div className="shrink-0 flex items-center justify-center bg-white border-2 border-[#F59E0B] rounded-md px-5 py-2 text-2xl font-mono font-bold tracking-[0.25em] text-[#0F172A] tabular-nums">
          {listing.otpCode}
        </div>
      </div>

      {onOpenItem && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onOpenItem}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C5C] hover:underline"
          >
            <span>Open meet-up &amp; handover details</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
