import test from 'node:test';
import assert from 'node:assert/strict';
import { countCrossings } from '../src/canvas/count-crossings.js';

const positions = {
  a: { x: 0, y: 0 },
  b: { x: 0, y: 100 },
  c: { x: 200, y: 0 },
  d: { x: 200, y: 100 },
  middle: { x: 100, y: 50 },
  e: { x: 100, y: 0 },
  f: { x: 300, y: 0 },
};

/** Counts the crossings of connections written as 'a-d b-c'. */
function count(text, places = positions) {
  const connections = text.split(' ').map((pair) => {
    const [from, to] = pair.split('-');
    return { from, to };
  });
  return countCrossings({ components: [], connections }, places);
}

test('counts two lines that cross, whatever their direction or order', () => {
  for (const text of ['a-d b-c', 'd-a b-c', 'a-d c-b', 'b-c a-d']) {
    assert.equal(count(text), 1, text);
  }
});

test('lines that stay apart do not cross', () => {
  assert.equal(count('a-c b-d'), 0);
  assert.equal(count('a-b c-d'), 0);
});

test('connections that share a component never cross', () => {
  for (const text of ['a-d a-c', 'a-d d-b', 'a-d c-a', 'a-d a-d', 'a-d d-a']) {
    assert.equal(count(text), 0, text);
  }
});

test('lines that only touch or lie on top of each other do not cross', () => {
  assert.equal(count('a-d b-middle'), 0);
  assert.equal(count('a-c e-f'), 0);
  assert.equal(count('a-f e-c'), 0);
  const same = { a: positions.a, b: positions.a, c: positions.d, d: positions.d };
  assert.equal(count('a-c b-d', same), 0);
});

test('a connection from a component to itself does not cross', () => {
  assert.equal(count('middle-middle a-d'), 0);
});

test('counts every pair', () => {
  const places = {};
  const pairs = [];
  for (let index = 0; index < 5; index += 1) {
    places[`left${index}`] = { x: 0, y: index * 100 };
    places[`right${index}`] = { x: 200, y: (4 - index) * 100 };
    pairs.push(`left${index}-right${index}`);
  }
  assert.equal(count(pairs.join(' '), places), 10);
});

test('leaves out connections without a position', () => {
  assert.equal(count('a-d b-missing missing-c'), 0);
  assert.equal(count('a-d b-constructor'), 0);
  assert.equal(countCrossings({ components: [], connections: [] }, {}), 0);
});
