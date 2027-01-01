import test from 'node:test';
import assert from 'node:assert/strict';
import { validateArchitecture } from '../src/sim/validate-architecture.js';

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

const component = (id, type = 'server') => ({ id, type, latencyMs: 0, capacityRps: 100 });
const connection = (from, to) => ({ from, to });

function mistakes(design) {
  const result = validateArchitecture(design);
  for (const mistake of result) {
    assert.equal(typeof mistake.message, 'string');
    assert.ok(mistake.message.trim().length > 0);
  }
  return result.map(({ code, ids }) => ({ code, ids }));
}

test('the example architecture has no mistakes', () => {
  assert.deepEqual(validateArchitecture(architecture), []);
});

test('reports each duplicate id once, even when repeated three times', () => {
  assert.deepEqual(
    mistakes({
      components: [
        component('client', 'client'),
        component('server'),
        component('server'),
        component('server'),
      ],
      connections: [connection('client', 'server')],
    }),
    [{ code: 'duplicate-id', ids: ['server'] }]
  );
});

test('reports unknown endpoints of each connection in from-to order', () => {
  const design = {
    components: [component('client', 'client')],
    connections: [
      connection('client', 'cache'),
      connection('proxy', 'client'),
      connection('missing-source', 'missing-target'),
    ],
  };
  assert.deepEqual(mistakes(design), [
    { code: 'unknown-component', ids: ['cache'] },
    { code: 'unknown-component', ids: ['proxy'] },
    { code: 'unknown-component', ids: ['missing-source', 'missing-target'] },
  ]);
  assert.equal(
    validateArchitecture(design)[0].message,
    'Connection client -> cache uses an unknown component'
  );
});

test('reports a self-connection', () => {
  assert.deepEqual(
    mistakes({
      components: [component('client', 'client')],
      connections: [connection('client', 'client')],
    }),
    [{ code: 'self-connection', ids: ['client'] }]
  );
});

test('reports missing client and skips unreachable checks', () => {
  assert.deepEqual(mistakes({ components: [component('server')], connections: [] }), [
    { code: 'missing-client', ids: [] },
  ]);
  assert.deepEqual(mistakes({ components: [], connections: [] }), [
    { code: 'missing-client', ids: [] },
  ]);
});

test('follows directed connections from every client', () => {
  assert.deepEqual(
    mistakes({
      components: [
        component('first-client', 'client'),
        component('second-client', 'client'),
        component('first-server'),
        component('second-server'),
        component('incoming-only'),
      ],
      connections: [
        connection('first-client', 'first-server'),
        connection('second-client', 'second-server'),
        connection('incoming-only', 'first-client'),
      ],
    }),
    [{ code: 'unreachable', ids: ['incoming-only'] }]
  );
});

test('loops between reachable components are valid', () => {
  assert.deepEqual(
    validateArchitecture({
      components: [component('client', 'client'), component('first'), component('second')],
      connections: [
        connection('client', 'first'),
        connection('first', 'second'),
        connection('second', 'first'),
      ],
    }),
    []
  );
});

test('a disconnected loop still contains unreachable components', () => {
  assert.deepEqual(
    mistakes({
      components: [component('client', 'client'), component('first'), component('second')],
      connections: [connection('first', 'second'), connection('second', 'first')],
    }),
    [
      { code: 'unreachable', ids: ['first'] },
      { code: 'unreachable', ids: ['second'] },
    ]
  );
});

test('an unknown component cannot provide a path to a known component', () => {
  assert.deepEqual(
    mistakes({
      components: [component('client', 'client'), component('server')],
      connections: [connection('client', 'missing'), connection('missing', 'server')],
    }),
    [
      { code: 'unknown-component', ids: ['missing'] },
      { code: 'unknown-component', ids: ['missing'] },
      { code: 'unreachable', ids: ['server'] },
    ]
  );
});

test('reports several mistakes in the requested order without mutating the input', () => {
  const design = {
    components: [
      component('client', 'client'),
      component('reachable'),
      component('reachable'),
      component('unreachable'),
      component('unreachable'),
    ],
    connections: [
      connection('client', 'reachable'),
      connection('reachable', 'reachable'),
      connection('client', 'missing'),
    ],
  };
  const before = structuredClone(design);
  for (const item of [...design.components, ...design.connections]) Object.freeze(item);
  Object.freeze(design.components);
  Object.freeze(design.connections);
  Object.freeze(design);

  assert.deepEqual(mistakes(design), [
    { code: 'duplicate-id', ids: ['reachable'] },
    { code: 'duplicate-id', ids: ['unreachable'] },
    { code: 'unknown-component', ids: ['missing'] },
    { code: 'self-connection', ids: ['reachable'] },
    { code: 'unreachable', ids: ['unreachable'] },
  ]);
  assert.deepEqual(design, before);
});
