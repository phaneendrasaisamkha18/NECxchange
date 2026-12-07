/**
 * @file Deterministic campus catalog & moderation seed generator for local offline fallback mode.
 * @description Hydrates shared campus seed records with sample category SVG artwork for standalone frontend use.
 * @module @necxchange/frontend/data/seed
 */

import {
  buildCampusSeedCollections,
  MS_PER_DAY,
  MS_PER_HOUR,
  MS_PER_MINUTE,
} from '@necxchange/shared';
import { getSampleGearPhoto } from '../lib/image';
import { sha256Sync } from '../services/cryptoService';

function createSeedTimestamps() {
  return {
    hoursAgo: (hours) => new Date(Date.now() - hours * MS_PER_HOUR).toISOString(),
    minsFromNow: (mins) => new Date(Date.now() + mins * MS_PER_MINUTE).toISOString(),
    daysFromNow: (days) => new Date(Date.now() + days * MS_PER_DAY).toISOString(),
  };
}

/**
 * Create a clean seed database payload for offline/standalone browser usage.
 *
 * @returns {object} Initialized campus seed collections with inline sample thumbnails.
 */
export function createSeedData() {
  const defaultHash = sha256Sync('nec123');
  const seed = buildCampusSeedCollections(defaultHash, createSeedTimestamps());
  return {
    ...seed,
    listings: seed.listings.map((item) => ({
      ...item,
      photoDataUrl: item.photoDataUrl || getSampleGearPhoto(item.category),
    })),
  };
}
