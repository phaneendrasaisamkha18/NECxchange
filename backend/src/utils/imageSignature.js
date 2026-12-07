/**
 * @file Image data-URL magic-byte, size, and polyglot payload validator.
 * @description Accepts only genuine JPEG, PNG, or WebP images <= MAX_IMAGE_BYTES and rejects SVG/script markers.
 * @module @necxchange/backend/utils/imageSignature
 */

import { MAX_IMAGE_BYTES } from '@necxchange/shared';
import { JPEG_MAGIC_BYTES, PNG_MAGIC_BYTES } from '../config/constants.js';
import { ValidationError } from './errors.js';

const DATA_URL_PREFIX_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const RIFF_HEADER = 'RIFF';
const WEBP_HEADER = 'WEBP';
const WEBP_HEADER_OFFSET = 8;
const MIN_WEBP_BYTES = 12;

function hasPrefixBytes(buffer, expected) {
  if (buffer.length < expected.length) {
    return false;
  }
  return expected.every((byteVal, idx) => buffer.readUInt8(idx) === byteVal);
}

function isWebpBuffer(buffer) {
  if (buffer.length < MIN_WEBP_BYTES) {
    return false;
  }
  const riff = buffer.subarray(0, RIFF_HEADER.length).toString('ascii');
  const webp = buffer
    .subarray(WEBP_HEADER_OFFSET, WEBP_HEADER_OFFSET + WEBP_HEADER.length)
    .toString('ascii');
  return riff === RIFF_HEADER && webp === WEBP_HEADER;
}

function matchesMimeSignature(mime, buffer) {
  if (mime === 'image/jpeg') {
    return hasPrefixBytes(buffer, JPEG_MAGIC_BYTES);
  }
  if (mime === 'image/png') {
    return hasPrefixBytes(buffer, PNG_MAGIC_BYTES);
  }
  return mime === 'image/webp' ? isWebpBuffer(buffer) : false;
}

function containsPolyglotMarkup(buffer) {
  const lowered = buffer.toString('latin1').toLowerCase();
  return lowered.includes('<svg') || lowered.includes('<script') || lowered.includes('javascript:');
}

/**
 * Validate a student-uploaded photo data URL against strict magic bytes and size bounds.
 *
 * @param {string|undefined} photoDataUrl - Base64 data URL or empty string.
 * @returns {string} Validated image data URL or empty string.
 */
export function validateImageDataUrl(photoDataUrl) {
  const clean = String(photoDataUrl || '').trim();
  if (!clean || clean.startsWith('/assets/')) {
    return clean;
  }
  const match = clean.match(DATA_URL_PREFIX_REGEX);
  if (!match) {
    throw new ValidationError('Only JPEG, PNG, or WebP base64 images are allowed.');
  }
  const [, mime, base64Body] = match;
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ValidationError('Uploaded photo exceeds the 300 KB size limit.');
  }
  if (!matchesMimeSignature(mime, buffer) || containsPolyglotMarkup(buffer)) {
    throw new ValidationError('Uploaded file failed image signature verification.');
  }
  return clean;
}
