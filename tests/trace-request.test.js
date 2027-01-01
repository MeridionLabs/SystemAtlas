import test from 'node:test';
import assert from 'node:assert/strict';
import { traceRequest } from '../src/sim/trace-request.js';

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

test('follows the first connection by default', () => {
  assert.deepEqual(traceRequest(architecture, 'client'), {
    path: ['client', 'load-balancer', 'app-1', 'database'],
    latencyMs: 32,
  });
});

test('chooseNext picks the connection', () => {
  assert.deepEqual(
    traceRequest(architecture, 'client', (nextIds) => nextIds.at(-1)),
    { path: ['client', 'load-balancer', 'app-2', 'database'], latencyMs: 37 }
  );
});

test('chooseNext is called only where the path splits', () => {
  const calls = [];
  traceRequest(architecture, 'client', (nextIds, currentId) => {
    calls.push({ nextIds, currentId });
    return nextIds[0];
  });

  assert.deepEqual(calls, [{ nextIds: ['app-1', 'app-2'], currentId: 'load-balancer' }]);
});

test('a component with no outgoing connections is the whole path', () => {
  assert.deepEqual(traceRequest(architecture, 'database'), { path: ['database'], latencyMs: 10 });
});

test('an unknown start is rejected', () => {
  assert.throws(() => traceRequest(architecture, 'cache'), {
    name: 'RangeError',
    message: /"cache" because it does not exist/,
  });
});

test('a choice that does not follow the component is rejected', () => {
  // "database" exists, but the load balancer is not connected to it.
  for (const choice of ['database', 'missing', undefined]) {
    assert.throws(() => traceRequest(architecture, 'client', () => choice), {
      name: 'RangeError',
      message: /does not follow "load-balancer"/,
    });
  }
});

test('chooseNext cannot allow an id by changing its array', () => {
  const choose = (nextIds) => {
    nextIds.push('database');
    return 'database';
  };
  assert.throws(() => traceRequest(architecture, 'client', choose), RangeError);
});

test('a loop is rejected', () => {
  const looped = {
    ...architecture,
    connections: [...architecture.connections, { from: 'database', to: 'load-balancer' }],
  };
  assert.throws(() => traceRequest(looped, 'client'), {
    name: 'RangeError',
    message: /goes back to "load-balancer"/,
  });

  const self = { ...architecture, connections: [{ from: 'client', to: 'client' }] };
  assert.throws(() => traceRequest(self, 'client'), RangeError);
});

test('the input is not changed', () => {
  const input = structuredClone(architecture);
  traceRequest(input, 'client', (nextIds) => nextIds.reverse()[0]);
  assert.deepEqual(input, architecture);
});
