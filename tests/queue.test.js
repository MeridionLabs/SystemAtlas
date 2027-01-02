import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQueue } from '../src/sim/queue.js';

function assertClose(actual, expected, name, tolerance = 0.001) {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    `${name}: expected about ${expected}, got ${actual}`
  );
}

const examples = [
  {
    input: { arrivalRps: 80, capacityRps: 100, servers: 1 },
    expected: { utilization: 0.8, averageWaitMs: 40, averageTimeMs: 50 },
  },
  {
    input: { arrivalRps: 95, capacityRps: 100, servers: 1 },
    expected: { utilization: 0.95, averageWaitMs: 190, averageTimeMs: 200 },
  },
  {
    input: { arrivalRps: 150, capacityRps: 100, servers: 2 },
    expected: { utilization: 0.75, averageWaitMs: 12.857, averageTimeMs: 22.857 },
  },
];

for (const { input, expected } of examples) {
  const { arrivalRps, capacityRps, servers } = input;

  test(`${arrivalRps} rps on ${servers} x ${capacityRps} rps matches the M/M/c formula`, () => {
    const result = calculateQueue(input);

    assert.deepEqual(Object.keys(result).sort(), Object.keys(expected).sort());
    for (const [name, value] of Object.entries(expected)) {
      assertClose(result[name], value, name);
    }
  });
}

test('servers defaults to 1', () => {
  assert.deepEqual(
    calculateQueue({ arrivalRps: 80, capacityRps: 100 }),
    calculateQueue({ arrivalRps: 80, capacityRps: 100, servers: 1 })
  );
});

test('zero arrivals have no wait', () => {
  for (const servers of [1, 3]) {
    assert.deepEqual(calculateQueue({ arrivalRps: 0, capacityRps: 100, servers }), {
      utilization: 0,
      averageWaitMs: 0,
      averageTimeMs: 10,
    });
  }
});

test('full servers have an infinite wait', () => {
  assert.deepEqual(calculateQueue({ arrivalRps: 100, capacityRps: 100 }), {
    utilization: 1,
    averageWaitMs: Infinity,
    averageTimeMs: Infinity,
  });
});

test('overloaded servers return the real utilization and an infinite wait', () => {
  assert.deepEqual(calculateQueue({ arrivalRps: 300, capacityRps: 100, servers: 2 }), {
    utilization: 1.5,
    averageWaitMs: Infinity,
    averageTimeMs: Infinity,
  });
});

test('full servers have an infinite wait when decimals round utilization below 1', () => {
  const result = calculateQueue({ arrivalRps: 1.17, capacityRps: 0.39, servers: 3 });

  assertClose(result.utilization, 1, 'utilization');
  assert.equal(result.averageWaitMs, Infinity);
  assert.equal(result.averageTimeMs, Infinity);
});

test('1,000 servers return a finite wait', () => {
  const result = calculateQueue({ arrivalRps: 99_000, capacityRps: 100, servers: 1000 });

  // Expected wait calculated separately with exact fractions.
  assertClose(result.utilization, 0.99, 'utilization');
  assertClose(result.averageWaitMs, 0.659, 'averageWaitMs');
  assertClose(result.averageTimeMs, 10.659, 'averageTimeMs');
});

test('results are not rounded', () => {
  const result = calculateQueue({ arrivalRps: 150, capacityRps: 100, servers: 2 });

  // The exact wait is 90 / 7 ms.
  assertClose(result.averageWaitMs, 90 / 7, 'averageWaitMs', 1e-9);
  assertClose(result.averageTimeMs, 90 / 7 + 10, 'averageTimeMs', 1e-9);
});

const validInput = { arrivalRps: 80, capacityRps: 100, servers: 2 };
const wrongInputs = {
  arrivalRps: [-1, NaN, Infinity, '80', null, undefined],
  capacityRps: [0, -1, NaN, Infinity, '100', null, undefined],
  servers: [0, -1, 1.5, NaN, Infinity, '2', null],
};

for (const [name, values] of Object.entries(wrongInputs)) {
  test(`wrong ${name} throws a RangeError that names it`, () => {
    for (const value of values) {
      assert.throws(
        () => calculateQueue({ ...validInput, [name]: value }),
        { name: 'RangeError', message: new RegExp(`^${name} `) },
        `${name}: ${String(value)} (${typeof value})`
      );
    }
  });
}
