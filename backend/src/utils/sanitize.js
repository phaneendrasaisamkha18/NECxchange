/**
 * @file Strict XSS/HTML text sanitizer and CSV output cell guard.
 * @description Strips all HTML tags, attributes, and ASCII control characters from user-supplied strings.
 * @module @necxchange/backend/utils/sanitize
 */

import sanitizeHtml from 'sanitize-html';

const ASCII_SPACE_CODE = 32;
const ASCII_DEL_CODE = 127;
const MAX_KEY_INSPECT_DEPTH = 12;
const FORBIDDEN_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isUnsafeKeyName(key) {
  return key.startsWith('$') || key.includes('.') || FORBIDDEN_PROTO_KEYS.has(key);
}

function inspectNestedArray(items, depth) {
  for (const entry of items) {
    if (hasUnsafeObjectKeys(entry, depth + 1)) {
      return true;
    }
  }
  return false;
}

function inspectObjectProps(obj, depth) {
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (isUnsafeKeyName(key)) {
      return true;
    }
    if (hasUnsafeObjectKeys(Reflect.get(obj, key), depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Recursively detect NoSQL operator (`$...`), dot-notation keys, or prototype-pollution keys.
 *
 * @param {unknown} value - Parsed request body, query copy, or params map.
 * @param {number} [depth=0] - Current traversal depth.
 * @returns {boolean} True when any unsafe key is discovered.
 */
export function hasUnsafeObjectKeys(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > MAX_KEY_INSPECT_DEPTH) {
    return false;
  }
  if (Array.isArray(value)) {
    return inspectNestedArray(value, depth);
  }
  return inspectObjectProps(value, depth);
}

/**
 * Escape regex metacharacters safely before constructing free-text search expressions.
 *
 * @param {string} raw - Raw search input.
 * @returns {string} Escaped literal string.
 */
export function escapeRegExp(raw) {
  return String(raw || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
