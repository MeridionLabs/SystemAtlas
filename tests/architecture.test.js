import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPONENT_TYPES,
  createArchitecture,
  createComponent,
  createConnection,
} from '../src/sim/architecture.js';

const architecture = {
  components: [
    { id: 'client', type: 'client', latencyMs: 0, capacityRps: 10000 },
    { id: 'app-1', type: 'server', latencyMs: 20, capacityRps: 500 },
  ],
  connections: [{ from: 'client', to: 'app-1' }],
};
const server = architecture.components[1];

// A RangeError whose message starts with the name of the wrong field.
const wrong = (field) => ({ name: 'RangeError', message: new RegExp(`^${field} `) });

test('createArchitecture returns the same data as the example', () => {
  assert.deepEqual(createArchitecture(architecture), architecture);
});

test('everything returned is frozen', () => {
  const result = createArchitecture(architecture);

  assert.ok(Object.isFrozen(COMPONENT_TYPES));
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.components));
  assert.ok(Object.isFrozen(result.connections));
  for (const item of [...result.components, ...result.connections]) {
    assert.ok(Object.isFrozen(item));
  }
});

test('the input is not changed or frozen', () => {
  const input = structuredClone(architecture);
  const result = createArchitecture(input);

  assert.deepEqual(input, architecture);
  assert.ok(!Object.isFrozen(input));
  assert.ok(!Object.isFrozen(input.components));
  assert.ok(!Object.isFrozen(input.components[0]));
  assert.ok(!Object.isFrozen(input.connections));
  assert.ok(!Object.isFrozen(input.connections[0]));

  input.components[1].latencyMs = 99;
  assert.equal(result.components[1].latencyMs, 20);
});

test('an empty architecture is allowed', () => {
  const empty = { components: [], connections: [] };
  assert.deepEqual(createArchitecture(empty), empty);
});

test('every component type is accepted', () => {
  assert.deepEqual(COMPONENT_TYPES, ['client', 'load-balancer', 'server', 'cache', 'database']);
  for (const type of COMPONENT_TYPES) {
    assert.equal(createComponent({ ...server, type }).type, type);
  }
});

test('ids must be lowercase letters and numbers joined by single hyphens', () => {
  for (const id of ['a', '1', 'app-1', 'eu-west-2-db']) {
    assert.equal(createComponent({ ...server, id }).id, id);
  }

  for (const id of ['', 'App', 'app 1', 'app_1', '-app', 'app-', 'app--1', 'app\n', 1, undefined]) {
    assert.throws(() => createComponent({ ...server, id }), wrong('id'));
    assert.throws(() => createConnection({ from: id, to: 'app-1' }), wrong('from'));
    assert.throws(() => createConnection({ from: 'client', to: id }), wrong('to'));
  }
});

test('an unknown type is rejected', () => {
  for (const type of ['queue', 'Server', '', undefined]) {
    assert.throws(() => createComponent({ ...server, type }), wrong('type'));
  }
});

test('latencyMs must be a finite number of 0 or more', () => {
  assert.equal(createComponent({ ...server, latencyMs: 0 }).latencyMs, 0);
  for (const latencyMs of [-1, NaN, Infinity, '20', null, undefined]) {
    assert.throws(() => createComponent({ ...server, latencyMs }), wrong('latencyMs'));
  }
});

test('capacityRps must be a finite number above 0', () => {
  assert.equal(createComponent({ ...server, capacityRps: 0.5 }).capacityRps, 0.5);
  for (const capacityRps of [0, -1, NaN, Infinity, '500', null, undefined]) {
    assert.throws(() => createComponent({ ...server, capacityRps }), wrong('capacityRps'));
  }
});

test('createArchitecture checks every component and connection', () => {
  const { components, connections } = architecture;
  assert.throws(
    () =>
      createArchitecture({ components: [...components, { ...server, type: 'x' }], connections }),
    wrong('type')
  );
  assert.throws(
    () => createArchitecture({ components, connections: [...connections, { from: 'client' }] }),
    wrong('to')
  );
});
