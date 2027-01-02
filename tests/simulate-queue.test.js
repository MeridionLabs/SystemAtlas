import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateQueue } from '../src/sim/queue.js';
import { createRandom, scheduleRequests, simulateQueue } from '../src/sim/simulate-queue.js';

test('scheduleRequests matches the 1-server and 2-server example without mutating input', () => {
  const requests = [
    { arrivesAtMs: 0, serviceMs: 100 },
    { arrivesAtMs: 50, serviceMs: 100 },
    { arrivesAtMs: 60, serviceMs: 100 },
  ];
  const snapshot = structuredClone(requests);

  const oneServer = scheduleRequests(requests, 1);
  assert.deepEqual(oneServer, [
    { server: 0, startsAtMs: 0, finishesAtMs: 100, waitMs: 0 },
    { server: 0, startsAtMs: 100, finishesAtMs: 200, waitMs: 50 },
    { server: 0, startsAtMs: 200, finishesAtMs: 300, waitMs: 140 },
  ]);

  const twoServers = scheduleRequests(requests, 2);
  assert.deepEqual(twoServers, [
    { server: 0, startsAtMs: 0, finishesAtMs: 100, waitMs: 0 },
    { server: 1, startsAtMs: 50, finishesAtMs: 150, waitMs: 0 },
    { server: 0, startsAtMs: 100, finishesAtMs: 200, waitMs: 40 },
  ]);

  assert.deepEqual(requests, snapshot);
});

test('scheduleRequests breaks free-time ties using the lowest server index', () => {
  const requests = [
    { arrivesAtMs: 0, serviceMs: 50 },
    { arrivesAtMs: 0, serviceMs: 50 },
    { arrivesAtMs: 0, serviceMs: 50 },
    { arrivesAtMs: 10, serviceMs: 20 },
  ];
  const result = scheduleRequests(requests, 3);
  assert.deepEqual(
    result.map((entry) => entry.server),
    [0, 1, 2, 0]
  );
});

test('createRandom produces deterministic values in [0, 1)', () => {
  const a = createRandom(42);
  const b = createRandom(42);
  for (let i = 0; i < 100; i += 1) {
    const valueA = a();
    const valueB = b();
    assert.equal(valueA, valueB);
    assert.ok(valueA >= 0 && valueA < 1);
  }
});

test('simulateQueue agrees with calculateQueue within 5% over 200,000 requests and finishes fast', () => {
  const cases = [
    { arrivalRps: 80, capacityRps: 100, servers: 1, seed: 101 },
    { arrivalRps: 50, capacityRps: 100, servers: 1, seed: 202 },
    { arrivalRps: 160, capacityRps: 100, servers: 2, seed: 303 },
  ];

  for (const { arrivalRps, capacityRps, servers, seed } of cases) {
    const start = performance.now();
    const sim = simulateQueue({
      arrivalRps,
      capacityRps,
      servers,
      requests: 200000,
      random: createRandom(seed),
    });
    const elapsedMs = performance.now() - start;
    const expected = calculateQueue({ arrivalRps, capacityRps, servers }).averageWaitMs;
    const relativeError = Math.abs(sim.averageWaitMs - expected) / expected;

    assert.ok(
      relativeError <= 0.05,
      `expected within 5% of ${expected}, got ${sim.averageWaitMs} (err=${relativeError})`
    );
    assert.ok(sim.medianWaitMs <= sim.p95WaitMs);
    assert.ok(sim.p95WaitMs <= sim.p99WaitMs);
    assert.ok(elapsedMs < 2000, `simulation took ${elapsedMs}ms (> 2000ms)`);
  }
});

test('simulateQueue is deterministic for the same seed and inputs', () => {
  const options = { arrivalRps: 60, capacityRps: 100, servers: 2, requests: 5000 };
  const first = simulateQueue({ ...options, random: createRandom(999) });
  const second = simulateQueue({ ...options, random: createRandom(999) });
  assert.deepEqual(first, second);
});

test('invalid inputs throw RangeError naming the offending field', () => {
  const random = createRandom(1);
  assert.throws(() => scheduleRequests([], 0), /servers/);
  assert.throws(() => scheduleRequests([], 1.5), /servers/);
  assert.throws(
    () => simulateQueue({ arrivalRps: 0, capacityRps: 10, requests: 10, random }),
    /arrivalRps/
  );
  assert.throws(
    () => simulateQueue({ arrivalRps: Infinity, capacityRps: 10, requests: 10, random }),
    /arrivalRps/
  );
  assert.throws(
    () => simulateQueue({ arrivalRps: 5, capacityRps: -1, requests: 10, random }),
    /capacityRps/
  );
  assert.throws(
    () => simulateQueue({ arrivalRps: 5, capacityRps: 10, servers: 0, requests: 10, random }),
    /servers/
  );
  assert.throws(
    () => simulateQueue({ arrivalRps: 5, capacityRps: 10, servers: 1, requests: 0, random }),
    /requests/
  );
  assert.throws(
    () => simulateQueue({ arrivalRps: 5, capacityRps: 10, servers: 1, requests: 2.2, random }),
    /requests/
  );
});
