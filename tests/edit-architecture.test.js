import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addComponent,
  removeComponent,
  addConnection,
  removeConnection,
} from '../src/canvas/edit-architecture.js';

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

const original = structuredClone(architecture);
const cache = { id: 'cache', type: 'cache', latencyMs: 1, capacityRps: 20000 };

test('addComponent adds the component at the end', () => {
  const result = addComponent(architecture, cache);

  assert.deepEqual(result.components.at(-1), cache);
  assert.equal(result.components.length, 6);
  assert.deepEqual(architecture, original);
});

test('addComponent rejects a used id', () => {
  assert.throws(() => addComponent(architecture, { ...cache, id: 'app-1' }), RangeError);
});

test('removeComponent removes the component and its connections', () => {
  const result = removeComponent(architecture, 'app-1');

  assert.equal(result.components.length, 4);
  assert.equal(result.connections.length, 3);
  assert.deepEqual(architecture, original);
});

test('removeComponent rejects a missing id', () => {
  assert.throws(() => removeComponent(architecture, 'missing'), RangeError);
});

test('addConnection adds the connection at the end', () => {
  const connection = { from: 'database', to: 'app-1' };
  const result = addConnection(architecture, connection);

  assert.deepEqual(result.connections.at(-1), connection);
  assert.deepEqual(architecture, original);
});

test('addConnection rejects invalid connections', () => {
  const invalid = [
    { from: 'missing', to: 'database' },
    { from: 'client', to: 'missing' },
    { from: 'client', to: 'client' },
    { from: 'client', to: 'load-balancer' },
  ];

  for (const connection of invalid) {
    assert.throws(() => addConnection(architecture, connection), RangeError);
  }
});

test('removeConnection removes the connection', () => {
  const result = removeConnection(architecture, { from: 'app-1', to: 'database' });

  assert.equal(result.connections.length, 4);
  assert.deepEqual(architecture, original);
});

test('removeConnection rejects a missing connection', () => {
  assert.throws(
    () => removeConnection(architecture, { from: 'database', to: 'app-1' }),
    RangeError
  );
});

test('adding then removing gives the same data', () => {
  const withComponent = addComponent(architecture, cache);
  assert.deepEqual(removeComponent(withComponent, 'cache'), original);

  const connection = { from: 'client', to: 'database' };
  const withConnection = addConnection(architecture, connection);
  assert.deepEqual(removeConnection(withConnection, connection), original);
});
