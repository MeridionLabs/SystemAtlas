function assertNonNegativeInteger(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a whole number of 0 or more`);
  }
}

function assertPositiveInteger(value, name) {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a whole number of 1 or more`);
  }
}

function assertMaxWaiting(value) {
  if (value === Infinity) {
    return;
  }
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError('maxWaiting must be Infinity or a whole number of 0 or more');
  }
}

function assertArrivals(arrivals) {
  if (!Array.isArray(arrivals)) {
    throw new RangeError('arrivals must be a list of whole numbers of 0 or more');
  }
  for (let i = 0; i < arrivals.length; i += 1) {
    const value = arrivals[i];
    if (!Number.isInteger(value) || value < 0) {
      throw new RangeError('arrivals must only contain whole numbers of 0 or more');
    }
  }
}

export function simulateMessageQueue({
  arrivals,
  workers,
  messagesPerWorker,
  maxWaiting = Infinity,
} = {}) {
  assertArrivals(arrivals);
  assertNonNegativeInteger(workers, 'workers');
  assertPositiveInteger(messagesPerWorker, 'messagesPerWorker');
  assertMaxWaiting(maxWaiting);

  const capacityPerSecond = workers * messagesPerWorker;
  const steps = [];
  let waiting = 0;
  let longestQueue = 0;
  let totalDropped = 0;

  for (let i = 0; i < arrivals.length; i += 1) {
    const arrived = arrivals[i];
    const available = waiting + arrived;
    const processed = Math.min(available, capacityPerSecond);
    const remaining = available - processed;
    const dropped = remaining > maxWaiting ? remaining - maxWaiting : 0;
    waiting = remaining - dropped;

    if (waiting > longestQueue) {
      longestQueue = waiting;
    }
    totalDropped += dropped;

    steps.push({
      second: i + 1,
      arrived,
      processed,
      dropped,
      waiting,
    });
  }

  return {
    steps,
    longestQueue,
    totalDropped,
  };
}
