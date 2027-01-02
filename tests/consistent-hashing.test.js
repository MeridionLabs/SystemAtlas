import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addServer,
  createRing,
  findServer,
  hashText,
  removeServer,
} from '../src/labs/consistent-hashing.js';

function linearFindServer(ring, key) {
  if (ring.points.length === 0) {
    return null;
  }
  const target = hashText(key);
  const match = ring.points.find((point) => point.position >= target);
  return (match ?? ring.points[0]).serverId;
}

function countByServer(ring, keyCount) {
  const counts = {};
  for (let i = 0; i < keyCount; i += 1) {
    const server = findServer(ring, `user-${i}`);
    counts[server] = (counts[server] ?? 0) + 1;
  }
  return counts;
}

test('hashText matches the documented reference value', () => {
  assert.equal(hashText('app-1#0'), 3161034658);
});

test('matches the 10,000-key example distribution and movement counts', () => {
  const ring3 = createRing(['app-1', 'app-2', 'app-3'], 100);
  const counts3 = countByServer(ring3, 10000);
  assert.deepEqual(counts3, {
    'app-1': 3535,
    'app-2': 3356,
    'app-3': 3109,
  });

  const ring4 = addServer(ring3, 'app-4');
  const counts4 = countByServer(ring4, 10000);
  assert.deepEqual(counts4, {
    'app-1': 2739,
    'app-2': 2458,
    'app-3': 2214,
    'app-4': 2589,
  });

  let moved = 0;
  for (let i = 0; i < 10000; i += 1) {
    const key = `user-${i}`;
    const before = findServer(ring3, key);
    const after = findServer(ring4, key);
    if (before !== after) {
      moved += 1;
      assert.equal(after, 'app-4');
    }
  }
  assert.equal(moved, 2589);

  let moduloMoved = 0;
  for (let i = 0; i < 10000; i += 1) {
    const h = hashText(`user-${i}`);
    if (h % 3 !== h % 4) {
      moduloMoved += 1;
    }
  }
  assert.equal(moduloMoved, 7470);
});

test('removing a server only moves keys owned by that server', () => {
  const ring4 = createRing(['app-1', 'app-2', 'app-3', 'app-4'], 100);
  const ring3 = removeServer(ring4, 'app-2');

  for (let i = 0; i < 2000; i += 1) {
    const key = `order-${i}`;
    const before = findServer(ring4, key);
    const after = findServer(ring3, key);
    if (before !== 'app-2') {
      assert.equal(after, before);
    } else {
      assert.notEqual(after, 'app-2');
    }
  }
});

test('adding then removing a server yields an identical ring without mutating inputs', () => {
  const original = createRing(['app-1', 'app-2', 'app-3'], 25);
  const snapshot = structuredClone(original);

  const expanded = addServer(original, 'app-4');
  assert.deepEqual(original, snapshot);

  const restored = removeServer(expanded, 'app-4');
  assert.deepEqual(restored, original);
  assert.equal(expanded.points.length, 100);
});

test('server input order does not change the sorted ring', () => {
  const ringA = createRing(['node-c', 'node-a', 'node-b'], 50);
  const ringB = createRing(['node-b', 'node-c', 'node-a'], 50);
  assert.deepEqual(ringA, ringB);
});

test('findServer agrees with linear search across many keys and handles wrap-around', () => {
  const ring = createRing(['alpha', 'beta', 'gamma'], 40);
  for (let i = 0; i < 1000; i += 1) {
    const key = `session-${i}`;
    assert.equal(findServer(ring, key), linearFindServer(ring, key));
  }

  const maxPosition = ring.points[ring.points.length - 1].position;
  let wrapKey = null;
  for (let i = 0; i < 10000; i += 1) {
    const candidate = `wrap-${i}`;
    if (hashText(candidate) > maxPosition) {
      wrapKey = candidate;
      break;
    }
  }
  assert.ok(wrapKey, 'expected to find a key hashing past the last point');
  assert.equal(findServer(ring, wrapKey), ring.points[0].serverId);

  assert.equal(findServer(createRing([], 10), 'any-key'), null);
});

test('invalid inputs throw RangeError with clear messages', () => {
  assert.throws(() => createRing(['a'], 0), RangeError);
  assert.throws(() => createRing(['a'], -5), RangeError);
  assert.throws(() => createRing(['a'], 2.5), RangeError);
  assert.throws(() => createRing(['a', 'b', 'a'], 10), /Duplicate server/);

  const ring = createRing(['a', 'b'], 10);
  assert.throws(() => addServer(ring, 'a'), /already on the ring/);
  assert.throws(() => removeServer(ring, 'missing'), /not on the ring/);
});
