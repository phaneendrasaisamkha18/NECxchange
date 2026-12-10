/**
 * @file Local offline-mode passkey reset flow (`requestOtpForReset`, `verifyResetOtp`, `resetPasskey`).
 * @description Split from authLocal to maintain modular file and function sizes cleanly.
 * @module @necxchange/frontend/services/local/resetLocal
 */

import { MS_PER_MINUTE, RESET_OTP_EXPIRY_MINUTES } from '@necxchange/shared';
import { nowMs } from '../../lib/clock';
import { normalizePhone, normalizeRegId } from '../../lib/format';
import { validatePasskey, validatePhone, validateRegId } from '../../lib/validation';
import { generateFourDigitOtp, sha256 } from '../cryptoService';
import { readDb, readResetOtpMap, writeDb, writeResetOtpMap } from '../storage';

/**
 * Generate a 4-digit reset OTP in demo local mode after confirming Reg ID and Phone.
 *
 * @param {object} params - Recovery identity (`regId`, `phone`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Reset OTP summary.
 */
export async function requestOtpForReset(params) {
  const cleanId = normalizeRegId(params.regId);
  const cleanPhone = normalizePhone(params.phone);
  const idErr = validateRegId(cleanId) || validatePhone(cleanPhone);
  if (idErr) {
    return { ok: false, data: null, error: idErr };
  }
  if (!readDb().users.some((usr) => usr.regId === cleanId && usr.phone === cleanPhone)) {
    return {
      ok: false,
      data: null,
      error: 'No student record matched that Registration ID and Phone number.',
    };
  }
  const otp = generateFourDigitOtp();
  const expiresAt = new Date(nowMs() + RESET_OTP_EXPIRY_MINUTES * MS_PER_MINUTE).toISOString();
  writeResetOtpMap({ ...readResetOtpMap(), [cleanId]: { otp, expiresAt, verified: false } });
  return { ok: true, data: { sent: true, expiresAt, demoOtp: otp }, error: null };
}

/**
 * Verify a passkey recovery 4-digit OTP.
 *
 * @param {object} params - Recovery challenge (`regId`, `otp`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Verification status.
 */
export async function verifyResetOtp(params) {
  const cleanId = normalizeRegId(params.regId);
  const otpMap = readResetOtpMap();
  const entry = Reflect.get(otpMap, cleanId);
  if (!entry || new Date(entry.expiresAt).getTime() <= nowMs()) {
    return {
      ok: false,
      data: null,
      error: entry ? 'Reset OTP expired. Request a new one.' : 'Request an OTP first.',
    };
  }
  if (String(params.otp || '').trim() !== entry.otp) {
    return { ok: false, data: null, error: 'Incorrect 4-digit reset OTP.' };
  }
  Reflect.set(otpMap, cleanId, { ...entry, verified: true });
  writeResetOtpMap(otpMap);
  return { ok: true, data: { verified: true }, error: null };
}

function hasValidResetOtp(otpMap, cleanId, rawOtp) {
  const entry = Reflect.get(otpMap, cleanId);
  if (!entry || new Date(entry.expiresAt).getTime() <= nowMs()) {
    return false;
  }
  return entry.verified || String(rawOtp || '').trim() === entry.otp;
}

/**
 * Persist a new SHA-256 passkey once OTP verification succeeds.
 *
 * @param {object} params - New credentials (`regId`, `otp`, `newPasskey`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Password update outcome.
 */
export async function resetPasskey(params) {
  const cleanId = normalizeRegId(params.regId);
  const passErr = validatePasskey(params.newPasskey);
  if (passErr) {
    return { ok: false, data: null, error: passErr };
  }
  const otpMap = readResetOtpMap();
  if (!hasValidResetOtp(otpMap, cleanId, params.otp)) {
    return {
      ok: false,
      data: null,
      error: 'Verify a valid reset OTP before setting a new passkey.',
    };
  }
  const db = readDb();
  const user = db.users.find((usr) => usr.regId === cleanId);
  if (!user) {
    return { ok: false, data: null, error: 'Account not found.' };
  }
  Object.assign(user, { passkeyHash: await sha256(params.newPasskey) });
  writeDb(db);
  Reflect.deleteProperty(otpMap, cleanId);
  writeResetOtpMap(otpMap);
  return { ok: true, data: { updated: true }, error: null };
}
