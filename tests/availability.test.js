import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDowntime, calculateCombinedAvailability } from '../calculators/availability.js';

function assertCloseTo(actual, expected, tolerance = 0.001) {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

test('calculateDowntime calculates downtime for 99.9%', () => {
  const result = calculateDowntime(99.9);

  assertCloseTo(result.minutesPerDay, 1.44);
  assertCloseTo(result.minutesPerMonth, 43.2);
  assertCloseTo(result.hoursPerYear, 8.76);
});

test('calculateDowntime returns zero downtime for 100%', () => {
  const result = calculateDowntime(100);

  assert.equal(result.minutesPerDay, 0);
  assert.equal(result.minutesPerMonth, 0);
  assert.equal(result.hoursPerYear, 0);
});

test('calculateCombinedAvailability combines two services', () => {
  assertCloseTo(calculateCombinedAvailability([99.9, 99.9]), 99.8001);
  assertCloseTo(calculateCombinedAvailability([99, 99.5]), 98.505);
});

test('calculateCombinedAvailability combines three or more services', () => {
  assertCloseTo(calculateCombinedAvailability([99.9, 99.5, 99.95]), 99.35079975);
});

test('calculateCombinedAvailability rejects empty arrays', () => {
  assert.throws(() => calculateCombinedAvailability([]), RangeError);
});

test('calculateDowntime rejects invalid input types', () => {
  const invalidValues = ['99.9', null, undefined, {}, true, []];
  for (const value of invalidValues) {
    assert.throws(() => calculateDowntime(value), RangeError);
  }
});

test('calculateCombinedAvailability rejects invalid input types', () => {
  const invalidArrays = [99.9, '99.9', null, undefined, {}];
  for (const value of invalidArrays) {
    assert.throws(() => calculateCombinedAvailability(value), RangeError);
  }

  const invalidElements = [[99.9, '99.5'], [99.9, null], [undefined], [true]];
  for (const values of invalidElements) {
    assert.throws(() => calculateCombinedAvailability(values), RangeError);
  }
});

test('calculators reject negative percentages', () => {
  assert.throws(() => calculateDowntime(-0.1), RangeError);
  assert.throws(() => calculateDowntime(-50), RangeError);
  assert.throws(() => calculateCombinedAvailability([99.9, -1]), RangeError);
});

test('calculators reject percentages greater than 100', () => {
  assert.throws(() => calculateDowntime(100.1), RangeError);
  assert.throws(() => calculateDowntime(150), RangeError);
  assert.throws(() => calculateCombinedAvailability([99.9, 101]), RangeError);
});

test('calculators reject NaN and Infinity', () => {
  const nonFiniteValues = [NaN, Infinity, -Infinity];
  for (const value of nonFiniteValues) {
    assert.throws(() => calculateDowntime(value), RangeError);
    assert.throws(() => calculateCombinedAvailability([99.9, value]), RangeError);
  }
});
