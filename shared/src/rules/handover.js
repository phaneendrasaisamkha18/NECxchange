/**
 * @file Pure handover rules enforcing dual 3-point inspection before OTP and 3-strike OTP reset semantics.
 * @description Keeps OTP verification, inspection reset, and block timing pure and deterministically testable.
 * @module @necxchange/shared/rules/handover
 */

import {
  MAX_OTP_ATTEMPTS,
  OTP_LENGTH,
  OTP_MIN_CODE,
  OTP_MODULO,
  OTP_PATTERN,
  REQUEST_BLOCK_DAYS,
} from '../constants.js';
import { addDaysIso } from '../format.js';
import { getSystemNowMs } from '../clock.js';
import { emptyInspection, isBuyerInspectionComplete, isLockExpired } from './queue.js';

function checkListingOtpState(listing, nowMs) {
  if (isLockExpired(listing, null, nowMs)) {
    return {
      code: 'LOCK_EXPIRED',
      message: '48-hour handover lock expired. Lock released cleanly without buyer penalty.',
    };
  }
  if (!isBuyerInspectionComplete(listing.inspection)) {
    return {
      code: 'INSPECTION_PENDING',
      message:
        'Locked buyer must confirm all three inspection checks before verifying the 4-digit OTP.',
    };
  }
  if (!listing.otpCode || !listing.otpExpiresAt) {
    return { code: 'OTP_MISSING', message: 'Initiate handover and send OTP first.' };
  }
  if (new Date(listing.otpExpiresAt).getTime() <= nowMs) {
    return {
      code: 'OTP_EXPIRED',
      message: 'OTP has expired. Click Resend OTP to generate a new code.',
    };
  }
  return null;
}

function checkSellerLockOwnership(actor, listing) {
  if (!listing) {
    return 'Listing not found.';
  }
  if (listing.sellerId !== actor.id) {
    return 'Only the seller can verify the handover OTP.';
  }
  if (listing.status !== 'Fixed/Locked' || !listing.lockedBuyerId) {
    return 'Item is not currently locked for handover.';
  }
  return null;
}

/**
 * Validate preconditions for submitting a verification OTP on a locked listing.
 *
 * @param {{ actor: object, listing: object, otp: string, nowMs?: number }} params - Verification context.
 * @returns {{ ok: boolean, code?: string, error: string|null, cleanOtp?: string }} Precheck result.
 */
export function validateOtpPreconditions({ actor, listing, otp, nowMs = getSystemNowMs() }) {
  const ownershipError = checkSellerLockOwnership(actor, listing);
  if (ownershipError) {
    return { ok: false, error: ownershipError };
  }
  const stateError = checkListingOtpState(listing, nowMs);
  if (stateError) {
    return { ok: false, code: stateError.code, error: stateError.message };
  }
  const cleanOtp = String(otp || '').trim();
  if (!OTP_PATTERN.test(cleanOtp)) {
    return { ok: false, error: `Enter the ${OTP_LENGTH}-digit OTP from the buyer.` };
  }
  return { ok: true, error: null, cleanOtp };
}

/**
 * Compute deterministic or random 4-digit OTP within [1000, 9999] given an unbiased random source.
 *
 * @param {() => number} randomIntFn - Function returning non-negative integer < OTP_MODULO.
 * @returns {string} 4-digit string OTP.
 */
export function formatOtpFromInt(randomIntFn) {
  const val = OTP_MIN_CODE + (Math.abs(Math.floor(randomIntFn())) % OTP_MODULO);
  return String(val).padStart(OTP_LENGTH, '0');
}

/**
 * Evaluate submitted OTP against active listing OTP, returning exact state transitions.
 * Resets inspection checklist on completion or queue reassignment after 3 strikes.
 *
 * @param {{ listing: object, cleanOtp: string, nowIso: string }} params - Submission parameters.
 * @returns {{ outcome: 'completed'|'retry'|'blocked_and_reassigned', nextAttempts: number, remaining: number, finalStatus?: string, blockedUntil?: string, nextInspection?: object }} Pure outcome descriptor.
 */
export function evaluateOtpAttempt({ listing, cleanOtp, nowIso }) {
  if (cleanOtp === listing.otpCode) {
    return {
      outcome: 'completed',
      nextAttempts: 0,
      remaining: MAX_OTP_ATTEMPTS,
      finalStatus: listing.mode === 'Donate' ? 'Donated' : 'Sold',
    };
  }

  const nextAttempts = (listing.otpAttempts || 0) + 1;
  if (nextAttempts < MAX_OTP_ATTEMPTS) {
    return {
      outcome: 'retry',
      nextAttempts,
      remaining: MAX_OTP_ATTEMPTS - nextAttempts,
    };
  }

  return {
    outcome: 'blocked_and_reassigned',
    nextAttempts: 0,
    remaining: 0,
    blockedUntil: addDaysIso(nowIso, REQUEST_BLOCK_DAYS),
    nextInspection: emptyInspection(),
  };
}
