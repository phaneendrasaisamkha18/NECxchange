/**
 * @file Local Supply-Shortage & Reuse Advisor prioritizing Rs. 0 donations first then lowest resale.
 * @description Uses `@necxchange/shared` shortage calculations and urgency classifier cleanly.
 * @module @necxchange/frontend/services/local/advisorLocal
 */

import { classifyReportUrgency as sharedClassify, runReuseAdvisor } from '@necxchange/shared';
import { readDb } from '../storage';
import { sanitizeListingForViewer } from './queueHelpers';

const SUGGESTED_CHIPS = Object.freeze([
  'Free items in Donation Box',
  '1st year checklist',
  'Drafter under 300',
  'Scientific calculator',
  'How does OTP handover work?',
]);

/**
 * Expose shared urgency classifier in async `{ ok, data, error }` envelope.
 *
 * @param {object} [params={}] - Report classification inputs (`reason`, `details`, `isNeedHelp`).
 * @returns {Promise<{ ok: true, data: object, error: null }>} Urgency analysis.
 */
export async function classifyReportUrgency(params = {}) {
  return { ok: true, data: sharedClassify(params), error: null };
}

function buildGuidanceResponse(result) {
  return {
    ok: true,
    data: {
      reply:
        'Queue & OTP rules: Request (max 2 active) to join FIFO queue. Seller accepts #1 to lock meet-up details, both parties tick the 3-point inspection checklist, and only then enter the 4-digit OTP.',
      matchedListings: [],
      shortages: result.shortages,
      passItOnPrompt: result.passItOnPrompt,
      suggestedChips: SUGGESTED_CHIPS,
    },
    error: null,
  };
}

function formatAdvisorPayload(actor, trimmed, result) {
  const defaultReply = `Welcome to the ${actor.gender} Campus Gear Advisor. Showing top Rs. 0 donations and lowest-price matches.`;
  const matchedListings = result.recommendations.map((rec) => ({
    ...sanitizeListingForViewer(rec.listing, actor.id),
    advisorReason: rec.reason,
  }));
  return {
    ok: true,
    data: {
      reply: trimmed ? result.summary : defaultReply,
      matchedListings,
      shortages: result.shortages,
      passItOnPrompt: result.passItOnPrompt,
      suggestedChips: SUGGESTED_CHIPS,
    },
    error: null,
  };
}

/**
 * Advise a student using shortages and Rs. 0-first / lowest-price ranking in their gender portal.
 *
 * @param {string} actorId - Signed-in student ID.
 * @param {object} [params={}] - Advisor prompt object (`query`).
 * @returns {Promise<{ ok: boolean, data: object|null, error: string|null }>} Structured recommendations and shortage signals.
 */
export async function askAssistant(actorId, params = {}) {
  const db = readDb();
  const actor = db.users.find((usr) => usr.id === actorId);
  if (!actor) {
    return { ok: false, data: null, error: 'Sign in required to use the Campus Gear Advisor.' };
  }
  const trimmed = String(params.query || '').trim();
  const lowered = trimmed.toLowerCase();
  const result = runReuseAdvisor({
    actor,
    query: trimmed,
    listings: db.listings,
    requests: db.requests,
  });
  if (lowered.includes('otp') || lowered.includes('handover') || lowered.includes('queue')) {
    return buildGuidanceResponse(result);
  }
  return formatAdvisorPayload(actor, trimmed, result);
}
