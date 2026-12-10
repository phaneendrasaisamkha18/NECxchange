/**
 * @file Ephemeral sessionStorage form draft helpers for Sell/Donate and Report forms (B5 cold-start resilience).
 * @description Saves text fields ONLY across tab reloads/cold-start retries and never stores secrets or binaries.
 * @module @necxchange/frontend/lib/drafts
 */

const PREFIX = 'nec_draft_v1:';

/**
 * Load a saved text-only form draft from `sessionStorage`.
 *
 * @param {string} scope - Draft bucket name (`sell` or `report:<id>`).
 * @returns {Record<string, unknown>|null} Parsed draft object or null.
 */
export function readFormDraft(scope) {
  try {
    const raw =
      typeof window !== 'undefined' && window.sessionStorage
        ? window.sessionStorage.getItem(`${PREFIX}${scope}`)
        : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Persist text-only form draft fields safely to `sessionStorage`.
 *
 * @param {string} scope - Draft bucket name.
 * @param {Record<string, unknown>} payload - Plain text fields to preserve.
 * @returns {void}
 */
export function writeFormDraft(scope, payload) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(`${PREFIX}${scope}`, JSON.stringify(payload));
    }
  } catch {
    // Ignore storage quota restrictions
  }
}

/**
 * Clear saved draft once form submission succeeds.
 *
 * @param {string} scope - Draft bucket name.
 * @returns {void}
 */
export function clearFormDraft(scope) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(`${PREFIX}${scope}`);
    }
  } catch {
    // Ignore storage quota restrictions
  }
}
