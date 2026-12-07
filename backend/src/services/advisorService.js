/**
 * @file Campus supply-shortage and Rs. 0-first reuse recommendation advisor service.
 * @description Executes `@necxchange/shared` shortage calculations inside viewer's gender portal.
 * @module @necxchange/backend/services/advisorService
 */

import { runReuseAdvisor } from '@necxchange/shared';
import { sanitizeListingForViewer } from './serializers.js';

/**
 * Create a campus shortage & reuse advisor service.
 *
 * @param {{ repo: object }} deps - Repository dependency.
 * @returns {{ askAdvisor: (actor: object, query: string) => object }} Advisor operation.
 */
export function createAdvisorService({ repo }) {
  function askAdvisor(actor, query) {
    const { state } = repo.snapshot();
    const result = runReuseAdvisor({
      actor,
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
