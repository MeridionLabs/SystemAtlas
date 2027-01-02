import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateFailure } from '../src/sim/simulate-failure.js';

const architecture = {
  components: [
    { id: 'client', type: 'client', latencyMs: 0, capacityRps: 10000 },
    { id: 'load-balancer', type: 'load-balancer', latencyMs: 2, capacityRps: 5000 },
    { id: 'app-1', type: 'server', latencyMs: 20, capacityRps: 500 },
    { id: 'app-2', type: 'server', latencyMs: 25, capacityRps: 500 },
    { id: 'database', type: 'database', latencyMs: 10, capacityRps: 1000 },
  ],
  connections: [
    { from: 'client', to: 'load-balancer' },
    { from: 'load-balancer', to: 'app-1' },
    { from: 'load-balancer', to: 'app-2' },
    { from: 'app-1', to: 'database' },
    { from: 'app-2', to: 'database' },
  ],
};

test('a failed server does not cut off the database if another path works', () => {
  assert.deepEqual(simulateFailure(architecture, ['app-1']), {
    failed: ['app-1'],
    working: ['client', 'load-balancer', 'app-2', 'database'],
    unreachable: [],
  });
});

test('a failed load balancer cuts off both servers and the database', () => {
  assert.deepEqual(simulateFailure(architecture, ['load-balancer']), {
    failed: ['load-balancer'],
    working: ['client'],
    unreachable: ['app-1', 'app-2', 'database'],
  });
});

test('all failed servers cut off the database and results follow component order', () => {
  assert.deepEqual(simulateFailure(architecture, ['app-2', 'app-1', 'app-2']), {
    failed: ['app-1', 'app-2'],
    working: ['client', 'load-balancer'],
    unreachable: ['database'],
  });
});

test('all components work when no component has failed', () => {
  assert.deepEqual(simulateFailure(architecture, []), {
    failed: [],
    working: ['client', 'load-balancer', 'app-1', 'app-2', 'database'],
    unreachable: [],
  });
});

test('a cycle does not prevent the traversal from finishing', () => {
  const cyclic = {
    ...architecture,
    connections: [...architecture.connections, { from: 'database', to: 'load-balancer' }],
  };
  assert.deepEqual(simulateFailure(cyclic, ['app-1']), {
    failed: ['app-1'],
    working: ['client', 'load-balancer', 'app-2', 'database'],
    unreachable: [],
  });
});

test('a failed client cannot reach downstream components', () => {
  assert.deepEqual(simulateFailure(architecture, ['client']), {
    failed: ['client'],
    working: [],
    unreachable: ['load-balancer', 'app-1', 'app-2', 'database'],
  });
});

test('another healthy client can reach the system while disconnected nodes remain unreachable', () => {
  const multipleClients = {
    components: [
      ...architecture.components,
      { ...architecture.components[0], id: 'client-2' },
      { ...architecture.components[2], id: 'disconnected' },
    ],
    connections: [
      ...architecture.connections,
      { from: 'client-2', to: 'load-balancer' },
      { from: 'disconnected', to: 'client-2' },
    ],
  };

  assert.deepEqual(simulateFailure(multipleClients, ['client']), {
    failed: ['client'],
    working: ['load-balancer', 'app-1', 'app-2', 'database', 'client-2'],
    unreachable: ['disconnected'],
  });
});

test('an unknown failed id produces a RangeError that identifies it', () => {
  assert.throws(() => simulateFailure(architecture, ['app-1', 'unknown-id']), {
    name: 'RangeError',
    message: /unknown-id/,
  });
});

test('empty designs return three empty groups', () => {
  assert.deepEqual(simulateFailure({ components: [], connections: [] }, []), {
    failed: [],
    working: [],
    unreachable: [],
  });
});

test('simulation leaves the architecture and failed ids unchanged', () => {
  const frozenArchitecture = Object.freeze({
    components: Object.freeze(
      architecture.components.map((component) => Object.freeze({ ...component }))
    ),
    connections: Object.freeze(
      architecture.connections.map((connection) => Object.freeze({ ...connection }))
    ),
  });
  const failedIds = Object.freeze(['app-2', 'app-1']);
  simulateFailure(frozenArchitecture, failedIds);

  assert.deepEqual(frozenArchitecture, architecture);
  assert.deepEqual(failedIds, ['app-2', 'app-1']);
});
