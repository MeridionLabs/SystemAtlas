import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCluster,
  tick,
  stopNode,
  startNode,
  splitNetwork,
} from '../src/labs/leader-election.js';

function advance(cluster, count) {
  let state = cluster;
  for (let i = 0; i < count; i += 1) {
    state = tick(state);
  }
  return state;
}

function getLeaders(cluster) {
  return cluster.nodes.filter((node) => node.online && node.role === 'leader');
}

function assertNoDuplicateTermLeaders(cluster, context) {
  const leadersByTerm = new Map();
  for (const node of cluster.nodes) {
    if (node.role !== 'leader') {
      continue;
    }
    assert.ok(
      !leadersByTerm.has(node.term),
      `Found two leaders (${leadersByTerm.get(node.term)} and ${node.id}) in term ${node.term} (${context})`
    );
    leadersByTerm.set(node.term, node.id);
  }
}

const EXPECTED_NODE_KEYS = ['group', 'id', 'online', 'role', 'term', 'ticksLeft', 'timeout'];

function assertExactNodeKeys(cluster) {
  assert.deepEqual(Object.keys(cluster), ['nodes']);
  for (const node of cluster.nodes) {
    assert.deepEqual(Object.keys(node).sort(), EXPECTED_NODE_KEYS);
  }
}

function freezeCluster(cluster) {
  return Object.freeze({
    nodes: Object.freeze(cluster.nodes.map((node) => Object.freeze({ ...node }))),
  });
}

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomDistinctTimeouts(rng, count) {
  const pool = Array.from({ length: 12 }, (_, index) => index + 2);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

test('createCluster initializes expected node structure and properties', () => {
  const cluster = createCluster([3, 5, 7]);

  assert.deepEqual(cluster, {
    nodes: [
      { id: 0, timeout: 3, ticksLeft: 3, role: 'follower', term: 0, online: true, group: 0 },
      { id: 1, timeout: 5, ticksLeft: 5, role: 'follower', term: 0, online: true, group: 0 },
      { id: 2, timeout: 7, ticksLeft: 7, role: 'follower', term: 0, online: true, group: 0 },
    ],
  });
});

test('issue #108 example 1: failover and node restart', () => {
  let cluster = createCluster([3, 5, 7]);

  cluster = advance(cluster, 3);
  assert.equal(cluster.nodes[0].role, 'leader');
  assert.equal(cluster.nodes[0].term, 1);

  cluster = stopNode(cluster, 0);
  cluster = advance(cluster, 4);
  assert.equal(getLeaders(cluster).length, 0);

  cluster = tick(cluster);
  assert.equal(cluster.nodes[1].role, 'leader');
  assert.equal(cluster.nodes[1].term, 2);

  cluster = startNode(cluster, 0);
  cluster = tick(cluster);
  assert.equal(cluster.nodes[0].role, 'follower');
  assert.equal(cluster.nodes[0].term, 2);
});

test('issue #108 example 2: network partition and healing', () => {
  let cluster = createCluster([3, 5, 7, 9, 11]);

  cluster = advance(cluster, 3);
  assert.equal(cluster.nodes[0].role, 'leader');
  assert.equal(cluster.nodes[0].term, 1);

  cluster = splitNetwork(cluster, [0, 0, 1, 1, 1]);
  cluster = advance(cluster, 8);

  const majorityLeaders = cluster.nodes
    .slice(2)
    .filter((node) => node.role === 'leader' && node.term === 2);
  assert.equal(majorityLeaders.length, 1);
  assert.equal(cluster.nodes[0].role, 'leader');
  assert.equal(cluster.nodes[0].term, 1);

  cluster = splitNetwork(cluster, [0, 0, 0, 0, 0]);
  cluster = tick(cluster);
  assert.equal(cluster.nodes[0].role, 'follower');
  assert.equal(cluster.nodes[0].term, 2);
  assert.equal(getLeaders(cluster).length, 1);
});

test('minority partition cannot elect a leader', () => {
  let cluster = createCluster([2, 3, 4, 5, 6]);
  cluster = splitNetwork(cluster, [0, 0, 1, 1, 1]);

  // Move minority into its own election without a leader
  let minorityOnly = createCluster([2, 3, 4, 5, 6]);
  minorityOnly = splitNetwork(minorityOnly, [0, 0, 1, 2, 3]);
  minorityOnly = advance(minorityOnly, 20);

  assert.equal(getLeaders(minorityOnly).length, 0);
  assert.equal(
    minorityOnly.nodes.every((node) => node.role !== 'leader'),
    true
  );

  // Confirm majority group in the 2/3 split elects a leader while minority does not
  cluster = advance(cluster, 15);
  assert.equal(
    cluster.nodes.slice(0, 2).some((node) => node.role === 'leader'),
    false
  );
  assert.equal(cluster.nodes.slice(2).filter((node) => node.role === 'leader').length, 1);
});

test('offline nodes count toward majority requirement', () => {
  let cluster = createCluster([2, 3, 4]);
  cluster = stopNode(cluster, 1);
  cluster = stopNode(cluster, 2);

  cluster = advance(cluster, 10);
  assert.equal(getLeaders(cluster).length, 0);

  cluster = startNode(cluster, 1);
  cluster = advance(cluster, 5);
  assert.equal(getLeaders(cluster).length, 1);
});

test('stopping and restarting nodes updates state properly', () => {
  let cluster = createCluster([3, 5, 7]);
  cluster = advance(cluster, 3);
  assert.equal(cluster.nodes[0].role, 'leader');

  cluster = stopNode(cluster, 0);
  assert.equal(cluster.nodes[0].online, false);
  assert.equal(cluster.nodes[0].role, 'follower');

  cluster = startNode(cluster, 0);
  assert.equal(cluster.nodes[0].online, true);
  assert.equal(cluster.nodes[0].role, 'follower');
  assert.equal(cluster.nodes[0].ticksLeft, 3);
});

test('higher term leader causes stale leader to step down on heartbeat', () => {
  let cluster = createCluster([2, 4, 6, 8, 10]);
  cluster = advance(cluster, 2);
  cluster = splitNetwork(cluster, [0, 0, 1, 1, 1]);
  cluster = advance(cluster, 10);

  assert.equal(cluster.nodes[0].role, 'leader');
  assert.equal(cluster.nodes[0].term, 1);
  const group1Leader = cluster.nodes.slice(2).find((node) => node.role === 'leader');
  assert.ok(group1Leader);
  assert.equal(group1Leader.term, 2);

  cluster = splitNetwork(cluster, [0, 0, 0, 0, 0]);
  cluster = tick(cluster);

  assert.equal(cluster.nodes[0].role, 'follower');
  assert.equal(cluster.nodes[0].term, 2);
  assert.deepEqual(
    getLeaders(cluster).map((node) => ({ id: node.id, term: node.term })),
    [{ id: group1Leader.id, term: 2 }]
  );
});

test('validation rejects invalid node counts, timeouts, duplicate timeouts, ids, and groups', () => {
  for (const invalid of [null, undefined, '3,5,7', [], [3], [3, 5]]) {
    assert.throws(() => createCluster(invalid), RangeError);
  }

  for (const badTimeout of [1, 0, -1, 1.5, NaN, Infinity, '3', null]) {
    assert.throws(() => createCluster([3, badTimeout, 7]), RangeError);
  }

  assert.throws(() => createCluster([3, 5, 3]), RangeError);

  const cluster = createCluster([3, 5, 7]);
  for (const badId of [-1, 3, 99, '0', null, NaN]) {
    assert.throws(() => stopNode(cluster, badId), RangeError);
    assert.throws(() => startNode(cluster, badId), RangeError);
  }

  for (const badGroups of [
    null,
    undefined,
    [0, 0],
    [0, 0, 0, 0],
    [0, -1, 0],
    [0, 1.5, 0],
    [0, '1', 0],
    [0, NaN, 0],
  ]) {
    assert.throws(() => splitNetwork(cluster, badGroups), RangeError);
  }
});

test('createCluster rejects sparse timeout arrays', () => {
  const withHole = [3, 5, 7];
  delete withHole[1];

  assert.throws(() => createCluster(withHole), RangeError);
  assert.throws(() => createCluster(new Array(3)), RangeError);
});

test('four-node cluster cannot elect a leader in a 2/2 partition', () => {
  let cluster = createCluster([2, 3, 4, 5]);
  cluster = splitNetwork(cluster, [0, 0, 1, 1]);
  cluster = advance(cluster, 20);

  assert.equal(getLeaders(cluster).length, 0);
  assert.equal(
    cluster.nodes.every((node) => node.role !== 'leader'),
    true
  );
});

test('heartbeat timer reset prevents countdown in the same tick', () => {
  let cluster = createCluster([3, 5, 7]);
  cluster = advance(cluster, 3);
  assert.equal(cluster.nodes[0].role, 'leader');

  cluster = tick(cluster);
  assert.equal(cluster.nodes[1].role, 'follower');
  assert.equal(cluster.nodes[1].term, 1);
  assert.equal(cluster.nodes[1].ticksLeft, 5);
  assert.equal(cluster.nodes[2].role, 'follower');
  assert.equal(cluster.nodes[2].term, 1);
  assert.equal(cluster.nodes[2].ticksLeft, 7);
});

test('same-term node votes no and does not reset its timer', () => {
  const cluster = {
    nodes: [
      { id: 0, timeout: 3, ticksLeft: 1, role: 'follower', term: 0, online: true, group: 0 },
      { id: 1, timeout: 5, ticksLeft: 4, role: 'follower', term: 1, online: true, group: 0 },
      { id: 2, timeout: 7, ticksLeft: 6, role: 'follower', term: 1, online: false, group: 0 },
    ],
  };

  const next = tick(cluster);

  assert.equal(next.nodes[0].role, 'candidate');
  assert.equal(next.nodes[0].term, 1);
  assert.equal(next.nodes[0].ticksLeft, 3);
  assert.equal(next.nodes[1].role, 'follower');
  assert.equal(next.nodes[1].term, 1);
  assert.equal(next.nodes[1].ticksLeft, 3);
  assert.equal(getLeaders(next).length, 0);
});

test('candidate steps down immediately on encountering a higher-term node', () => {
  const cluster = {
    nodes: [
      { id: 0, timeout: 3, ticksLeft: 1, role: 'follower', term: 0, online: true, group: 0 },
      { id: 1, timeout: 5, ticksLeft: 5, role: 'follower', term: 5, online: true, group: 0 },
      { id: 2, timeout: 7, ticksLeft: 4, role: 'follower', term: 0, online: true, group: 0 },
    ],
  };

  const next = tick(cluster);

  assert.equal(next.nodes[0].role, 'follower');
  assert.equal(next.nodes[0].term, 5);
  assert.equal(next.nodes[0].ticksLeft, 3);
  assert.equal(next.nodes[1].term, 5);
  assert.equal(next.nodes[1].ticksLeft, 4);
  // Higher-term step-down stops vote requests, so node 2 keeps its old term and countdown.
  assert.equal(next.nodes[2].term, 0);
  assert.equal(next.nodes[2].ticksLeft, 3);
});

test('all exported operations preserve the exact cluster and node properties', () => {
  const initial = createCluster([3, 5, 7]);
  assertExactNodeKeys(initial);

  const afterTick = advance(initial, 3);
  assertExactNodeKeys(afterTick);

  const afterStop = stopNode(afterTick, 0);
  assertExactNodeKeys(afterStop);

  const afterStart = startNode(afterStop, 0);
  assertExactNodeKeys(afterStart);

  const afterSplit = splitNetwork(afterStart, [0, 1, 1]);
  assertExactNodeKeys(afterSplit);
});

test('all exported functions leave deeply frozen input clusters unchanged', () => {
  const original = freezeCluster(createCluster([3, 5, 7]));
  const snapshot = structuredClone(original);

  tick(original);
  stopNode(original, 1);
  startNode(original, 1);
  splitNetwork(original, [0, 1, 1]);

  assert.deepEqual(original, snapshot);
});

test('200 deterministic randomized runs keep safety and converge within 40 ticks', () => {
  const RUNS = 200;

  for (let seed = 1; seed <= RUNS; seed += 1) {
    const rng = createSeededRandom(seed);
    const nodeCount = 3 + Math.floor(rng() * 5); // 3 to 7 nodes
    const timeouts = randomDistinctTimeouts(rng, nodeCount);
    let cluster = createCluster(timeouts);

    const steps = 25 + Math.floor(rng() * 25);
    for (let step = 0; step < steps; step += 1) {
      const action = rng();
      if (action < 0.1) {
        const id = Math.floor(rng() * nodeCount);
        cluster = stopNode(cluster, id);
      } else if (action < 0.2) {
        const id = Math.floor(rng() * nodeCount);
        cluster = startNode(cluster, id);
      } else if (action < 0.3) {
        const groupCount = 1 + Math.floor(rng() * 3);
        const groups = Array.from({ length: nodeCount }, () => Math.floor(rng() * groupCount));
        cluster = splitNetwork(cluster, groups);
      }

      cluster = tick(cluster);
      assertNoDuplicateTermLeaders(cluster, `seed=${seed}, step=${step}`);
    }

    // Bring offline nodes back online and reconnect all nodes into group 0
    for (let id = 0; id < nodeCount; id += 1) {
      if (!cluster.nodes[id].online) {
        cluster = startNode(cluster, id);
      }
    }
    cluster = splitNetwork(
      cluster,
      Array.from({ length: nodeCount }, () => 0)
    );

    let converged = false;
    for (let t = 1; t <= 40; t += 1) {
      cluster = tick(cluster);
      assertNoDuplicateTermLeaders(cluster, `seed=${seed}, healTick=${t}`);
      const leaderCount = getLeaders(cluster).length;
      if (!converged && leaderCount === 1) {
        converged = true;
      } else if (converged) {
        assert.equal(
          leaderCount,
          1,
          `seed=${seed} failed to maintain exactly one leader at healTick=${t}`
        );
      }
    }

    assert.equal(converged, true, `seed=${seed} did not elect a leader within 40 ticks`);
  }
});
