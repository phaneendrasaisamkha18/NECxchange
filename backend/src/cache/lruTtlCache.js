/**
 * @file Memory-bounded LRU + TTL cache with byte-size accounting and tag-based invalidation.
 * @description Bounds both entry count and approximate heap byte footprint for 512 MB containers.
 * @module @necxchange/backend/cache/lruTtlCache
 */

import { MAX_CACHE_BYTES } from '@necxchange/shared';

const DEFAULT_MAX_ENTRIES = 256;
const DEFAULT_TTL_MS = 30000;
const BYTES_PER_CHAR = 2;
const ENTRY_OVERHEAD_BYTES = 64;

function estimateEntryBytes(value) {
  if (value === null || value === undefined) {
    return ENTRY_OVERHEAD_BYTES;
  }
  try {
    const encoded = JSON.stringify(value);
    return ENTRY_OVERHEAD_BYTES + encoded.length * BYTES_PER_CHAR;
  } catch {
    return ENTRY_OVERHEAD_BYTES;
  }
}

function unlinkKeyFromTags(tagIndex, key, entry) {
  for (const tag of entry.tags) {
    const bucket = tagIndex.get(tag);
    if (!bucket) {
      continue;
    }
    bucket.delete(key);
    if (bucket.size === 0) {
      tagIndex.delete(tag);
    }
  }
}

function removeEntry(ctx, key) {
  const existing = ctx.store.get(key);
  if (!existing) {
    return;
  }
  ctx.store.delete(key);
  ctx.totalBytes = Math.max(0, ctx.totalBytes - existing.bytes);
  unlinkKeyFromTags(ctx.tagIndex, key, existing);
}

function evictForCapacity(ctx, incomingBytes) {
  while (
    ctx.store.size > 0 &&
    (ctx.store.size >= ctx.maxEntries || ctx.totalBytes + incomingBytes > ctx.maxBytes)
  ) {
    const oldestKey = ctx.store.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    removeEntry(ctx, oldestKey);
  }
}

function attachTags(tagIndex, key, tags) {
  for (const tag of tags) {
    if (!tagIndex.has(tag)) {
      tagIndex.set(tag, new Set());
    }
    tagIndex.get(tag).add(key);
  }
}

function readCachedValue(ctx, key) {
  const entry = ctx.store.get(key);
  if (!entry || ctx.clock.nowMs() >= entry.expiresAtMs) {
    if (entry) {
      removeEntry(ctx, key);
    }
    ctx.stats.misses += 1;
    return null;
  }
  ctx.store.delete(key);
  ctx.store.set(key, entry);
  ctx.stats.hits += 1;
  return entry.value;
}

function writeCachedValue(ctx, key, value, options = {}) {
  const ttlMs = options.ttlMs || ctx.defaultTtlMs;
  const tags = options.tags || [];
  const bytes = estimateEntryBytes(value);
  removeEntry(ctx, key);
  if (bytes > ctx.maxBytes) {
    return;
  }
  evictForCapacity(ctx, bytes);
  ctx.store.set(key, { value, expiresAtMs: ctx.clock.nowMs() + ttlMs, tags, bytes });
  ctx.totalBytes += bytes;
  attachTags(ctx.tagIndex, key, tags);
}

function invalidateByTag(ctx, tag) {
  ctx.version += 1;
  const bucket = ctx.tagIndex.get(tag);
  if (!bucket) {
    return 0;
  }
  const keys = Array.from(bucket);
  for (const key of keys) {
    removeEntry(ctx, key);
  }
  return keys.length;
}

function resetCacheState(ctx) {
  ctx.store.clear();
  ctx.tagIndex.clear();
  ctx.totalBytes = 0;
  ctx.version += 1;
}

/**
 * Create a bounded LRU + TTL cache enforcing both entry count and approximate byte ceilings.
 *
 * @param {{ maxEntries?: number, maxBytes?: number, defaultTtlMs?: number, clock?: { nowMs: () => number } }} [options] - Cache bounds.
 * @returns {object} Cache controller with `get`, `set`, `invalidateTag`, `clear`, and `metrics`.
 */
export function createLruTtlCache(options = {}) {
  const ctx = {
    store: new Map(),
    tagIndex: new Map(),
    stats: { hits: 0, misses: 0 },
    totalBytes: 0,
    version: 0,
    maxEntries: options.maxEntries || DEFAULT_MAX_ENTRIES,
    maxBytes: options.maxBytes || MAX_CACHE_BYTES,
    defaultTtlMs: options.defaultTtlMs || DEFAULT_TTL_MS,
    clock: options.clock || { nowMs: () => Date.now() },
  };

  return {
    get: (key) => readCachedValue(ctx, key),
    set: (key, value, opts) => writeCachedValue(ctx, key, value, opts),
    invalidateTag: (tag) => invalidateByTag(ctx, tag),
    clear: () => resetCacheState(ctx),
    version: () => ctx.version,
    metrics: () => ({
      size: ctx.store.size,
      maxEntries: ctx.maxEntries,
      bytes: ctx.totalBytes,
      maxBytes: ctx.maxBytes,
      ...ctx.stats,
    }),
  };
}
