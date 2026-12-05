import React, { useEffect, useState } from 'react';
import { KeyRound, Clock, ArrowRight, AlertTriangle } from 'lucide-react';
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
    <div className="rounded-xl border border-[#FDE68A] bg-[#FEFCE8] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-[#92400E]">
          <div className="w-6 h-6 rounded bg-white border border-[#FDE68A] flex items-center justify-center">
            <KeyRound className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
            4-Digit Handover OTP · Seller Lock Active
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white border border-[#FDE68A] font-mono text-xs font-semibold text-[#92400E] tabular-nums">
          <Clock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          {expired ? 'EXPIRED — REQUEST RESEND' : `10-MIN TIMER · ${countdown}`}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-serif text-base font-semibold text-[#18181B]">{listing.itemName}</p>
          <p className="text-xs text-[#475569] leading-relaxed">
            Meet <strong className="text-[#18181B]">{listing.sellerName}</strong>
            {listing.meetUpSpot ? ` at ${listing.meetUpSpot}` : ''}, inspect the gear in person,
            and share this 4-digit OTP only at handover.
          </p>
        </div>

        <div className="shrink-0 flex flex-col items-center bg-white border border-[#92400E] rounded-lg px-5 py-2">
          <span className="font-mono text-[9px] uppercase tracking-widest text-[#92400E]">
            HANDOVER OTP
          </span>
          <span className="font-mono text-2xl font-bold tracking-[0.28em] text-[#18181B] tabular-nums pl-1">
            {listing.otpCode}
          </span>
        </div>
      </div>

      <div className="pt-2 border-t border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-mono text-[#92400E]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>3 wrong OTP attempts lock requests for 7 days &amp; notify Admin.</span>
        </span>
        {onOpenItem && (
          <button
            type="button"
            onClick={onOpenItem}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#163052] hover:underline"
          >
            <span>Open meet-up details</span>
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
