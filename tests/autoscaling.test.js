import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateAutoscaling } from '../src/sim/autoscaling.js';
import { createRandom } from '../src/sim/simulate-queue.js';

const example = {
  arrivals: [100, 400, 400, 400, 100, 100, 100, 100],
  capacityRps: 100,
  targetPercent: 50,
  minServers: 2,
  maxServers: 6,
  startupSeconds: 2,
  cooldownSeconds: 5,
};

const run = (changes) => simulateAutoscaling({ ...example, ...changes });
const column = (changes, name) => run(changes).map((entry) => entry[name]);

test('the example gives the listed numbers', () => {
  const rows = [
    [1, 100, 2, 0, 2, 100, 0],
    [2, 400, 2, 0, 6, 200, 200],
    [3, 400, 2, 4, 6, 200, 200],
    [4, 400, 6, 0, 6, 400, 0],
    [5, 100, 6, 0, 2, 100, 0],
    [6, 100, 6, 0, 2, 100, 0],
    [7, 100, 6, 0, 2, 100, 0],
    [8, 100, 2, 0, 2, 100, 0],
  ];
  assert.deepEqual(
    run(),
    rows.map(([second, arrivalRps, readyServers, startingServers, wantedServers, ...rest]) => ({
      second,
      arrivalRps,
      readyServers,
      startingServers,
      wantedServers,
      handledRps: rest[0],
      droppedRps: rest[1],
    }))
  );
});

test('rounding errors do not add a server', () => {
  const changes = { minServers: 1, maxServers: 100 };
  const wanted = (arrivalRps, capacityRps, targetPercent) =>
    column({ ...changes, arrivals: [arrivalRps], capacityRps, targetPercent }, 'wantedServers')[0];

  assert.equal(wanted(116, 100, 58), 2);
  assert.equal(wanted(117, 100, 58), 3);
  for (let servers = 1; servers <= 100; servers += 1) {
    for (const capacityRps of [0.1, 0.7, 3.3, 100]) {
      for (const percent of [7, 29, 58, 100]) {
        const arrivalRps = (servers * capacityRps * percent) / 100;
        assert.equal(wanted(arrivalRps, capacityRps, percent), servers);
      }
    }
  }
  assert.equal(wanted(Number.MIN_VALUE, 1, 100), 1);
});

test('servers that are starting are not ordered again, but more can be added', () => {
  const changes = { arrivals: [100, 200, 300, 300, 300, 300], startupSeconds: 3, minServers: 1 };
  assert.deepEqual(column(changes, 'startingServers'), [0, 1, 3, 4, 2, 0]);
  assert.deepEqual(column(changes, 'readyServers'), [1, 1, 1, 2, 4, 6]);
});

test('without a start time, new servers are ready in the next second', () => {
  const changes = { arrivals: [400, 400, 400], startupSeconds: 0 };
  assert.deepEqual(column(changes, 'readyServers'), [2, 6, 6]);
  assert.deepEqual(column(changes, 'startingServers'), [0, 0, 0]);
  assert.deepEqual(run({ ...changes, startupSeconds: 1 }), run(changes));
});

test('no server is removed while another one is starting', () => {
  const changes = { arrivals: [200, 300, 0, 0, 0, 0], startupSeconds: 3, cooldownSeconds: 0 };
  // Ordered in seconds 1 and 2, two each, so the last ones are ready in second 5.
  assert.deepEqual(column(changes, 'readyServers'), [2, 2, 2, 4, 6, 2]);
});

test('removing servers also begins a new wait', () => {
  const changes = { arrivals: [300, 300, 200, 100, 100, 100, 100], startupSeconds: 0 };
  assert.deepEqual(
    column({ ...changes, cooldownSeconds: 2 }, 'readyServers'),
    [2, 6, 6, 4, 4, 2, 2]
  );
});

test('the number of servers stays inside the limits', () => {
  const random = createRandom(107);
  const whole = (lowest, highest) => lowest + Math.floor(random() * (highest - lowest + 1));

  for (let round = 0; round < 300; round += 1) {
    const minServers = whole(0, 4);
    const maxServers = whole(Math.max(1, minServers), 12);
    const entries = run({
      arrivals: Array.from({ length: 60 }, () => whole(0, 1500)),
      targetPercent: whole(1, 100),
      minServers,
      maxServers,
      startupSeconds: whole(0, 6),
      cooldownSeconds: whole(0, 6),
    });
    for (const entry of entries) {
      assert.ok(entry.readyServers >= minServers);
      assert.ok(entry.readyServers + entry.startingServers <= maxServers);
      assert.ok(entry.wantedServers >= minServers && entry.wantedServers <= maxServers);
      assert.ok(entry.startingServers >= 0);
      assert.ok(entry.handledRps <= entry.readyServers * example.capacityRps);
      assert.equal(entry.handledRps + entry.droppedRps, entry.arrivalRps);
    }
  }
});

test('an empty list gives an empty list, and the options are not changed', () => {
  assert.deepEqual(run({ arrivals: [] }), []);
  const options = Object.freeze({ ...example, arrivals: Object.freeze([...example.arrivals]) });
  simulateAutoscaling(options);
  assert.deepEqual(options, example);
});

test('wrong values throw a RangeError that names the option', () => {
  const wrong = {
    arrivals: [undefined, 5, [1, -1], [NaN], [Infinity], ['5'], new Array(2)],
    capacityRps: [undefined, 0, -1, NaN, Infinity, '100'],
    targetPercent: [undefined, 0, 0.5, 101, NaN, '50'],
    minServers: [undefined, -1, 1.5, NaN, '2'],
    maxServers: [undefined, 0, 1, 6.5, Infinity, '6'],
    startupSeconds: [undefined, -1, 0.5, Infinity, '2'],
    cooldownSeconds: [undefined, -1, 0.5, Infinity, '5'],
  };
  for (const [name, values] of Object.entries(wrong)) {
    for (const value of values) {
      assert.throws(
        () => run({ [name]: value }),
        (error) => error instanceof RangeError && error.message.startsWith(name),
        `${name}: ${String(value)}`
      );
    }
  }
});
