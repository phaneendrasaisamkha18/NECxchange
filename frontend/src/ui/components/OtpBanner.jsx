/**
 * @file Countdown OTP banner displayed during locked buyer-seller meetups.
 * @description Uses OtpCode for monospace 4-digit display and tabular Inter countdown.
 * @module @necxchange/frontend/ui/components/OtpBanner
 */

import { useEffect, useState } from 'react';
import { Clock, KeyRound } from 'lucide-react';
import { OTP_TICK_INTERVAL_MS, SECONDS_PER_MINUTE } from '../../lib/constants.js';
import { formatPersonName } from '../../lib/format.js';
import { OtpCode } from './OtpCode.jsx';

function formatCountdown(remainingMs) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / OTP_TICK_INTERVAL_MS));
  const mins = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const secs = totalSeconds % SECONDS_PER_MINUTE;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildCountdownLabel(resolvedExpiry, now) {
  if (!resolvedExpiry) {
    return formatCountdown(0);
  }
  const expiryMs = new Date(resolvedExpiry).getTime();
  const remainingMs = Math.max(0, expiryMs - now);
  return remainingMs === 0 ? 'Expired (seller can resend)' : formatCountdown(remainingMs);
}

function resolveOtpHelper(listing, customSubtitle) {
  if (customSubtitle) {
    return customSubtitle;
  }
  if (!listing.itemName) {
    return null;
  }
  const sellerDisplay = listing.sellerName ? formatPersonName(listing.sellerName) : 'the seller';
  return `Share this 4-digit OTP with ${sellerDisplay} only after completing the inspection checklist for ${listing.itemName}.`;
}

function deriveOtpState(props, now) {
  const listing = props.listing || {};
  const code = props.otp || listing.otpCode || '';
  if (!code) {
    return null;
  }
  return {
    code,
    countdownText: buildCountdownLabel(props.expiresAt || listing.otpExpiresAt, now),
    helperText: resolveOtpHelper(listing, props.subtitle),
  };
}

/**
 * Renders a locked-handover OTP display banner with live expiration countdown.
 *
 * @param {object} props - Locked listing or explicit OTP, expiration timestamp, and optional copy.
 * @returns {JSX.Element | null} Accessible OTP banner card.
 */
export function OtpBanner(props) {
  const { label = 'Handover Passkey (4-Digit OTP)' } = props;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), OTP_TICK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const otpState = deriveOtpState(props, now);
  if (!otpState) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={label}
      className="rounded-xl border border-amber bg-card p-4 shadow-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-tint text-amber">
            <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-ink-soft">{label}</p>
            <OtpCode data-testid="buyer-otp-code">{otpState.code}</OtpCode>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold tabular-nums text-ink">
          <Clock className="h-3.5 w-3.5 text-amber" strokeWidth={1.75} aria-hidden="true" />
          <span>{otpState.countdownText}</span>
        </div>
      </div>
      {otpState.helperText && (
        <p className="mt-2.5 border-t border-border pt-2 text-xs text-ink-soft">
          {otpState.helperText}
        </p>
      )}
    </div>
  );
}
