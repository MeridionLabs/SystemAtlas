import test from 'node:test';
import assert from 'node:assert/strict';
import { createArchitecture } from '../src/sim/architecture.js';
import { simulateTraffic } from '../src/sim/simulate-traffic.js';

const TYPES = { client: 'client', load: 'load-balancer', cache: 'cache', database: 'database' };

/** Builds a frozen design. The type comes from the start of the id, and is `server` otherwise. */
function design(capacities, links) {
  return createArchitecture({
    components: Object.entries(capacities).map(([id, capacityRps]) => ({
      id,
      type: TYPES[id.split('-')[0]] ?? 'server',
      latencyMs: 1,
      capacityRps,
    })),
    connections: links.map((link) => {
      const [from, to] = link.split(' > ');
      return { from, to };
    }),
  });
}

const capacities = {
  client: 10000,
  'load-balancer': 5000,
  'app-1': 500,
  'app-2': 500,
  database: 800,
};
const links = [
  'client > load-balancer',
  'load-balancer > app-1',
  'load-balancer > app-2',
  'app-1 > database',
  'app-2 > database',
];
const example = design(capacities, links);

/** Returns `{ id: [incomingRps, handledRps, droppedRps] }`, which is easier to compare. */
function traffic(architecture, requestsPerSecond) {
  return Object.fromEntries(
    simulateTraffic(architecture, requestsPerSecond).components.map(
      ({ id, incomingRps, handledRps, droppedRps }) => [id, [incomingRps, handledRps, droppedRps]]
    )
  );
}

function limit(architecture, requestsPerSecond = 0) {
  const { maxRps, bottleneck } = simulateTraffic(architecture, requestsPerSecond);
  return { maxRps, bottleneck };
}

test('too many requests are dropped where the capacity runs out', () => {
  assert.deepEqual(simulateTraffic(example, 1200), {
    maxRps: 800,
    bottleneck: 'database',
    components: [
      { id: 'client', incomingRps: 1200, handledRps: 1200, droppedRps: 0 },
      { id: 'load-balancer', incomingRps: 1200, handledRps: 1200, droppedRps: 0 },
      { id: 'app-1', incomingRps: 600, handledRps: 500, droppedRps: 100 },
      { id: 'app-2', incomingRps: 600, handledRps: 500, droppedRps: 100 },
      { id: 'database', incomingRps: 1000, handledRps: 800, droppedRps: 200 },
    ],
  });
});

test('nothing is dropped below the limit', () => {
  assert.deepEqual(traffic(example, 600), {
    client: [600, 600, 0],
    'load-balancer': [600, 600, 0],
    'app-1': [300, 300, 0],
    'app-2': [300, 300, 0],
    database: [600, 600, 0],
  });
});

test('the limit does not depend on the number of requests', () => {
  for (const requestsPerSecond of [0, 600, 800, 1200, 1e9]) {
    assert.deepEqual(limit(example, requestsPerSecond), { maxRps: 800, bottleneck: 'database' });
  }
});

test('the first component wins when several reach their limit together', () => {
  const tied = design({ ...capacities, database: 1000 }, links);
  assert.deepEqual(limit(tied), { maxRps: 1000, bottleneck: 'app-1' });
});

test('a server sends all its requests to both the cache and the database', () => {
  const architecture = design({ client: 1000, app: 300, cache: 5000, database: 200 }, [
    'client > app',
    'app > cache',
    'app > database',
  ]);

  assert.deepEqual(traffic(architecture, 400), {
    client: [400, 400, 0],
    app: [400, 300, 100],
    cache: [300, 300, 0],
    database: [300, 200, 100],
  });
  assert.deepEqual(limit(architecture), { maxRps: 200, bottleneck: 'database' });
});

test('clients share the requests, and share theirs between their connections', () => {
  const architecture = design({ 'client-1': 1000, 'client-2': 100, 'app-1': 1000, 'app-2': 1000 }, [
    'client-1 > app-1',
    'client-1 > app-2',
    'client-2 > app-2',
  ]);

  assert.deepEqual(traffic(architecture, 400), {
    'client-1': [200, 200, 0],
    'client-2': [200, 100, 100],
    'app-1': [100, 100, 0],
    'app-2': [200, 200, 0],
  });
  assert.deepEqual(limit(architecture), { maxRps: 200, bottleneck: 'client-2' });
});

test('a component waits for its longest path, whatever the order of the connections', () => {
  // The database gets requests straight from the first server and, later, through two others.
  const chain = ['app-3 > database', 'app-2 > app-3', 'app-1 > app-2', 'app-1 > database'];
  const architecture = design(
    { database: 150, 'app-3': 500, 'app-2': 500, 'app-1': 500, client: 500 },
    [...chain, 'client > app-1']
  );

  assert.deepEqual(traffic(architecture, 100).database, [200, 150, 50]);
  assert.deepEqual(limit(architecture), { maxRps: 75, bottleneck: 'database' });
});

test('equal shares add up without rounding errors', () => {
  const servers = Array.from({ length: 10 }, (_, index) => `app-${index}`);
  const architecture = design(
    {
      client: 9000,
      'load-balancer': 1000,
      ...Object.fromEntries(servers.map((id) => [id, 500])),
      database: 1000,
    },
    [
      'client > load-balancer',
      ...servers.flatMap((id) => [`load-balancer > ${id}`, `${id} > database`]),
    ]
  );

  // Ten times 0.1 is 0.9999999999999999, which would make the database look less busy.
  assert.deepEqual(limit(architecture), { maxRps: 1000, bottleneck: 'load-balancer' });
  assert.deepEqual(traffic(architecture, 1).database, [1, 1, 0]);
});

test('components that no client can reach get nothing and are never the bottleneck', () => {
  const architecture = design({ ...capacities, 'app-3': 1 }, [...links, 'app-3 > database']);

  assert.deepEqual(traffic(architecture, 600)['app-3'], [0, 0, 0]);
  assert.deepEqual(traffic(architecture, 600).database, [600, 600, 0]);
  assert.deepEqual(limit(architecture), { maxRps: 800, bottleneck: 'database' });
});

test('a loop that a client can reach is rejected and named', () => {
  // The cache comes after the loop, so it is not part of the message.
  const back = design({ cache: 1, ...capacities }, [
    ...links,
    'database > load-balancer',
    'database > cache',
  ]);
  assert.throws(() => simulateTraffic(back, 0), {
    name: 'RangeError',
    message: 'Requests can go around in a loop: database -> load-balancer -> app-1 -> database.',
  });

  const throughClient = design(capacities, [...links, 'database > client']);
  assert.throws(() => simulateTraffic(throughClient, 100), /loop: .*client/);
});

test('a loop that no client can reach is ignored', () => {
  const architecture = design({ ...capacities, 'app-3': 10, 'app-4': 10 }, [
    ...links,
    'app-3 > app-4',
    'app-4 > app-3',
    'app-4 > database',
  ]);

  assert.deepEqual(limit(architecture), { maxRps: 800, bottleneck: 'database' });
  assert.deepEqual(traffic(architecture, 600).database, [600, 600, 0]);
});

test('a design where the number of paths explodes still finishes', () => {
  // Every step doubles the paths, so 40 steps make about a million million of them.
  const ids = Array.from({ length: 40 }, (_, step) => [`s-${step}`, `a-${step}`, `b-${step}`]);
  const architecture = design(
    { client: 1, ...Object.fromEntries(ids.flat().map((id) => [id, 1])) },
    [
      'client > s-0',
      ...ids.flatMap(([start, a, b], step) => [
        `${start} > ${a}`,
        `${start} > ${b}`,
        ...(ids[step + 1] ? [`${a} > ${ids[step + 1][0]}`, `${b} > ${ids[step + 1][0]}`] : []),
      ]),
    ]
  );

  // The last three all get the same share, and s-39 is the first of them.
  assert.equal(limit(architecture).bottleneck, 's-39');
});

test('an invalid number of requests is rejected', () => {
  for (const value of [-1, NaN, Infinity, '100', undefined, null]) {
    assert.throws(() => simulateTraffic(example, value), {
      name: 'RangeError',
      message: /requestsPerSecond/,
    });
  }
});

test('mistakes in the design are rejected with their message', () => {
  const [client, balancer] = example.components;
  const invalid = [
    [{ components: [balancer], connections: [] }, /Add a client/],
    [{ components: [client, client], connections: [] }, /More than one component/],
    [{ components: [client], connections: [{ from: 'client', to: 'cache' }] }, /unknown/],
    [{ components: [client], connections: [{ from: 'client', to: 'client' }] }, /to itself/],
    // The unreachable load balancer is listed too, but it is not the reason.
    [{ components: [client, balancer, client], connections: [] }, /More than one component/],
  ];

  for (const [architecture, message] of invalid) {
    assert.throws(() => simulateTraffic(architecture, 100), { name: 'RangeError', message });
  }
});

test('the architecture is not changed', () => {
  const input = structuredClone(example);
  simulateTraffic(input, 1200);
  assert.deepEqual(input, structuredClone(example));
});
