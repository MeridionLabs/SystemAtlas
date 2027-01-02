import test from 'node:test';
import assert from 'node:assert/strict';
import { getRetryDelays, simulateRetries } from '../src/labs/retry-backoff.js';

const settings = { retries: 5, baseMs: 100, maxMs: 1000 };

test('delays double and stop at maxMs', () => {
  assert.deepEqual(getRetryDelays(settings), [100, 200, 400, 800, 1000]);
});

test('jitter is applied after the maxMs limit', () => {
  const delays = getRetryDelays({ ...settings, random: () => 0.5 });
  assert.deepEqual(delays, [50, 100, 200, 400, 500]);
});

test('random is called once for each delay', () => {
  let calls = 0;
  const random = () => {
    calls += 1;
    return 1;
  };

  getRetryDelays({ ...settings, random });
  assert.equal(calls, 5);

  calls = 0;
  simulateRetries({ ...settings, failures: 2, random });
  assert.equal(calls, 5);
});

test('results match the examples from the issue', () => {
  const examples = [
    [0, { succeeded: true, attempts: 1, waitedMs: 0 }],
    [2, { succeeded: true, attempts: 3, waitedMs: 300 }],
    [5, { succeeded: true, attempts: 6, waitedMs: 2500 }],
    [6, { succeeded: false, attempts: 6, waitedMs: 2500 }],
  ];

  for (const [failures, expected] of examples) {
    assert.deepEqual(simulateRetries({ ...settings, failures }), expected);
  }
});

test('waitedMs includes jitter', () => {
  const result = simulateRetries({ ...settings, failures: 2, random: () => 0.5 });
  assert.equal(result.waitedMs, 150);
});

test('zero retries gives no delays and one attempt', () => {
  const none = { ...settings, retries: 0 };
  assert.deepEqual(getRetryDelays(none), []);
  assert.deepEqual(simulateRetries({ ...none, failures: 1 }), {
    succeeded: false,
    attempts: 1,
    waitedMs: 0,
  });
});

test('delays stay finite with 2000 retries', () => {
  const delays = getRetryDelays({ ...settings, retries: 2000 });
  assert.equal(delays.length, 2000);
  assert.ok(delays.every((delay) => Number.isFinite(delay) && delay <= 1000));
});

test('wrong values throw a RangeError that names the field', () => {
  const wrong = {
    retries: [-1, 1.5, NaN, undefined],
    failures: [-1, 1.5, NaN, undefined],
    baseMs: [0, -1, Infinity, NaN],
    maxMs: [99, Infinity, NaN, undefined],
  };

  for (const [field, values] of Object.entries(wrong)) {
    for (const value of values) {
      assert.throws(
        () => simulateRetries({ ...settings, failures: 1, [field]: value }),
        (error) => error instanceof RangeError && error.message.startsWith(field),
        `${field}: ${value}`
      );
    }
  }
});
