import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCacheSize } from '../calculators/cache-size.js';

const valid = {
  uniqueItemsPerDay: 10000000,
  itemSizeKB: 10,
};

test('calculates cache size using the default 20 percent', () => {
  assert.deepEqual(calculateCacheSize(valid), {
    hotItems: 2000000,
    cacheSizeGB: 20,
  });
});

test('accepts a custom hot data percentage', () => {
  assert.deepEqual(calculateCacheSize({ ...valid, hotDataPercent: 50 }), {
    hotItems: 5000000,
    cacheSizeGB: 50,
  });
});

test('accepts percentage boundaries', () => {
  assert.deepEqual(calculateCacheSize({ ...valid, hotDataPercent: 0 }), {
    hotItems: 0,
    cacheSizeGB: 0,
  });

  assert.deepEqual(calculateCacheSize({ ...valid, hotDataPercent: 100 }), {
    hotItems: 10000000,
    cacheSizeGB: 100,
  });
});

test('returns zero for zero items', () => {
  assert.deepEqual(calculateCacheSize({ ...valid, uniqueItemsPerDay: 0 }), {
    hotItems: 0,
    cacheSizeGB: 0,
  });
});

test('accepts zero item size', () => {
  assert.deepEqual(calculateCacheSize({ ...valid, itemSizeKB: 0 }), {
    hotItems: 2000000,
    cacheSizeGB: 0,
  });
});

test('preserves fractional results without rounding', () => {
  assert.deepEqual(
    calculateCacheSize({
      uniqueItemsPerDay: 5,
      itemSizeKB: 2.5,
      hotDataPercent: 25,
    }),
    { hotItems: 1.25, cacheSizeGB: 0.000003125 }
  );
});

for (const name of Object.keys(valid)) {
  test(`rejects missing ${name}`, () => {
    const inputs = { ...valid };
    delete inputs[name];

    assert.throws(() => calculateCacheSize(inputs), {
      name: 'RangeError',
      message: new RegExp(name),
    });
  });

  test(`rejects invalid ${name}`, () => {
    for (const value of [-1, NaN, Infinity, -Infinity, '2', null, undefined, true, {}]) {
      assert.throws(() => calculateCacheSize({ ...valid, [name]: value }), {
        name: 'RangeError',
        message: new RegExp(name),
      });
    }
  });
}

test('rejects invalid hot data percentages', () => {
  for (const value of [-1, 101, NaN, Infinity, -Infinity, '20', null, true, {}]) {
    assert.throws(() => calculateCacheSize({ ...valid, hotDataPercent: value }), {
      name: 'RangeError',
      message: /hotDataPercent/,
    });
  }
});
