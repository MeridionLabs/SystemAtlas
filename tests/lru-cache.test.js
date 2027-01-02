import test from 'node:test';
import assert from 'node:assert/strict';
import { createCache, readCache, writeCache } from '../src/labs/lru-cache.js';

const keys = (cache) => cache.entries.map((entry) => entry.key);

function fill(capacity, items) {
  return items.reduce(
    (cache, [key, value]) => writeCache(cache, key, value).cache,
    createCache(capacity)
  );
}

test('a new cache is empty', () => {
  assert.deepEqual(createCache(2), { capacity: 2, entries: [], hits: 0, misses: 0 });
});

test('steps match the example from the issue', () => {
  let cache = createCache(2);
  const write = (key, value) => {
    const result = writeCache(cache, key, value);
    cache = result.cache;
    return result.removedKey;
  };
  const read = (key) => {
    const { hit, value, cache: next } = readCache(cache, key);
    cache = next;
    return { hit, value };
  };

  assert.equal(write('a', 1), null);
  assert.deepEqual(keys(cache), ['a']);
  assert.equal(write('b', 2), null);
  assert.deepEqual(keys(cache), ['a', 'b']);
  assert.deepEqual(read('a'), { hit: true, value: 1 });
  assert.deepEqual(keys(cache), ['b', 'a']);
  assert.equal(write('c', 3), 'b');
  assert.deepEqual(keys(cache), ['a', 'c']);
  assert.deepEqual(read('b'), { hit: false, value: undefined });
  assert.deepEqual(keys(cache), ['a', 'c']);
  assert.equal(write('a', 9), null);
  assert.deepEqual(cache, {
    capacity: 2,
    entries: [
      { key: 'c', value: 3 },
      { key: 'a', value: 9 },
    ],
    hits: 1,
    misses: 1,
  });
});

test('the cache never holds more items than its capacity', () => {
  for (const capacity of [1, 3]) {
    let cache = createCache(capacity);
    for (let i = 0; i < 20; i += 1) {
      const result = writeCache(cache, i, i);
      cache = result.cache;
      assert.ok(cache.entries.length <= capacity);
      assert.equal(result.removedKey, i < capacity ? null : i - capacity);
    }
  }
});

test('reading an item protects it from being removed next', () => {
  const items = [
    ['a', 1],
    ['b', 2],
    ['c', 3],
  ];
  assert.equal(writeCache(fill(3, items), 'd', 4).removedKey, 'a');

  const { cache } = readCache(fill(3, items), 'a');
  assert.equal(writeCache(cache, 'd', 4).removedKey, 'b');
});

test('a full cache can replace a value without removing anything', () => {
  const full = fill(2, [
    ['a', 1],
    ['b', 2],
  ]);
  const { removedKey, cache } = writeCache(full, 'a', 5);
  assert.equal(removedKey, null);
  assert.deepEqual(keys(cache), ['b', 'a']);
  assert.equal(readCache(cache, 'a').value, 5);
});

test('empty values still count as a hit', () => {
  for (const value of [0, '', undefined, null, false]) {
    const result = readCache(fill(1, [['a', value]]), 'a');
    assert.equal(result.hit, true, String(value));
    assert.equal(result.value, value);
    assert.equal(result.cache.hits, 1);
    assert.equal(result.cache.misses, 0);
  }
});

test('the cache passed in is never changed', () => {
  const cache = fill(2, [
    ['a', 1],
    ['b', 2],
  ]);
  cache.entries.forEach(Object.freeze);
  Object.freeze(cache.entries);
  Object.freeze(cache);
  const before = structuredClone(cache);

  const results = [
    readCache(cache, 'a'),
    readCache(cache, 'missing'),
    writeCache(cache, 'a', 9),
    writeCache(cache, 'c', 3),
  ];
  for (const result of results) {
    assert.notEqual(result.cache, cache);
    assert.notEqual(result.cache.entries, cache.entries);
  }
  assert.deepEqual(cache, before);
});

test('a wrong capacity throws a RangeError', () => {
  for (const capacity of [0, -1, 1.5, NaN, Infinity, '2', undefined]) {
    assert.throws(
      () => createCache(capacity),
      (error) => error instanceof RangeError && error.message.startsWith('capacity'),
      String(capacity)
    );
  }
});
