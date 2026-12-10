/**
 * @file Campus supply-shortage and Rs. 0-first reuse recommendation advisor service.
 * @description Executes `@necxchange/shared` shortage calculations inside viewer's gender portal.
 * @module @necxchange/backend/services/advisorService
 */

import { runReuseAdvisor } from '@necxchange/shared';
import { sanitizeListingForViewer } from './serializers.js';

function pickNonAllValue(rawVal, fallback) {
  if (!rawVal || rawVal === 'all' || rawVal === 'ALL') {
    return fallback;
  }
  return rawVal;
}

function normalizeAdvisorContext(actor, input) {
  if (typeof input === 'string') {
    return { query: input, effectiveActor: actor };
  }
  const params = input || {};
  const branch = pickNonAllValue(params.branch, actor.branch);
  const year = pickNonAllValue(params.year, actor.year);
  const modeToken = pickNonAllValue(params.mode, '');
  const query = [params.query, params.category, modeToken].filter(Boolean).join(' ').trim();
  return { query, effectiveActor: { ...actor, branch, year } };
}

/**
 * Create a campus shortage & reuse advisor service.
 *
 * @param {{ repo: object }} deps - Repository dependency.
 * @returns {{ askAdvisor: (actor: object, input?: string|object) => object }} Advisor operation.
 */
export function createAdvisorService({ repo }) {
  function askAdvisor(actor, input = '') {
    const { state } = repo.snapshot();
    const { query, effectiveActor } = normalizeAdvisorContext(actor, input);
    const result = runReuseAdvisor({
      actor: effectiveActor,
      query,
      listings: state.listings,
      requests: state.requests,
    });

    return {
      summary: result.summary,
      recommendations: result.recommendations.map((item) => ({
        category: item.category,
        effectivePrice: item.effectivePrice,
        reason: item.reason,
        listing: sanitizeListingForViewer(item.listing, actor.id),
      })),
      shortages: result.shortages,
      passItOnPrompt: result.passItOnPrompt,
    };
  }

  return { askAdvisor };
}
