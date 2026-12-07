/**
 * @file Countdown OTP banner displayed during locked buyer-seller meetups.
 * @description Accepts either a locked listing record or explicit otp/expiresAt props with tabular countdown.
 * @module @necxchange/frontend/ui/components/OtpBanner
 */

import { useEffect, useState } from 'react';
import { Clock, KeyRound } from 'lucide-react';
import { OTP_TICK_INTERVAL_MS, SECONDS_PER_MINUTE } from '../../lib/constants.js';

/**
 * Formats remaining milliseconds into MM:SS countdown text.
 * @param {number} remainingMs - Milliseconds remaining before OTP expiry.
 * @returns {string} Zero-padded countdown string.
 */
function formatCountdown(remainingMs) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / OTP_TICK_INTERVAL_MS));
  const mins = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const secs = totalSeconds % SECONDS_PER_MINUTE;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Computes OTP countdown label cleanly from expiration timestamp and clock millis.
 * @param {string | undefined} resolvedExpiry - ISO expiry timestamp.
 * @param {number} now - Current epoch millis.
 * @returns {string} Countdown label or expiration text.
 */
function buildCountdownLabel(resolvedExpiry, now) {
  if (!resolvedExpiry) {
    return formatCountdown(0);
  }
  const expiryMs = new Date(resolvedExpiry).getTime();
  const remainingMs = Math.max(0, expiryMs - now);
  return remainingMs === 0 ? 'Expired (seller can resend)' : formatCountdown(remainingMs);
}

/**
 * Resolves OTP code, countdown status text, and optional guidance text cleanly.
 * @param {object} props - Component inputs.
 * @param {number} now - Current epoch milliseconds.
 * @returns {object | null} Derived OTP view state or null if no OTP is present.
 */
function deriveOtpState(props, now) {
  const listing = props.listing || {};
  const code = props.otp || listing.otpCode || '';
  if (!code) {
    return null;
  }
  const countdownText = buildCountdownLabel(props.expiresAt || listing.otpExpiresAt, now);
  const fallbackCopy = listing.itemName
    ? `Share this 4-digit OTP with ${listing.sellerName} only after completing the inspection checklist for ${listing.itemName}.`
    : null;
  return { code, countdownText, helperText: props.subtitle || fallbackCopy };
}

/**
 * Renders a locked-handover OTP display banner with live expiration countdown.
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
      className="rounded-xl border border-amber/40 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-tint text-amber">
            <KeyRound className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate">{label}</p>
            <p
              data-testid="buyer-otp-code"
              className="font-mono text-2xl font-bold tabular-nums tracking-[0.25em] text-ink"
            >
              {otpState.code}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-lg border border-hairline bg-paper px-3 py-1.5 font-mono text-xs font-medium tabular-nums text-ink-2">
          <Clock className="h-3.5 w-3.5 text-amber" strokeWidth={1.75} aria-hidden="true" />
          <span>{otpState.countdownText}</span>
        </div>
      </div>
      {otpState.helperText && (
        <p className="mt-2.5 border-t border-hairline pt-2 text-xs text-slate">
          {otpState.helperText}
        </p>
      )}
    </div>
  );
}
