import test from 'node:test';
import assert from 'node:assert/strict';
import { findSinglePointsOfFailure } from '../src/sim/single-points-of-failure.js';

function buildExampleArchitecture() {
  return {
    components: [
      { id: 'client', type: 'client', name: 'Client' },
      { id: 'load-balancer', type: 'load-balancer', name: 'Load Balancer' },
      { id: 'app-1', type: 'app-server', name: 'App 1' },
      { id: 'app-2', type: 'app-server', name: 'App 2' },
      { id: 'database', type: 'database', name: 'Database' },
    ],
    connections: [
      { from: 'client', to: 'load-balancer' },
      { from: 'load-balancer', to: 'app-1' },
      { from: 'load-balancer', to: 'app-2' },
      { from: 'app-1', to: 'database' },
      { from: 'app-2', to: 'database' },
    ],
  };
}

test('returns exact result for the issue example architecture', () => {
  const architecture = buildExampleArchitecture();
  const result = findSinglePointsOfFailure(architecture);

  assert.deepEqual(result, [
    {
      id: 'load-balancer',
      cutOff: ['app-1', 'app-2', 'database'],
      onlyOfType: true,
    },
    { id: 'database', cutOff: [], onlyOfType: true },
  ]);
});

test('removing database single point of failure with a second database leaves only load-balancer', () => {
  const architecture = buildExampleArchitecture();
  architecture.components.push({
    id: 'database-2',
    type: 'database',
    name: 'Database 2',
  });
  architecture.connections.push(
    { from: 'app-1', to: 'database-2' },
    { from: 'app-2', to: 'database-2' }
  );

  const result = findSinglePointsOfFailure(architecture);
  assert.deepEqual(result, [
    {
      id: 'load-balancer',
      cutOff: ['app-1', 'app-2', 'database', 'database-2'],
      onlyOfType: true,
    },
  ]);
});

test('inline cache cutting off db is reported with onlyOfType false', () => {
  const architecture = {
    components: [
      { id: 'client', type: 'client', name: 'Client' },
      { id: 'app-1', type: 'app-server', name: 'App 1' },
      { id: 'cache', type: 'cache', name: 'Cache' },
      { id: 'db', type: 'database', name: 'Database' },
    ],
    connections: [
      { from: 'client', to: 'app-1' },
      { from: 'app-1', to: 'cache' },
      { from: 'cache', to: 'db' },
    ],
  };

  const result = findSinglePointsOfFailure(architecture);
  assert.deepEqual(result, [
    { id: 'app-1', cutOff: ['cache', 'db'], onlyOfType: true },
    { id: 'cache', cutOff: ['db'], onlyOfType: false },
    { id: 'db', cutOff: [], onlyOfType: true },
  ]);
});

test('side cache not needed to reach other components is not reported', () => {
  const architecture = {
    components: [
      { id: 'client', type: 'client', name: 'Client' },
      { id: 'app-1', type: 'app-server', name: 'App 1' },
      { id: 'app-2', type: 'app-server', name: 'App 2' },
      { id: 'cache', type: 'cache', name: 'Cache' },
      { id: 'db-1', type: 'database', name: 'DB 1' },
      { id: 'db-2', type: 'database', name: 'DB 2' },
    ],
    connections: [
      { from: 'client', to: 'app-1' },
      { from: 'client', to: 'app-2' },
      { from: 'app-1', to: 'cache' },
      { from: 'app-1', to: 'db-1' },
      { from: 'app-2', to: 'db-2' },
    ],
  };

  const result = findSinglePointsOfFailure(architecture);
  assert.equal(
    result.some((item) => item.id === 'cache'),
    false
  );
});

test('ignores components that no client can reach', () => {
  const architecture = {
    components: [
      { id: 'client', type: 'client', name: 'Client' },
      { id: 'app-1', type: 'app-server', name: 'App 1' },
      { id: 'db-1', type: 'database', name: 'DB 1' },
      { id: 'orphan-db', type: 'database', name: 'Orphan DB' },
      { id: 'orphan-queue', type: 'queue', name: 'Orphan Queue' },
    ],
    connections: [
      { from: 'client', to: 'app-1' },
      { from: 'app-1', to: 'db-1' },
      { from: 'orphan-queue', to: 'orphan-db' },
    ],
  };

  const result = findSinglePointsOfFailure(architecture);
  assert.deepEqual(result, [
    { id: 'app-1', cutOff: ['db-1'], onlyOfType: true },
    { id: 'db-1', cutOff: [], onlyOfType: true },
  ]);
});

test('returns empty list when there is no client', () => {
  const architecture = {
    components: [
      { id: 'app-1', type: 'app-server', name: 'App 1' },
      { id: 'db', type: 'database', name: 'Database' },
    ],
    connections: [{ from: 'app-1', to: 'db' }],
  };

  assert.deepEqual(findSinglePointsOfFailure(architecture), []);
});

test('handles architectures containing cycles without freezing', () => {
  const architecture = {
    components: [
      { id: 'client', type: 'client', name: 'Client' },
      { id: 'svc-a', type: 'app-server', name: 'Service A' },
      { id: 'svc-b', type: 'app-server', name: 'Service B' },
    ],
    connections: [
      { from: 'client', to: 'svc-a' },
      { from: 'svc-a', to: 'svc-b' },
      { from: 'svc-b', to: 'svc-a' },
    ],
  };

  const result = findSinglePointsOfFailure(architecture);
  assert.deepEqual(result, [{ id: 'svc-a', cutOff: ['svc-b'], onlyOfType: false }]);
});

test('does not mutate the input architecture', () => {
  const architecture = buildExampleArchitecture();
  const snapshot = structuredClone(architecture);
  Object.freeze(architecture);
  Object.freeze(architecture.components);
  Object.freeze(architecture.connections);
  for (const c of architecture.components) Object.freeze(c);
  for (const e of architecture.connections) Object.freeze(e);

  findSinglePointsOfFailure(architecture);
  assert.deepEqual(architecture, snapshot);
});
