/**
 * @file CSPRNG OTP/ID generators and constant-time secret comparison utilities.
 * @description Eliminates Math.random security risks and timing side channels on PIN/OTP checks.
 * @module @necxchange/backend/utils/timingSafe
 */

import crypto from 'node:crypto';
import { OTP_MAX_CODE, OTP_MIN_CODE, OTP_LENGTH } from './otpBounds.js';

const ID_RANDOM_BYTES = 6;

/**
 * Compare two strings safely in constant time via equal-length SHA-256 digests.
 *
 * @param {string} left - First secret candidate.
 * @param {string} right - Expected secret.
 * @returns {boolean} True when inputs match byte-for-byte.
 */
export function safeCompareSecrets(left, right) {
  const hashLeft = crypto
    .createHash('sha256')
    .update(String(left ?? ''))
    .digest();
  const hashRight = crypto
    .createHash('sha256')
    .update(String(right ?? ''))
    .digest();
  return crypto.timingSafeEqual(hashLeft, hashRight);
}

/**
 * Generate a cryptographically unbiased 4-digit handover/reset OTP string.
 *
 * @returns {string} Zero-padded 4-digit code within `[1000, 9999]`.
 */
export function generateSecureOtp() {
  const value = crypto.randomInt(OTP_MIN_CODE, OTP_MAX_CODE + 1);
  return String(value).padStart(OTP_LENGTH, '0');
}

/**
 * Generate a collision-resistant entity identifier with an explicit prefix.
 *
 * @param {string} prefix - Short collection prefix (`usr`, `lst`, `req`, `rep`, `aud`).
 * @returns {string} Prefixed unique ID.
 */
export function generateEntityId(prefix) {
  const suffix = crypto.randomBytes(ID_RANDOM_BYTES).toString('hex');
  return `${prefix}_${suffix}`;
}
