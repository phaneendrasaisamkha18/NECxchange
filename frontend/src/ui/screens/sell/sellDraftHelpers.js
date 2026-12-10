/**
 * @file Ephemeral draft initialization and sessionStorage sync helper for SellScreen.
 * @description Keeps SellScreen modular below complexity and file line caps while preserving text drafts across cold starts.
 * @module @necxchange/frontend/ui/screens/sell/sellDraftHelpers
 */

import { useEffect } from 'react';
import { MEETUP_SPOTS, MEETUP_TIMES, USAGE_OPTIONS } from '../../../lib/constants.js';
import { clearFormDraft, readFormDraft, writeFormDraft } from '../../../lib/drafts.js';
import { getSampleGearPhoto } from '../../../lib/image.js';

function buildSellerDefaults(userObj) {
  return {
    sellerName: userObj.fullName || '',
    sellerRegId: userObj.regId || '',
    hallTicketNo: userObj.hallTicketNo || '',
    sellerPhone: userObj.phone || '',
    sellerBlock: userObj.block || 'A-Block',
    sellerClassNo: userObj.classNo || '',
    sellerSection: userObj.section || '',
  };
}

const BASE_FORM = Object.freeze({
  mode: 'Sell',
  itemName: '',
  usage: USAGE_OPTIONS[1],
  price: '',
  originalPrice: '',
  description: '',
  meetUpSpot: MEETUP_SPOTS[0],
  meetUpTime: MEETUP_TIMES[0],
});

/**
 * Create initial SellScreen form state pre-filled cleanly from signed-in senior profile and any draft.
 *
 * @param {object|null} rawUser - Signed-in student record.
 * @returns {object} Initial form state.
 */
export function buildInitialSellForm(rawUser) {
  const draft = readFormDraft('sell');
  const mergedDraft = draft && typeof draft === 'object' ? draft : {};
  return {
    ...BASE_FORM,
    ...mergedDraft,
    photoDataUrl: getSampleGearPhoto('drafter'),
    ...buildSellerDefaults(rawUser || {}),
  };
}

/**
 * Persist plain text fields from SellScreen to sessionStorage while active.
 *
 * @param {object} form - Controlled listing form state.
 * @returns {void}
 */
export function useSellDraftSync(form) {
  useEffect(() => {
    writeFormDraft('sell', {
      mode: form.mode,
      itemName: form.itemName,
      usage: form.usage,
      price: form.price,
      originalPrice: form.originalPrice,
      description: form.description,
      meetUpSpot: form.meetUpSpot,
      meetUpTime: form.meetUpTime,
    });
  }, [
    form.mode,
    form.itemName,
    form.usage,
    form.price,
    form.originalPrice,
    form.description,
    form.meetUpSpot,
    form.meetUpTime,
  ]);
}

export { clearFormDraft };
