import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBandwidth } from '../calculators/bandwidth.js';

const valid = {
  requestsPerSecond: 500,
  requestSizeKB: 2,
  responseSizeKB: 50,
};

test('calculates incoming and outgoing bandwidth in Mbps', () => {
  assert.deepEqual(calculateBandwidth(valid), {
    incomingMbps: 8,
    outgoingMbps: 200,
  });
});

test('returns zero bandwidth for zero requests', () => {
  assert.deepEqual(calculateBandwidth({ ...valid, requestsPerSecond: 0 }), {
    incomingMbps: 0,
    outgoingMbps: 0,
  });
});

test('accepts zero request and response sizes', () => {
  assert.deepEqual(
    calculateBandwidth({
      ...valid,
      requestSizeKB: 0,
      responseSizeKB: 0,
    }),
    { incomingMbps: 0, outgoingMbps: 0 }
  );
});

test('preserves fractional results without rounding', () => {
  assert.deepEqual(
    calculateBandwidth({
      requestsPerSecond: 1,
      requestSizeKB: 0.125,
      responseSizeKB: 0.0625,
    }),
    { incomingMbps: 0.001, outgoingMbps: 0.0005 }
  );
});

for (const name of Object.keys(valid)) {
  test(`rejects missing ${name}`, () => {
    const inputs = { ...valid };
    delete inputs[name];

    assert.throws(() => calculateBandwidth(inputs), {
      name: 'RangeError',
      message: new RegExp(name),
    });
  });

  test(`rejects invalid ${name} values`, () => {
    for (const value of [-1, NaN, Infinity, -Infinity, '2', null, undefined, true, {}]) {
      assert.throws(() => calculateBandwidth({ ...valid, [name]: value }), {
        name: 'RangeError',
        message: new RegExp(name),
      });
    }
  });
}
