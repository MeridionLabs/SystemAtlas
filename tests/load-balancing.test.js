import test from 'node:test';
import assert from 'node:assert/strict';
import { roundRobin, weightedRoundRobin, leastConnections } from '../src/labs/load-balancing.js';

const exampleServers = [
  { id: 'app-1', healthy: true, activeConnections: 5, weight: 3 },
  { id: 'app-2', healthy: true, activeConnections: 2, weight: 1 },
  { id: 'app-3', healthy: false, activeConnections: 0, weight: 1 },
];

test('roundRobin matches the issue example for requests 0 to 5', () => {
  const results = [0, 1, 2, 3, 4, 5].map((n) => roundRobin(exampleServers, n));
  assert.deepEqual(results, ['app-1', 'app-2', 'app-1', 'app-2', 'app-1', 'app-2']);
});

test('weightedRoundRobin matches the issue example for requests 0 to 5', () => {
  const results = [0, 1, 2, 3, 4, 5].map((n) => weightedRoundRobin(exampleServers, n));
  assert.deepEqual(results, ['app-1', 'app-1', 'app-1', 'app-2', 'app-1', 'app-1']);
});

test('leastConnections matches the issue example and ignores unhealthy servers', () => {
  assert.equal(leastConnections(exampleServers), 'app-2');
});

test('all three functions return null for an empty list', () => {
  assert.equal(roundRobin([], 0), null);
  assert.equal(weightedRoundRobin([], 0), null);
  assert.equal(leastConnections([]), null);
});

test('all three functions return null when every server is unhealthy', () => {
  const allDown = [
    { id: 'app-1', healthy: false, activeConnections: 0, weight: 2 },
    { id: 'app-2', healthy: false, activeConnections: 1, weight: 1 },
  ];
  assert.equal(roundRobin(allDown, 0), null);
  assert.equal(weightedRoundRobin(allDown, 0), null);
  assert.equal(leastConnections(allDown), null);
});

test('leastConnections chooses the first server on a tie', () => {
  const tied = [
    { id: 'app-1', healthy: true, activeConnections: 4, weight: 1 },
    { id: 'app-2', healthy: true, activeConnections: 2, weight: 1 },
    { id: 'app-3', healthy: true, activeConnections: 2, weight: 5 },
  ];
  assert.equal(leastConnections(tied), 'app-2');
});

test('roundRobin and weightedRoundRobin are deterministic with no hidden state', () => {
  assert.equal(roundRobin(exampleServers, 3), 'app-2');
  assert.equal(roundRobin(exampleServers, 3), 'app-2');
  assert.equal(weightedRoundRobin(exampleServers, 3), 'app-2');
  assert.equal(weightedRoundRobin(exampleServers, 3), 'app-2');
});

test('unhealthy servers with invalid weights are ignored by weightedRoundRobin', () => {
  const servers = [
    { id: 'app-1', healthy: true, activeConnections: 1, weight: 2 },
    { id: 'app-2', healthy: false, activeConnections: 0, weight: 0 },
  ];
  assert.equal(weightedRoundRobin(servers, 0), 'app-1');
  assert.equal(weightedRoundRobin(servers, 1), 'app-1');
});

test('none of the functions mutate the servers list', () => {
  const servers = exampleServers.map((s) => ({ ...s }));
  const snapshot = structuredClone(servers);

  roundRobin(servers, 2);
  weightedRoundRobin(servers, 3);
  leastConnections(servers);

  assert.deepEqual(servers, snapshot);
});

test('invalid requestNumber throws a RangeError naming requestNumber', () => {
  const invalidValues = [-1, 1.5, NaN, Infinity, -Infinity, '0', null, undefined];
  for (const value of invalidValues) {
    assert.throws(
      () => roundRobin(exampleServers, value),
      { name: 'RangeError', message: /^requestNumber / },
      `roundRobin requestNumber: ${String(value)}`
    );
    assert.throws(
      () => weightedRoundRobin(exampleServers, value),
      { name: 'RangeError', message: /^requestNumber / },
      `weightedRoundRobin requestNumber: ${String(value)}`
    );
  }
});

test('invalid healthy server weight throws a RangeError naming weight in weightedRoundRobin', () => {
  const invalidWeights = [0, -2, 1.5, NaN, Infinity, '3', null, undefined];
  for (const weight of invalidWeights) {
    const servers = [{ id: 'app-1', healthy: true, activeConnections: 1, weight }];
    assert.throws(
      () => weightedRoundRobin(servers, 0),
      { name: 'RangeError', message: /^weight / },
      `weight: ${String(weight)}`
    );
  }
});
