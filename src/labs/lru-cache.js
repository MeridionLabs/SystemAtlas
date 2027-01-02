/**
 * Create an empty cache. `entries` goes from least to most recently used.
 * @param {number} capacity
 * @returns {{ capacity: number, entries: Array<{ key: unknown, value: unknown }>, hits: number, misses: number }}
 */
export function createCache(capacity) {
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new RangeError('capacity must be a whole number of 1 or more.');
  }

  return { capacity, entries: [], hits: 0, misses: 0 };
}

/**
 * Read a key. A hit makes it the most recently used item.
 * Returns a new cache and does not mutate the input cache.
 * @param {ReturnType<typeof createCache>} cache
 * @param {unknown} key
 * @returns {{ hit: boolean, value: unknown, cache: ReturnType<typeof createCache> }}
 */
export function readCache(cache, key) {
  const found = cache.entries.find((entry) => entry.key === key);
  if (!found) {
    return {
      hit: false,
      value: undefined,
      cache: { ...cache, entries: [...cache.entries], misses: cache.misses + 1 },
    };
  }

  const others = cache.entries.filter((entry) => entry !== found);
  return {
    hit: true,
    value: found.value,
    cache: { ...cache, entries: [...others, found], hits: cache.hits + 1 },
  };
}

/**
 * Write a key and make it the most recently used item. When a new key does not
 * fit, the least recently used item is removed.
 * Returns a new cache and does not mutate the input cache.
 * @param {ReturnType<typeof createCache>} cache
 * @param {unknown} key
 * @param {unknown} value
 * @returns {{ removedKey: unknown, cache: ReturnType<typeof createCache> }}
 */
export function writeCache(cache, key, value) {
  const entries = cache.entries.filter((entry) => entry.key !== key);
  const removed = entries.length >= cache.capacity ? entries.shift() : null;
  entries.push({ key, value });

  return { removedKey: removed ? removed.key : null, cache: { ...cache, entries } };
}
