import test from 'node:test';
import assert from 'node:assert/strict';
import { simulateMessageQueue } from '../src/labs/message-queue.js';

function assertConservation(arrivals, result) {
  const totalArrived = arrivals.reduce((sum, n) => sum + n, 0);
  const totalProcessed = result.steps.reduce((sum, s) => sum + s.processed, 0);
  const totalDroppedFromSteps = result.steps.reduce((sum, s) => sum + s.dropped, 0);
  const finalWaiting = result.steps.length > 0 ? result.steps[result.steps.length - 1].waiting : 0;

  assert.equal(result.totalDropped, totalDroppedFromSteps);
  assert.equal(totalArrived, totalProcessed + result.totalDropped + finalWaiting);
}

test('matches the unbounded burst example', () => {
  const arrivals = [5, 5, 20, 0, 0, 0];
  const result = simulateMessageQueue({
    arrivals,
    workers: 2,
    messagesPerWorker: 4,
  });

  assert.deepEqual(result, {
    steps: [
      { second: 1, arrived: 5, processed: 5, dropped: 0, waiting: 0 },
      { second: 2, arrived: 5, processed: 5, dropped: 0, waiting: 0 },
      { second: 3, arrived: 20, processed: 8, dropped: 0, waiting: 12 },
      { second: 4, arrived: 0, processed: 8, dropped: 0, waiting: 4 },
      { second: 5, arrived: 0, processed: 4, dropped: 0, waiting: 0 },
      { second: 6, arrived: 0, processed: 0, dropped: 0, waiting: 0 },
    ],
    longestQueue: 12,
    totalDropped: 0,
  });
  assertConservation(arrivals, result);
});

test('matches the bounded queue example with maxWaiting = 10', () => {
  const arrivals = [5, 5, 20, 0, 0, 0];
  const result = simulateMessageQueue({
    arrivals,
    workers: 2,
    messagesPerWorker: 4,
    maxWaiting: 10,
  });

  assert.deepEqual(result, {
    steps: [
      { second: 1, arrived: 5, processed: 5, dropped: 0, waiting: 0 },
      { second: 2, arrived: 5, processed: 5, dropped: 0, waiting: 0 },
      { second: 3, arrived: 20, processed: 8, dropped: 2, waiting: 10 },
      { second: 4, arrived: 0, processed: 8, dropped: 0, waiting: 2 },
      { second: 5, arrived: 0, processed: 2, dropped: 0, waiting: 0 },
      { second: 6, arrived: 0, processed: 0, dropped: 0, waiting: 0 },
    ],
    longestQueue: 10,
    totalDropped: 2,
  });
  assertConservation(arrivals, result);
});

test('with 0 workers nothing is processed and the queue keeps growing', () => {
  const arrivals = [3, 0, 5, 2];
  const result = simulateMessageQueue({
    arrivals,
    workers: 0,
    messagesPerWorker: 4,
  });

  assert.deepEqual(result, {
    steps: [
      { second: 1, arrived: 3, processed: 0, dropped: 0, waiting: 3 },
      { second: 2, arrived: 0, processed: 0, dropped: 0, waiting: 3 },
      { second: 3, arrived: 5, processed: 0, dropped: 0, waiting: 8 },
      { second: 4, arrived: 2, processed: 0, dropped: 0, waiting: 10 },
    ],
    longestQueue: 10,
    totalDropped: 0,
  });
  assertConservation(arrivals, result);
});

test('an empty arrivals list returns no steps with longestQueue and totalDropped of 0', () => {
  const result = simulateMessageQueue({
    arrivals: [],
    workers: 2,
    messagesPerWorker: 5,
  });

  assert.deepEqual(result, {
    steps: [],
    longestQueue: 0,
    totalDropped: 0,
  });
  assertConservation([], result);
});

test('maxWaiting of 0 drops all unprocessed messages immediately', () => {
  const arrivals = [10, 4, 9];
  const result = simulateMessageQueue({
    arrivals,
    workers: 1,
    messagesPerWorker: 5,
    maxWaiting: 0,
  });

  assert.deepEqual(result, {
    steps: [
      { second: 1, arrived: 10, processed: 5, dropped: 5, waiting: 0 },
      { second: 2, arrived: 4, processed: 4, dropped: 0, waiting: 0 },
      { second: 3, arrived: 9, processed: 5, dropped: 4, waiting: 0 },
    ],
    longestQueue: 0,
    totalDropped: 9,
  });
  assertConservation(arrivals, result);
});

test('does not mutate the arrivals array', () => {
  const arrivals = [5, 10, 0, 3];
  const snapshot = [...arrivals];

  simulateMessageQueue({
    arrivals,
    workers: 1,
    messagesPerWorker: 4,
    maxWaiting: 5,
  });

  assert.deepEqual(arrivals, snapshot);
});

test('conservation holds across varied arrival, worker and queue limit scenarios', () => {
  const cases = [
    { arrivals: [0, 0, 0], workers: 1, messagesPerWorker: 1, maxWaiting: 0 },
    { arrivals: [12, 8, 15, 1, 0], workers: 2, messagesPerWorker: 3, maxWaiting: 4 },
    { arrivals: [100, 50, 25], workers: 0, messagesPerWorker: 10, maxWaiting: 60 },
    { arrivals: [7, 7, 7, 7], workers: 3, messagesPerWorker: 2, maxWaiting: Infinity },
  ];

  for (const input of cases) {
    const result = simulateMessageQueue(input);
    assertConservation(input.arrivals, result);
  }
});

const validInput = {
  arrivals: [5, 5],
  workers: 2,
  messagesPerWorker: 4,
  maxWaiting: 10,
};

const wrongInputs = {
  arrivals: [
    null,
    undefined,
    '5',
    123,
    [-1],
    [1.5],
    [NaN],
    [Infinity],
    ['5'],
    [null],
    // eslint-disable-next-line no-sparse-arrays
    [1, , 2],
  ],
  workers: [-1, 1.5, NaN, Infinity, -Infinity, '2', null, undefined],
  messagesPerWorker: [0, -1, 1.5, NaN, Infinity, -Infinity, '4', null, undefined],
  maxWaiting: [-1, 1.5, NaN, -Infinity, '10', null],
};

for (const [name, values] of Object.entries(wrongInputs)) {
  test(`wrong ${name} throws a RangeError that names it`, () => {
    for (const value of values) {
      assert.throws(
        () => simulateMessageQueue({ ...validInput, [name]: value }),
        { name: 'RangeError', message: new RegExp(`^${name} `) },
        `${name}: ${String(value)} (${typeof value})`
      );
    }
  });
}
