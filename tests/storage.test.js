import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStorage } from '../calculators/storage.js';

const valid = {
  itemsPerDay: 1000000,
  itemSizeKB: 5,
  retentionDays: 365,
};

test('calculates daily and replicated total storage in GB', () => {
  assert.deepEqual(calculateStorage({ ...valid, replicationFactor: 3 }), {
    dailyGB: 5,
    totalGB: 5475,
  });
});

test('defaults to one copy', () => {
  assert.deepEqual(calculateStorage(valid), {
    dailyGB: 5,
    totalGB: 1825,
  });
});

test('returns zero storage for zero items or zero item size', () => {
  for (const field of ['itemsPerDay', 'itemSizeKB']) {
    assert.deepEqual(calculateStorage({ ...valid, [field]: 0 }), { dailyGB: 0, totalGB: 0 });
  }
});

test('zero retention affects total storage but not daily storage', () => {
  assert.deepEqual(calculateStorage({ ...valid, retentionDays: 0 }), { dailyGB: 5, totalGB: 0 });
});

test('preserves fractional results without rounding', () => {
  assert.deepEqual(
    calculateStorage({
      itemsPerDay: 1,
      itemSizeKB: 1.5,
      retentionDays: 2,
      replicationFactor: 2,
    }),
    { dailyGB: 0.0000015, totalGB: 0.000006 }
  );
});

for (const name of Object.keys(valid)) {
  test(`rejects missing ${name}`, () => {
    const inputs = { ...valid };
    delete inputs[name];

    assert.throws(() => calculateStorage(inputs), {
      name: 'RangeError',
      message: new RegExp(name),
    });
  });

  test(`rejects invalid ${name} values`, () => {
    for (const value of [-1, NaN, Infinity, -Infinity, '2', null, undefined, true, {}]) {
      assert.throws(() => calculateStorage({ ...valid, [name]: value }), {
        name: 'RangeError',
        message: new RegExp(name),
      });
    }
  });
}

test('rejects invalid replication factors', () => {
  for (const replicationFactor of [0, -1, 1.5, NaN, Infinity, -Infinity, '2', null, true, {}]) {
    assert.throws(() => calculateStorage({ ...valid, replicationFactor }), {
      name: 'RangeError',
      message: /replicationFactor/,
    });
  }
});
