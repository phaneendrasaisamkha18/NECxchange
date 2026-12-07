/**
 * @file Automatic canonical category inference from free-text listing titles and descriptions.
 * @description Enables unrestricted item entry on the Sell/Donate form while preserving KPI and Advisor tagging.
 * @module @necxchange/shared/rules/category
 */

import { CATEGORY_IDS, CATEGORY_KEYWORD_GROUPS } from '../constants.js';

/**
 * Infer a canonical NECxchange gear category tag from a free-text item title and description.
 * Defaults safely to `'other'` for any academic item outside the four primary tags.
 *
 * @param {string} itemName - Student-entered listing title.
 * @param {string} [description=''] - Optional listing description.
 * @returns {string} Canonical category identifier (`drafter`, `lab apron`, `scientific calculator`, `books`, or `other`).
 */
export function inferCategoryTag(itemName, description = '') {
  const haystack = `${String(itemName || '')} ${String(description || '')}`.toLowerCase();
  for (const group of CATEGORY_KEYWORD_GROUPS) {
    if (group.keywords.some((kw) => haystack.includes(kw))) {
      return group.id;
    }
  }
  return 'other';
}

/**
 * Validate or normalize an existing category value, falling back to title inference if unmapped.
 *
 * @param {string|undefined} rawCategory - Optional legacy or stored category string.
 * @param {string} itemName - Item title for fallback inference.
 * @param {string} [description=''] - Description for fallback inference.
 * @returns {string} Valid canonical category ID.
 */
export function resolveCategoryTag(rawCategory, itemName, description = '') {
  const normalized = String(rawCategory || '')
    .trim()
    .toLowerCase();
  if (CATEGORY_IDS.includes(normalized)) {
    return normalized;
  }
  return inferCategoryTag(itemName, description);
}
