import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRequestRate } from '../calculators/request-rate.js';

function assertCloseTo(actual, expected, tolerance = 0.001) {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

test('calculateRequestRate calculates average and peak RPS for example inputs', () => {
  const exact = calculateRequestRate({
    dailyActiveUsers: 86400,
    requestsPerUserPerDay: 10,
    peakMultiplier: 3,
  });

  assert.equal(exact.averageRps, 10);
  assert.equal(exact.peakRps, 30);

  const decimal = calculateRequestRate({
    dailyActiveUsers: 1_000_000,
    requestsPerUserPerDay: 20,
    peakMultiplier: 5,
  });

  assertCloseTo(decimal.averageRps, 231.481481);
  assertCloseTo(decimal.peakRps, 1157.407407);
});

test('calculateRequestRate defaults peakMultiplier to 2', () => {
  const omitted = calculateRequestRate({
    dailyActiveUsers: 86400,
    requestsPerUserPerDay: 5,
  });

  assert.equal(omitted.averageRps, 5);
  assert.equal(omitted.peakRps, 10);

  const explicitUndefined = calculateRequestRate({
    dailyActiveUsers: 86400,
    requestsPerUserPerDay: 5,
    peakMultiplier: undefined,
  });

  assert.equal(explicitUndefined.averageRps, 5);
  assert.equal(explicitUndefined.peakRps, 10);
});

test('calculateRequestRate handles zero users and zero requests', () => {
  const zeroUsers = calculateRequestRate({
    dailyActiveUsers: 0,
    requestsPerUserPerDay: 20,
    peakMultiplier: 3,
  });

  assert.equal(zeroUsers.averageRps, 0);
  assert.equal(zeroUsers.peakRps, 0);

  const zeroRequests = calculateRequestRate({
    dailyActiveUsers: 1000,
    requestsPerUserPerDay: 0,
    peakMultiplier: 3,
  });

  assert.equal(zeroRequests.averageRps, 0);
  assert.equal(zeroRequests.peakRps, 0);
});

test('calculateRequestRate rejects invalid input types with parameter name', () => {
  const base = { dailyActiveUsers: 1000, requestsPerUserPerDay: 10, peakMultiplier: 2 };
  const invalidValues = ['10', null, {}, true, []];

  for (const field of ['dailyActiveUsers', 'requestsPerUserPerDay', 'peakMultiplier']) {
    for (const value of invalidValues) {
      assert.throws(
        () => calculateRequestRate({ ...base, [field]: value }),
        (error) => error instanceof RangeError && error.message.includes(field)
      );
    }
  }
});

test('calculateRequestRate rejects negative values with parameter name', () => {
  assert.throws(
    () => calculateRequestRate({ dailyActiveUsers: -1, requestsPerUserPerDay: 10 }),
    (error) => error instanceof RangeError && error.message.includes('dailyActiveUsers')
  );

  assert.throws(
    () => calculateRequestRate({ dailyActiveUsers: 100, requestsPerUserPerDay: -0.5 }),
    (error) => error instanceof RangeError && error.message.includes('requestsPerUserPerDay')
  );
});

test('calculateRequestRate rejects peakMultiplier below 1', () => {
  for (const peakMultiplier of [0.99, 0, -2]) {
    assert.throws(
      () =>
        calculateRequestRate({
          dailyActiveUsers: 100,
          requestsPerUserPerDay: 10,
          peakMultiplier,
        }),
      (error) => error instanceof RangeError && error.message.includes('peakMultiplier')
    );
  }
});

test('calculateRequestRate rejects NaN and Infinity with parameter name', () => {
  const base = { dailyActiveUsers: 1000, requestsPerUserPerDay: 10, peakMultiplier: 2 };
  const nonFiniteValues = [NaN, Infinity, -Infinity];

  for (const field of ['dailyActiveUsers', 'requestsPerUserPerDay', 'peakMultiplier']) {
    for (const value of nonFiniteValues) {
      assert.throws(
        () => calculateRequestRate({ ...base, [field]: value }),
        (error) => error instanceof RangeError && error.message.includes(field)
      );
    }
  }
});

test('calculateRequestRate rejects missing or non-object inputs', () => {
  const invalidInputs = [undefined, null, 'invalid', 123, true, []];
  for (const input of invalidInputs) {
    assert.throws(() => calculateRequestRate(input), RangeError);
  }

  assert.throws(
    () => calculateRequestRate({}),
    (error) => error instanceof RangeError && error.message.includes('dailyActiveUsers')
  );
  assert.throws(
    () => calculateRequestRate({ dailyActiveUsers: 1000 }),
    (error) => error instanceof RangeError && error.message.includes('requestsPerUserPerDay')
  );
  assert.throws(
    () => calculateRequestRate({ requestsPerUserPerDay: 10 }),
    (error) => error instanceof RangeError && error.message.includes('dailyActiveUsers')
  );
});
