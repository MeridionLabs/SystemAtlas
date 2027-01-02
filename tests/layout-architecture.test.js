import test from 'node:test';
import assert from 'node:assert/strict';
import { countCrossings } from '../src/canvas/count-crossings.js';
import { layoutArchitecture } from '../src/canvas/layout-architecture.js';
import { createRandom } from '../src/sim/simulate-queue.js';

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

const crossed = {
  components: [
    { id: 'client', type: 'client', latencyMs: 0, capacityRps: 10000 },
    ...['load-balancer-1', 'load-balancer-2', 'app-1', 'app-2'].map(server),
  ],
  connections: [
    { from: 'client', to: 'load-balancer-1' },
    { from: 'client', to: 'load-balancer-2' },
    { from: 'load-balancer-1', to: 'app-2' },
    { from: 'load-balancer-2', to: 'app-1' },
  ],
};

/** The layout without a better order: same columns, with the rows in the order of the list. */
function listOrder(design) {
  const placed = layoutArchitecture(design);
  const rows = new Map();
  return Object.fromEntries(
    design.components.map(({ id }) => {
      const { x } = placed[id];
      const row = rows.get(x) ?? 0;
      rows.set(x, row + 1);
      return [id, { x, y: row * 100 }];
    })
  );
}

function randomDesign(random, size, connectionCount) {
  const components = Array.from({ length: size }, (_, index) => ({
    ...server(`part-${index}`),
    type: index === 0 || random() < 0.1 ? 'client' : 'server',
  }));
  const pick = () => components[Math.floor(random() * size)].id;
  const connections = Array.from({ length: connectionCount }, () => ({ from: pick(), to: pick() }));
  return { components, connections };
}

test('changes the order inside a column when fewer lines cross', () => {
  assert.equal(countCrossings(crossed, listOrder(crossed)), 1);

  const result = layoutArchitecture(crossed);
  assert.equal(countCrossings(crossed, result), 0);
  assert.deepEqual(result, {
    client: { x: 0, y: 0 },
    'load-balancer-1': { x: 220, y: 0 },
    'load-balancer-2': { x: 220, y: 100 },
    'app-2': { x: 440, y: 0 },
    'app-1': { x: 440, y: 100 },
  });
});

test('also orders the first column, which only a pass to the left can do', () => {
  const client = (id) => ({ ...server(id), type: 'client' });
  const components = ['phone', 'laptop', 'tablet'].map(client);
  const design = {
    components: [...components, server('app-1'), server('app-2'), server('app-3')],
    connections: [
      { from: 'phone', to: 'app-3' },
      { from: 'laptop', to: 'app-1' },
      { from: 'tablet', to: 'app-2' },
    ],
  };
  assert.equal(countCrossings(design, listOrder(design)), 2);
  assert.equal(countCrossings(design, layoutArchitecture(design)), 0);
});

test('never has more crossings than the order of the list, and keeps columns and rows', () => {
  const random = createRandom(105);
  let improved = 0;
  let uncrossed = 0;

  for (let round = 0; round < 300; round += 1) {
    const size = 2 + Math.floor(random() * 20);
    const design = randomDesign(random, size, Math.floor(random() * size * 1.5));
    const input = structuredClone(design);
    const before = listOrder(design);
    const after = layoutArchitecture(design);
    const crossingsBefore = countCrossings(design, before);
    const crossingsAfter = countCrossings(design, after);

    assert.ok(crossingsAfter <= crossingsBefore, `design ${round}`);
    if (crossingsAfter === crossingsBefore) assert.deepEqual(after, before, `design ${round}`);
    if (crossingsAfter < crossingsBefore) improved += 1;
    if (crossingsBefore === 0) uncrossed += 1;

    const places = (positions) =>
      Object.values(positions)
        .map(({ x, y }) => `${x},${y}`)
        .sort();
    assert.deepEqual(places(after), places(before), `design ${round}`);
    assert.deepEqual(layoutArchitecture(design), after, `design ${round}`);
    assert.deepEqual(design, input, `design ${round}`);
  }

  assert.ok(improved >= 50, `only ${improved} designs improved`);
  assert.ok(uncrossed >= 50, `only ${uncrossed} designs had no crossings`);
});

test('arranges 100 components and 150 connections in less than 1 second', () => {
  const design = randomDesign(createRandom(1), 100, 150);
  const start = performance.now();
  layoutArchitecture(design);
  const duration = performance.now() - start;
  assert.ok(duration < 1000, `took ${duration} ms`);
});
