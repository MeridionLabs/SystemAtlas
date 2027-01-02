import test from 'node:test';
import assert from 'node:assert/strict';

import { getConnectionLine, shortenName } from '../src/canvas/render-architecture.js';

test('returns horizontal edge intersections', () => {
  assert.deepEqual(getConnectionLine({ x: 0, y: 0 }, { x: 220, y: 0 }), {
    x1: 140,
    y1: 30,
    x2: 220,
    y2: 30,
  });
});

test('returns vertical edge intersections', () => {
  assert.deepEqual(getConnectionLine({ x: 0, y: 0 }, { x: 0, y: 100 }), {
    x1: 70,
    y1: 60,
    x2: 70,
    y2: 100,
  });
});

test('returns diagonal edge intersections', () => {
  const line = getConnectionLine({ x: 0, y: 0 }, { x: 220, y: 220 });

  assert.equal(line.x1, 100);
  assert.equal(line.y1, 60);
  assert.equal(line.x2, 260);
  assert.equal(line.y2, 220);
});

test('returns the shared centre for identical positions', () => {
  assert.deepEqual(getConnectionLine({ x: 100, y: 50 }, { x: 100, y: 50 }), {
    x1: 170,
    y1: 80,
    x2: 170,
    y2: 80,
  });
});

test('preserves short component names', () => {
  assert.equal(shortenName('app-1'), 'app-1');
});

test('preserves exactly 13 characters', () => {
  assert.equal(shortenName('load-balancer'), 'load-balancer');
});

test('shortens long component names', () => {
  assert.equal(shortenName('payment-database'), 'payment-dat…');
  assert.equal(shortenName('notification-service'), 'notificatio…');
});
