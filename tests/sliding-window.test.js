import test from 'node:test';
import assert from 'node:assert/strict';
import { checkRequest, createSlidingWindow } from '../src/labs/sliding-window.js';

const settings = { limit: 3, windowMs: 1000 };

test('a new window remembers no requests', () => {
  assert.deepEqual(createSlidingWindow(settings), { ...settings, allowedAtMs: [] });
});

test('requests match the example from the issue', () => {
  const steps = [
    [0, true, [0]],
    [200, true, [0, 200]],
    [400, true, [0, 200, 400]],
    [600, false, [0, 200, 400]],
    [999, false, [0, 200, 400]],
    [1000, true, [200, 400, 1000]],
    [1100, false, [200, 400, 1000]],
    [1200, true, [400, 1000, 1200]],
  ];

  let window = createSlidingWindow(settings);
  for (const [nowMs, allowed, allowedAtMs] of steps) {
    const result = checkRequest(window, nowMs);
    assert.equal(result.allowed, allowed, `allowed at ${nowMs} ms`);
    assert.deepEqual(result.window.allowedAtMs, allowedAtMs, `times at ${nowMs} ms`);
    window = result.window;
  }
});

test('the list of times never gets longer than the limit', () => {
  let window = createSlidingWindow(settings);
  for (let nowMs = 0; nowMs <= 20000; nowMs += 50) {
    window = checkRequest(window, nowMs).window;
    assert.ok(window.allowedAtMs.length <= settings.limit, `${nowMs} ms`);
  }
});

test('requests at the same time count separately', () => {
  let window = createSlidingWindow(settings);
  const allowed = [1, 2, 3, 4].map(() => {
    const result = checkRequest(window, 5);
    window = result.window;
    return result.allowed;
  });
  assert.deepEqual(allowed, [true, true, true, false]);
  assert.deepEqual(window.allowedAtMs, [5, 5, 5]);
});

test('refused requests are not remembered and do not delay the next one', () => {
  let { window } = checkRequest(createSlidingWindow({ limit: 1, windowMs: 1000 }), 0);
  for (let nowMs = 100; nowMs < 1000; nowMs += 100) {
    const result = checkRequest(window, nowMs);
    assert.equal(result.allowed, false, `${nowMs} ms`);
    window = result.window;
  }
  assert.deepEqual(window.allowedAtMs, [0]);
  assert.equal(checkRequest(window, 1000).allowed, true);
});

test('old times are removed after a long wait', () => {
  let window = createSlidingWindow(settings);
  for (const nowMs of [0, 1, 2]) {
    window = checkRequest(window, nowMs).window;
  }
  assert.deepEqual(checkRequest(window, 60000).window.allowedAtMs, [60000]);
});

test('the window passed in is never changed', () => {
  const full = Object.freeze({ ...settings, allowedAtMs: Object.freeze([0, 200, 400]) });
  for (const nowMs of [600, 1000]) {
    const result = checkRequest(full, nowMs);
    assert.notEqual(result.window, full);
    assert.notEqual(result.window.allowedAtMs, full.allowedAtMs);
  }
  assert.deepEqual(full.allowedAtMs, [0, 200, 400]);
});

test('wrong values throw a RangeError that names the field', () => {
  const names = (field) => (error) =>
    error instanceof RangeError && error.message.startsWith(field);
  const wrong = {
    limit: [0, -1, 1.5, NaN, Infinity, '3', undefined],
    windowMs: [0, -1, NaN, Infinity, '1000', undefined],
  };

  for (const [field, values] of Object.entries(wrong)) {
    for (const value of values) {
      assert.throws(
        () => createSlidingWindow({ ...settings, [field]: value }),
        names(field),
        `${field}: ${value}`
      );
    }
  }

  const { window } = checkRequest(createSlidingWindow(settings), 100);
  for (const nowMs of [NaN, Infinity, '200', undefined, 99]) {
    assert.throws(() => checkRequest(window, nowMs), names('nowMs'), `nowMs: ${nowMs}`);
  }
});
