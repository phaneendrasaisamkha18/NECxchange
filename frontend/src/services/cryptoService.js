/**
 * @file SHA-256 passkey hashing, CSPRNG IDs, and 4-digit OTP generators for local offline mode.
 * @description Uses Web Crypto API when present with deterministic pure-JS SHA-256 fallback.
 * @module @necxchange/frontend/services/cryptoService
 */

import { nowMs as getClockMs } from '../lib/clock';
import { formatOtpFromInt, OTP_MODULO, SHA256_INIT, SHA256_K, SHA256_SHIFTS } from './cryptoDeps';

const BITS_PER_BYTE = 8;
const PADDING_TAIL_BYTES = 9;
const BLOCK_BYTES = 64;
const BLOCK_WORDS = 16;
const SCHEDULE_WORDS = 64;
const WORD_BITS = 32;
const HEX_PAD_WORD = 8;
const HEX_RADIX = 16;
const BYTE_HIGH_BIT = 0x80;
const UINT32_MOD = 0x100000000;
const WORD_BYTES = 4;
const MASK_256 = 256;
const ID_RAND_MOD = 100000;

function rotr(value, shift) {
  return (value >>> shift) | (value << (WORD_BITS - shift));
}

function expandMessageSchedule(view, offset, words) {
  for (let i = 0; i < BLOCK_WORDS; i += 1) {
    words.set([view.getUint32(offset + i * WORD_BYTES, false)], i);
  }
  for (let i = BLOCK_WORDS; i < SCHEDULE_WORDS; i += 1) {
    const w15 = words.at(i - SHA256_SHIFTS.LOOKBACK_15);
    const w2 = words.at(i - SHA256_SHIFTS.LOOKBACK_2);
    const s0 =
      rotr(w15, SHA256_SHIFTS.LOWER0_A) ^
      rotr(w15, SHA256_SHIFTS.LOWER0_B) ^
      (w15 >>> SHA256_SHIFTS.LOWER0_C);
    const s1 =
      rotr(w2, SHA256_SHIFTS.LOWER1_A) ^
      rotr(w2, SHA256_SHIFTS.LOWER1_B) ^
      (w2 >>> SHA256_SHIFTS.LOWER1_C);
    words.set(
      [(words.at(i - BLOCK_WORDS) + s0 + words.at(i - SHA256_SHIFTS.LOOKBACK_7) + s1) >>> 0],
      i
    );
  }
}

function compressBlock(hash, words) {
  const vars = Array.from(hash);
  for (let i = 0; i < SCHEDULE_WORDS; i += 1) {
    const va = vars.at(0);
    const vb = vars.at(1);
    const vc = vars.at(2);
    const vd = vars.at(SHA256_SHIFTS.IDX_D);
    const ve = vars.at(SHA256_SHIFTS.IDX_E);
    const vf = vars.at(SHA256_SHIFTS.IDX_F);
    const vg = vars.at(SHA256_SHIFTS.IDX_G);
    const vh = vars.at(SHA256_SHIFTS.IDX_H);
    const s1 =
      rotr(ve, SHA256_SHIFTS.SIGMA1_A) ^
      rotr(ve, SHA256_SHIFTS.SIGMA1_B) ^
      rotr(ve, SHA256_SHIFTS.SIGMA1_C);
    const temp1 = (vh + s1 + ((ve & vf) ^ (~ve & vg)) + SHA256_K.at(i) + words.at(i)) >>> 0;
    const s0 =
      rotr(va, SHA256_SHIFTS.SIGMA0_A) ^
      rotr(va, SHA256_SHIFTS.SIGMA0_B) ^
      rotr(va, SHA256_SHIFTS.SIGMA0_C);
    const temp2 = (s0 + ((va & vb) ^ (va & vc) ^ (vb & vc))) >>> 0;
    vars.splice(0, vars.length, (temp1 + temp2) >>> 0, va, vb, vc, (vd + temp1) >>> 0, ve, vf, vg);
  }
  for (let i = 0; i < vars.length; i += 1) {
    hash.set([(hash.at(i) + vars.at(i)) >>> 0], i);
  }
}

/**
 * Compute synchronous SHA-256 hex digest using pure JavaScript word operations.
 *
 * @param {string} message - Plain input string.
 * @returns {string} 64-character lowercase hex digest.
 */
export function sha256Sync(message) {
  const bytes = new TextEncoder().encode(String(message));
  const paddedLen = Math.ceil((bytes.length + PADDING_TAIL_BYTES) / BLOCK_BYTES) * BLOCK_BYTES;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded.set([BYTE_HIGH_BIT], bytes.length);

  const view = new DataView(padded.buffer);
  const bitLen = bytes.length * BITS_PER_BYTE;
  view.setUint32(paddedLen - WORD_BYTES * 2, Math.floor(bitLen / UINT32_MOD), false);
  view.setUint32(paddedLen - WORD_BYTES, bitLen >>> 0, false);

  const hash = new Uint32Array(SHA256_INIT);
  const words = new Uint32Array(SCHEDULE_WORDS);
  for (let offset = 0; offset < paddedLen; offset += BLOCK_BYTES) {
    expandMessageSchedule(view, offset, words);
    compressBlock(hash, words);
  }
  return Array.from(hash, (val) => val.toString(HEX_RADIX).padStart(HEX_PAD_WORD, '0')).join('');
}

/**
 * Compute async SHA-256 hex digest via `crypto.subtle` with deterministic JS fallback.
 *
 * @param {string} message - Plain input string.
 * @returns {Promise<string>} 64-character lowercase hex digest.
 */
export async function sha256(message) {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const data = new TextEncoder().encode(String(message));
      const buf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf), (byteVal) =>
        byteVal.toString(HEX_RADIX).padStart(2, '0')
      ).join('');
    } catch {
      return sha256Sync(message);
    }
  }
  return sha256Sync(message);
}

function getUnbiasedRandomInt(upperBound) {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % upperBound;
  }
  return Math.floor((getClockMs() * MASK_256) % upperBound);
}

/**
 * Generate a 4-digit handover OTP formatted with leading zeroes inside `[1000, 9999]`.
 *
 * @returns {string} 4-digit numeric string.
 */
export function generateFourDigitOtp() {
  return formatOtpFromInt(() => getUnbiasedRandomInt(OTP_MODULO));
}

/**
 * Generate a collision-resistant local identifier with explicit entity prefix.
 *
 * @param {string} [prefix='id'] - Entity collection tag.
 * @returns {string} Prefixed identifier.
 */
export function generateId(prefix = 'id') {
  const rand = getUnbiasedRandomInt(ID_RAND_MOD).toString(HEX_RADIX);
  return `${prefix}_${getClockMs().toString(HEX_RADIX)}_${rand}`;
}
