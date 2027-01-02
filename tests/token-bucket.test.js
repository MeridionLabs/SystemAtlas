import test from 'node:test';
import assert from 'node:assert/strict';
import { createTokenBucket, takeToken } from '../src/labs/token-bucket.js';

const settings = { capacity: 3, refillPerSecond: 1 };

test('a new bucket starts full', () => {
  assert.deepEqual(createTokenBucket(settings), { ...settings, tokens: 3, updatedAtMs: 0 });
  assert.equal(createTokenBucket(settings, 250).updatedAtMs, 250);
});

test('requests match the example from the issue', () => {
  const steps = [
    [0, true, 2],
    [0, true, 1],
    [0, true, 0],
    [0, false, 0],
    [500, false, 0],
    [1000, true, 0],
    [10000, true, 2],
  ];

  let bucket = createTokenBucket(settings);
  for (const [nowMs, allowed, tokens] of steps) {
    const result = takeToken(bucket, nowMs);
    assert.equal(result.allowed, allowed, `allowed at ${nowMs} ms`);
    assert.equal(result.bucket.tokens, tokens, `tokens at ${nowMs} ms`);
    bucket = result.bucket;
  }
});

test('a long wait never fills the bucket above its capacity', () => {
  let bucket = createTokenBucket(settings);
  bucket = takeToken(bucket, 0).bucket;

  const day = 24 * 60 * 60 * 1000;
  bucket = takeToken(bucket, day).bucket;
  assert.equal(bucket.tokens, 2);

  const allowed = [1, 2, 3].map(() => {
    const result = takeToken(bucket, day);
    bucket = result.bucket;
    return result.allowed;
  });
  assert.deepEqual(allowed, [true, true, false]);
});

test('retrying every 100 ms is first allowed at exactly 1000 ms', () => {
  let { bucket } = takeToken(createTokenBucket({ capacity: 1, refillPerSecond: 1 }), 0);

  for (let nowMs = 100; nowMs < 1000; nowMs += 100) {
    const result = takeToken(bucket, nowMs);
    assert.equal(result.allowed, false, `${nowMs} ms`);
    bucket = result.bucket;
  }
  assert.equal(takeToken(bucket, 1000).allowed, true);
});

test('a refused request returns the same bucket', () => {
  const empty = Object.freeze({ ...settings, tokens: 0, updatedAtMs: 0 });
  assert.equal(takeToken(empty, 500).bucket, empty);
});

test('the bucket passed in is never changed', () => {
  const bucket = Object.freeze(createTokenBucket(settings));
  const result = takeToken(bucket, 1000);
  assert.notEqual(result.bucket, bucket);
  assert.deepEqual(bucket, { ...settings, tokens: 3, updatedAtMs: 0 });
});

test('wrong values throw a RangeError that names the field', () => {
  const names = (field) => (error) =>
    error instanceof RangeError && error.message.startsWith(field);
  const wrong = {
    capacity: [0, -1, 1.5, NaN, Infinity, '3', undefined],
    refillPerSecond: [0, -1, NaN, Infinity, '1', undefined],
  };

  for (const [field, values] of Object.entries(wrong)) {
    for (const value of values) {
      assert.throws(
        () => createTokenBucket({ ...settings, [field]: value }),
        names(field),
        `${field}: ${value}`
      );
    }
  }

  const bucket = createTokenBucket(settings, 100);
  for (const nowMs of [NaN, Infinity, '200', undefined, 99]) {
    assert.throws(() => takeToken(bucket, nowMs), names('nowMs'), `nowMs: ${nowMs}`);
  }
  assert.throws(() => createTokenBucket(settings, NaN), names('nowMs'));
});
