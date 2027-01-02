import test from 'node:test';
import assert from 'node:assert/strict';

import { describeFailure } from '../src/canvas/failure-controls.js';
import { simulateFailure } from '../src/sim/simulate-failure.js';

const architecture = {
  components: [
    { id: 'client', type: 'client' },
    { id: 'load-balancer', type: 'load-balancer' },
    { id: 'app-1', type: 'server' },
    { id: 'app-2', type: 'server' },
    { id: 'database', type: 'database' },
  ],
  connections: [
    { from: 'client', to: 'load-balancer' },
    { from: 'load-balancer', to: 'app-1' },
    { from: 'load-balancer', to: 'app-2' },
    { from: 'app-1', to: 'database' },
    { from: 'app-2', to: 'database' },
  ],
};

test('describes a healthy architecture and a cleared selection', () => {
  assert.equal(describeFailure(simulateFailure(architecture, [])), 'All components are working.');
});

test('describes a failed app without reporting the database as unreachable', () => {
  assert.equal(describeFailure(simulateFailure(architecture, ['app-1'])), 'Failed: app-1.');
});

test('describes a failed load balancer and its unreachable components', () => {
  assert.equal(
    describeFailure(simulateFailure(architecture, ['load-balancer'])),
    'Failed: load-balancer. Not reachable: app-1, app-2, database.'
  );
});

test('describes multiple failures in component order', () => {
  assert.equal(
    describeFailure(simulateFailure(architecture, ['app-2', 'app-1'])),
    'Failed: app-1, app-2. Not reachable: database.'
  );
});

test('describes unreachable components even without an explicit failure', () => {
  assert.equal(
    describeFailure({ failed: [], unreachable: ['isolated'] }),
    'Not reachable: isolated.'
  );
});
