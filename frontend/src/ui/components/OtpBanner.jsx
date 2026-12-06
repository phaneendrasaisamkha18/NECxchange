import React, { useEffect, useState } from 'react';
import { KeyRound, Clock, ArrowRight, AlertTriangle } from 'lucide-react';

function formatDiff(expiresAt, nowMs) {
  if (!expiresAt) return '00:00';
  const diff = Math.max(0, new Date(expiresAt).getTime() - nowMs);
  const mins = Math.floor(diff / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function OtpBanner({ listing, onOpenItem }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!listing?.otpCode) return null;

  const countdown = formatDiff(listing.otpExpiresAt, nowMs);
  const expired = new Date(listing.otpExpiresAt).getTime() <= nowMs;

  return (
    <div className="space-y-3 rounded-xl border border-[#FDE68A] bg-[#FEFCE8] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-[#92400E]">
          <div className="flex h-6 w-6 items-center justify-center rounded border border-[#FDE68A] bg-white">
            <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider">
            4-Digit Handover OTP · Seller Lock Active
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded border border-[#FDE68A] bg-white px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#92400E]">
          <Clock className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          {expired ? 'EXPIRED — REQUEST RESEND' : `10-MIN TIMER · ${countdown}`}
        </span>
      </div>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="font-serif text-base font-semibold text-[#18181B]">{listing.itemName}</p>
          <p className="text-xs leading-relaxed text-[#475569]">
            Meet <strong className="text-[#18181B]">{listing.sellerName}</strong>
            {listing.meetUpSpot ? ` at ${listing.meetUpSpot}` : ''}, inspect the gear in person, and
            share this 4-digit OTP only at handover.
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-center rounded-lg border border-[#92400E] bg-white px-5 py-2">
          <span className="font-mono text-[9px] uppercase tracking-widest text-[#92400E]">
            HANDOVER OTP
          </span>
          <span className="pl-1 font-mono text-2xl font-bold tabular-nums tracking-[0.28em] text-[#18181B]">
            {listing.otpCode}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#FDE68A] pt-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-mono text-[#92400E]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>3 wrong OTP attempts lock requests for 7 days &amp; notify Admin.</span>
        </span>
        {onOpenItem && (
          <button
            type="button"
            onClick={onOpenItem}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#163052] hover:underline"
          >
            <span>Open meet-up details</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
