/**
 * @file Pure campus supply-shortage detection and Rs. 0-first gear recommendation engine.
 * @description Surfaces active branch/campus gear shortages, ranks matches donations-first then lowest price,
 *              provides one-line reasons, and prompts students to pass unused gear forward.
 * @module @necxchange/shared/rules/advisor
 */

import {
  ADVISOR_RECOMMENDATION_LIMIT,
  CATEGORIES,
  SHORTAGE_HIGH_DEMAND_THRESHOLD,
} from '../constants.js';
import { formatCurrency, getCategoryLabel } from '../format.js';
import { resolveCategoryTag } from './category.js';

const SHORTAGE_DISPLAY_LIMIT = 3;
const STOP_WORDS = new Set([
  'need',
  'want',
  'find',
  'for',
  'the',
  'and',
  'any',
  'with',
  'in',
  'a',
  'an',
]);

function extractQueryTokens(query) {
  return String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function extractMaxPriceConstraint(query) {
  const match = String(query || '').match(/(?:under|below|max|rs\.?|rupees)\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}

function countQueryHits(haystack, queryTokens) {
  let hits = 0;
  for (const token of queryTokens) {
    if (haystack.includes(token)) {
      hits += 1;
    }
  }
  return hits;
}

function buildOneLineReason({ listing, effectivePrice, actorBranch, demandCount }) {
  const priceTag =
    effectivePrice === 0
      ? 'Zero-rupee senior donation'
      : `Fair resale at ${formatCurrency(effectivePrice)}`;
  const branchNote =
    listing.sellerBranch === actorBranch
      ? `from your ${actorBranch} branch`
      : `in ${listing.sellerBranch}`;
  if (demandCount >= SHORTAGE_HIGH_DEMAND_THRESHOLD) {
    return `${priceTag} ${branchNote} (${demandCount} active student requests).`;
  }
  return `${priceTag} ${branchNote}, ready at ${listing.meetUpSpot}.`;
}

function scoreAndExplainListing({ listing, actorBranch, queryTokens, demandCount }) {
  const category = resolveCategoryTag(listing.category, listing.itemName, listing.description);
  const haystack =
    `${listing.itemName} ${listing.description} ${category} ${listing.sellerBranch}`.toLowerCase();
  const effectivePrice = listing.mode === 'Donate' ? 0 : Number(listing.price || 0);

  return {
    listing,
    category,
    effectivePrice,
    matchHits: countQueryHits(haystack, queryTokens),
    branchBonus: listing.sellerBranch === actorBranch ? 1 : 0,
    reason: buildOneLineReason({ listing, effectivePrice, actorBranch, demandCount }),
  };
}

function buildZeroCounters() {
  return new Map(CATEGORIES.map((cat) => [cat.id, 0]));
}

function incrementCounter(map, key) {
  map.set(key, (map.get(key) || 0) + 1);
}

function tallyActiveDemand({ requests, listingMap, branch, counters }) {
  for (const req of requests) {
    const isActive = req.status === 'pending' || req.status === 'locked';
    const parent = isActive ? listingMap.get(req.listingId) : null;
    if (!parent) {
      continue;
    }
    const catId = resolveCategoryTag(parent.category, parent.itemName, parent.description);
    incrementCounter(counters.demand, catId);
    if (branch && req.buyerBranch === branch) {
      incrementCounter(counters.branchDemand, catId);
    }
  }
}

function tallyPortalSupplyAndDemand(portalListings, requests, branch) {
  const counters = {
    supply: buildZeroCounters(),
    demand: buildZeroCounters(),
    branchDemand: buildZeroCounters(),
  };
  const listingMap = new Map(portalListings.map((item) => [item.id, item]));

  for (const item of portalListings) {
    if (item.status === 'Available') {
      incrementCounter(
        counters.supply,
        resolveCategoryTag(item.category, item.itemName, item.description)
      );
    }
  }

  tallyActiveDemand({ requests, listingMap, branch, counters });
  return counters;
}

/**
 * Compute category shortage signals in the caller's gender portal by comparing active queue demand
 * against open `Available` listings.
 *
 * @param {{ listings: Array<object>, requests: Array<object>, gender: string, branch?: string }} params - Demand and supply inputs.
 * @returns {Array<{ category: string, label: string, openSupply: number, queuedDemand: number, branchDemand: number, shortageScore: number }>} Sorted shortages.
 */
export function computeCampusShortages({ listings, requests, gender, branch = '' }) {
  const portalListings = listings.filter(
    (item) => item.sellerGender === gender && item.status !== 'Removed'
  );
  const { supply, demand, branchDemand } = tallyPortalSupplyAndDemand(
    portalListings,
    requests,
    branch
  );

  return CATEGORIES.map((cat) => {
    const openSupply = supply.get(cat.id) || 0;
    const queuedDemand = demand.get(cat.id) || 0;
    return {
      category: cat.id,
      label: cat.label,
      openSupply,
      queuedDemand,
      branchDemand: branchDemand.get(cat.id) || 0,
      shortageScore: queuedDemand - openSupply,
    };
  }).sort((first, second) => second.shortageScore - first.shortageScore);
}

function isListingMatchCandidate(item, actor, maxPrice) {
  const isPortalOpen =
    item.sellerGender === actor.gender && item.status === 'Available' && item.sellerId !== actor.id;
  if (!isPortalOpen) {
    return false;
  }
  const price = item.mode === 'Donate' ? 0 : Number(item.price || 0);
  return maxPrice === null || price <= maxPrice;
}

function compareAdvisorMatches(first, second) {
  if (first.matchHits !== second.matchHits) {
    return second.matchHits - first.matchHits;
  }
  const firstFree = first.effectivePrice === 0 ? 1 : 0;
  const secondFree = second.effectivePrice === 0 ? 1 : 0;
  if (firstFree !== secondFree) {
    return secondFree - firstFree;
  }
  if (first.effectivePrice !== second.effectivePrice) {
    return first.effectivePrice - second.effectivePrice;
  }
  return second.branchBonus - first.branchBonus;
}

function buildPassItOnPrompt(actor, topShortage) {
  if (!topShortage || topShortage.queuedDemand === 0) {
    return `Finished a semester in ${actor.branch}? Pass it on — list unused drafters, aprons, calculators, or notes for Rs. 0 or fair resale.`;
  }
  return `Pass it on: ${getCategoryLabel(topShortage.category)} currently has ${topShortage.queuedDemand} waiting request(s) in your ${actor.gender} portal.`;
}

function buildAdvisorSummary({ scored, actor, maxPrice, urgentShortage }) {
  if (scored.length === 0) {
    const budgetText = maxPrice !== null ? ` under ${formatCurrency(maxPrice)}` : '';
    const gapHint = urgentShortage
      ? ` Highest campus demand is currently ${urgentShortage.label}.`
      : '';
    return `No exact Available matches${budgetText} found in the ${actor.gender} portal.${gapHint}`;
  }
  const freeCount = scored.filter((item) => item.effectivePrice === 0).length;
  return `Found ${scored.length} ${actor.gender} portal match(es) (${freeCount} zero-rupee donation${freeCount === 1 ? '' : 's'} prioritized first, then lowest resale).`;
}

function rankPortalRecommendations({ actor, listings, queryTokens, maxPrice, demandLookup }) {
  return listings
    .filter((item) => isListingMatchCandidate(item, actor, maxPrice))
    .map((item) => {
      const cat = resolveCategoryTag(item.category, item.itemName, item.description);
      return scoreAndExplainListing({
        listing: item,
        actorBranch: actor.branch,
        queryTokens,
        demandCount: demandLookup.get(cat) || 0,
      });
    })
    .filter((entry) => queryTokens.length === 0 || entry.matchHits > 0)
    .sort(compareAdvisorMatches)
    .slice(0, ADVISOR_RECOMMENDATION_LIMIT);
}

/**
 * Advise a student on best available gear within their gender portal, ranking Rs. 0 donations first,
 * then lowest resale price, paired with campus shortage context and a "Pass it on" call to action.
 *
 * @param {{ actor: object, query: string, listings: Array<object>, requests: Array<object> }} params - Advisor inputs.
 * @returns {{ summary: string, recommendations: Array<object>, shortages: Array<object>, passItOnPrompt: string }} Structured advisor response.
 */
export function runReuseAdvisor({ actor, query, listings, requests }) {
  const queryTokens = extractQueryTokens(query);
  const maxPrice = extractMaxPriceConstraint(query);
  const shortages = computeCampusShortages({
    listings,
    requests,
    gender: actor.gender,
    branch: actor.branch,
  });
  const demandLookup = new Map(shortages.map((entry) => [entry.category, entry.queuedDemand]));
  const scored = rankPortalRecommendations({
    actor,
    listings,
    queryTokens,
    maxPrice,
    demandLookup,
  });
  const urgentShortage = shortages[0];
  return {
    summary: buildAdvisorSummary({ scored, actor, maxPrice, urgentShortage }),
    recommendations: scored,
    shortages: shortages.slice(0, SHORTAGE_DISPLAY_LIMIT),
    passItOnPrompt: buildPassItOnPrompt(actor, urgentShortage),
  };
}
