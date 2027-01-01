import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutArchitecture } from '../src/canvas/layout-architecture.js';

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

const positions = {
  client: { x: 0, y: 0 },
  'load-balancer': { x: 220, y: 0 },
  'app-1': { x: 440, y: 0 },
  'app-2': { x: 440, y: 100 },
  database: { x: 660, y: 0 },
};
const server = (id) => ({ id, type: 'server', latencyMs: 5, capacityRps: 100 });

function assertNoOverlap(result) {
  const places = Object.values(result).map(({ x, y }) => `${x},${y}`);
  assert.equal(new Set(places).size, places.length);
}

test('places the example from left to right', () => {
  const result = layoutArchitecture(architecture);
  assert.deepEqual(result, positions);
  assertNoOverlap(result);
});

test('unconnected components go in one extra column at the end', () => {
  const components = [server('spare-1'), ...architecture.components, server('spare-2')];
  const result = layoutArchitecture({ ...architecture, components });

  assert.deepEqual(result, {
    ...positions,
    'spare-1': { x: 880, y: 0 },
    'spare-2': { x: 880, y: 100 },
  });
  assertNoOverlap(result);
});

test('everything goes in column 0 when there is no client', () => {
  const components = architecture.components.filter(({ type }) => type !== 'client');
  const connections = architecture.connections.filter(({ from }) => from !== 'client');

  assert.deepEqual(layoutArchitecture({ components, connections }), {
    'load-balancer': { x: 0, y: 0 },
    'app-1': { x: 0, y: 100 },
    'app-2': { x: 0, y: 200 },
    database: { x: 0, y: 300 },
  });
});

test('a loop does not move anything or run forever', () => {
  const connections = [
    ...architecture.connections,
    { from: 'database', to: 'load-balancer' },
    { from: 'app-1', to: 'client' },
    { from: 'app-2', to: 'app-2' },
  ];
  assert.deepEqual(layoutArchitecture({ ...architecture, connections }), positions);
});

test('uses the shortest way from any client', () => {
  const admin = { id: 'admin', type: 'client', latencyMs: 0, capacityRps: 10 };
  const result = layoutArchitecture({
    components: [...architecture.components, admin],
    connections: [...architecture.connections, { from: 'admin', to: 'database' }],
  });

  assert.deepEqual(result.admin, { x: 0, y: 100 });
  assert.deepEqual(result.database, { x: 220, y: 100 });
  assertNoOverlap(result);
});

test('an empty design has no positions', () => {
  assert.deepEqual(layoutArchitecture({ components: [], connections: [] }), {});
});

test('the input is not changed', () => {
  const input = structuredClone(architecture);
  layoutArchitecture(input);
  assert.deepEqual(input, architecture);
});
