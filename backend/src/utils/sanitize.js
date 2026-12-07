/**
 * @file Strict XSS/HTML text sanitizer and CSV output cell guard.
 * @description Strips all HTML tags, attributes, and ASCII control characters from user-supplied strings.
 * @module @necxchange/backend/utils/sanitize
 */

import sanitizeHtml from 'sanitize-html';
import { sanitizeCsvCell } from '@necxchange/shared';

const ASCII_SPACE_CODE = 32;
const ASCII_DEL_CODE = 127;

function stripUnsafeControlChars(text) {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if ((code >= ASCII_SPACE_CODE || text.charAt(i) === '\n') && code !== ASCII_DEL_CODE) {
      out += text.charAt(i);
    }
  }
  return out;
}

/**
 * Sanitize plain user text by removing every HTML tag/attribute and non-printable control character.
 *
 * @param {string|null|undefined} input - Untrusted string input.
 * @returns {string} Cleaned plain string.
 */
export function sanitizePlainText(input) {
  const stripped = sanitizeHtml(String(input ?? ''), {
    allowedTags: [],
    allowedAttributes: {},
  });
  return stripUnsafeControlChars(stripped).trim();
}

/**
 * Sanitize every value in a structured listing payload prior to storage.
 *
 * @param {{ itemName: string, description?: string }} payload - Raw listing fields.
 * @returns {{ itemName: string, description: string }} Cleaned text fields.
 */
export function sanitizeListingTextFields(payload) {
  return {
    itemName: sanitizePlainText(payload.itemName),
    description: sanitizePlainText(payload.description || ''),
  };
}

export { sanitizeCsvCell };
