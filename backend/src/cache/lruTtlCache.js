/**
 * @file Bounded LRU + TTL cache with tag-based invalidation and hit/miss telemetry.
 * @description Accelerates hot read endpoints (`GET /api/listings`, `GET /api/stats`) with O(1) lookups.
 * @module @necxchange/backend/cache/lruTtlCache
 */

const DEFAULT_MAX_ENTRIES = 256;
const DEFAULT_TTL_MS = 30000;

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

function removeEntry(store, tagIndex, key) {
  const existing = store.get(key);
  if (!existing) {
    return;
  }
  store.delete(key);
  unlinkKeyFromTags(tagIndex, key, existing);
}

function evictOldestIfFull(store, tagIndex, maxEntries) {
  while (store.size >= maxEntries) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    removeEntry(store, tagIndex, oldestKey);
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
      removeEntry(ctx.store, ctx.tagIndex, key);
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
  removeEntry(ctx.store, ctx.tagIndex, key);
  evictOldestIfFull(ctx.store, ctx.tagIndex, ctx.maxEntries);
  ctx.store.set(key, { value, expiresAtMs: ctx.clock.nowMs() + ttlMs, tags });
  attachTags(ctx.tagIndex, key, tags);
}

function invalidateByTag(ctx, tag) {
  const bucket = ctx.tagIndex.get(tag);
  if (!bucket) {
    return 0;
  }
  const keys = Array.from(bucket);
  for (const key of keys) {
    removeEntry(ctx.store, ctx.tagIndex, key);
  }
  return keys.length;
}

/**
 * Create a bounded LRU + TTL cache backed by JavaScript `Map` insertion order.
 *
 * @param {{ maxEntries?: number, defaultTtlMs?: number, clock?: { nowMs: () => number } }} [options] - Cache bounds.
 * @returns {object} Cache controller with `get`, `set`, `invalidateTag`, `clear`, and `metrics`.
 */
export function createLruTtlCache(options = {}) {
  const ctx = {
    store: new Map(),
    tagIndex: new Map(),
    stats: { hits: 0, misses: 0 },
    maxEntries: options.maxEntries || DEFAULT_MAX_ENTRIES,
    defaultTtlMs: options.defaultTtlMs || DEFAULT_TTL_MS,
    clock: options.clock || { nowMs: () => Date.now() },
  };

  return {
    get: (key) => readCachedValue(ctx, key),
    set: (key, value, opts) => writeCachedValue(ctx, key, value, opts),
    invalidateTag: (tag) => invalidateByTag(ctx, tag),
    clear: () => {
      ctx.store.clear();
      ctx.tagIndex.clear();
    },
    metrics: () => ({ size: ctx.store.size, maxEntries: ctx.maxEntries, ...ctx.stats }),
  };
}
