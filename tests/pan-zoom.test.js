import test from 'node:test';
import assert from 'node:assert/strict';
import { moveView, zoomView } from '../src/canvas/pan-zoom.js';
import { createRandom } from '../src/sim/simulate-queue.js';

const full = { x: -20, y: -20, width: 840, height: 200 };

function assertClose(actual, expected, message) {
  assert.deepEqual(Object.keys(actual), Object.keys(expected));
  for (const [name, value] of Object.entries(expected)) {
    assert.ok(
      Math.abs(actual[name] - value) < 1e-6,
      `${message ?? 'view'}: ${name} is ${actual[name]}, not ${value}`
    );
  }
}

test('zooming in by 1.5 from the whole diagram keeps the centre', () => {
  assertClose(zoomView(full, full, 1.5), { x: 120, y: 40 / 3, width: 560, height: 400 / 3 });
});

test('the given point stays in the same place on the screen', () => {
  const point = { x: 190, y: 30 };
  const place = (view) => ({
    left: (point.x - view.x) / view.width,
    top: (point.y - view.y) / view.height,
  });

  const closer = zoomView(full, full, 2, point);
  assertClose(closer, { x: 85, y: 5, width: 420, height: 100 });
  assertClose(place(closer), place(full));
  assertClose(place(zoomView(closer, full, 1.7, point)), place(full));
});

test('zooming in and out again returns to the whole diagram', () => {
  for (const factor of [1.1, 1.5, 3, 4]) {
    const closer = zoomView(full, full, factor);
    assert.deepEqual(zoomView(closer, full, 1 / factor), full);
  }
  const sizes = [1.5, 1.5, 1.5].reduce((view, factor) => zoomView(view, full, factor), full);
  assert.deepEqual(
    [1, 2, 3].reduce((view) => zoomView(view, full, 1 / 1.5), sizes),
    full
  );
});

test('a view is never closer than 4 times or larger than the whole diagram', () => {
  assertClose(zoomView(full, full, 100), { x: 295, y: 55, width: 210, height: 50 });
  const closest = zoomView(full, full, 4);
  assert.deepEqual(zoomView(closest, full, 1.5), closest);
  assert.deepEqual(zoomView(full, full, 0.5), full);
  assert.deepEqual(zoomView(closest, full, 0.001), full);
});

test('zooming out at an edge stays inside the diagram', () => {
  const corner = moveView(zoomView(full, full, 4), full, 1000, 1000);
  assertClose(zoomView(corner, full, 0.5), { x: 400, y: 80, width: 420, height: 100 });
});

test('moves the view and stops at every edge', () => {
  const view = zoomView(full, full, 2);
  assertClose(view, { x: 190, y: 30, width: 420, height: 100 });
  assertClose(moveView(view, full, 50, -10), { ...view, x: 240, y: 20 });
  assertClose(moveView(view, full, -1000, 0), { ...view, x: -20 });
  assertClose(moveView(view, full, 1000, 0), { ...view, x: 400 });
  assertClose(moveView(view, full, 0, -1000), { ...view, y: -20 });
  assertClose(moveView(view, full, 0, 1000), { ...view, y: 80 });
  assert.deepEqual(moveView(full, full, 50, 50), full);
});

test('the views passed in are not changed', () => {
  const frozen = Object.freeze({ ...full });
  const point = Object.freeze({ x: 0, y: 0 });
  assert.notEqual(zoomView(frozen, frozen, 2, point), frozen);
  assert.notEqual(moveView(frozen, frozen, 1, 1), frozen);
  assert.deepEqual(frozen, full);
});

test('stays inside the limits after many steps', () => {
  const random = createRandom(109);
  for (const whole of [full, { x: 3.3, y: -7.7, width: 0.1 + 220.2, height: 1000 / 3 }]) {
    let view = whole;
    for (let step = 0; step < 2000; step += 1) {
      const point = {
        x: whole.x + random() * whole.width,
        y: whole.y + random() * whole.height,
      };
      view =
        random() < 0.5
          ? zoomView(view, whole, 0.4 + random() * 2, point)
          : moveView(view, whole, (random() - 0.5) * 400, (random() - 0.5) * 400);

      assert.ok(view.width <= whole.width && view.width >= whole.width / 4);
      assert.ok(Math.abs(view.width / view.height - whole.width / whole.height) < 1e-9);
      assert.ok(view.x >= whole.x && view.y >= whole.y);
      assert.ok(view.x + view.width <= whole.x + whole.width + 1e-9);
      assert.ok(view.y + view.height <= whole.y + whole.height + 1e-9);
    }
  }
});
