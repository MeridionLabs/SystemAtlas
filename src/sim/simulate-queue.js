/**
 * Create a deterministic pseudo-random number generator returning values in [0, 1).
 * @param {number} seed
 * @returns {() => number}
 */
export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function compareServerSlots(a, b) {
  if (a.freeAtMs !== b.freeAtMs) {
    return a.freeAtMs - b.freeAtMs;
  }
  return a.server - b.server;
}

function siftDown(heap, index) {
  const length = heap.length;
  let current = index;
  while (current < length) {
    const left = current * 2 + 1;
    const right = left + 1;
    let smallest = current;
    if (left < length && compareServerSlots(heap[left], heap[smallest]) < 0) {
      smallest = left;
    }
    if (right < length && compareServerSlots(heap[right], heap[smallest]) < 0) {
      smallest = right;
    }
    if (smallest === current) {
      break;
    }
    const tmp = heap[current];
    heap[current] = heap[smallest];
    heap[smallest] = tmp;
    current = smallest;
  }
}

/**
 * Assign sorted requests to the server that becomes free earliest (ties go to the lowest server).
 * Does not mutate the input list.
 * @param {Array<{ arrivesAtMs: number, serviceMs: number }>} requests
 * @param {number} servers
 * @returns {Array<{ server: number, startsAtMs: number, finishesAtMs: number, waitMs: number }>}
 */
export function scheduleRequests(requests, servers) {
  if (!Number.isInteger(servers) || servers < 1) {
    throw new RangeError('servers must be a whole number of 1 or more');
  }

  const heap = new Array(servers);
  for (let i = 0; i < servers; i += 1) {
    heap[i] = { server: i, freeAtMs: 0 };
  }

  const schedule = new Array(requests.length);
  for (let i = 0; i < requests.length; i += 1) {
    const { arrivesAtMs, serviceMs } = requests[i];
    const slot = heap[0];
    const startsAtMs = arrivesAtMs > slot.freeAtMs ? arrivesAtMs : slot.freeAtMs;
    const finishesAtMs = startsAtMs + serviceMs;
    const waitMs = startsAtMs - arrivesAtMs;

    schedule[i] = {
      server: slot.server,
      startsAtMs,
      finishesAtMs,
      waitMs,
    };

    slot.freeAtMs = finishesAtMs;
    if (servers > 1) {
      siftDown(heap, 0);
    }
  }

  return schedule;
}

function percentile(sorted, fraction) {
  const index = Math.ceil(fraction * sorted.length) - 1;
  return sorted[Math.max(0, index)];
}

/**
 * Simulate random request arrivals and service times on shared servers and report wait percentiles.
 * @param {object} input
 * @param {number} input.arrivalRps Requests arriving per second. Must be a finite number above 0.
 * @param {number} input.capacityRps Requests one server handles per second. Must be finite and above 0.
 * @param {number} [input.servers=1] Number of identical servers. Must be a whole number of 1 or more.
 * @param {number} input.requests Number of requests to simulate. Must be a whole number of 1 or more.
 * @param {() => number} input.random Function returning random numbers in [0, 1).
 * @returns {{ averageWaitMs: number, medianWaitMs: number, p95WaitMs: number, p99WaitMs: number }}
 */
export function simulateQueue({ arrivalRps, capacityRps, servers = 1, requests, random }) {
  if (!Number.isFinite(arrivalRps) || arrivalRps <= 0) {
    throw new RangeError('arrivalRps must be a finite number above 0');
  }
  if (!Number.isFinite(capacityRps) || capacityRps <= 0) {
    throw new RangeError('capacityRps must be a finite number above 0');
  }
  if (!Number.isInteger(servers) || servers < 1) {
    throw new RangeError('servers must be a whole number of 1 or more');
  }
  if (!Number.isInteger(requests) || requests < 1) {
    throw new RangeError('requests must be a whole number of 1 or more');
  }

  const generated = new Array(requests);
  let currentTimeMs = 0;
  for (let i = 0; i < requests; i += 1) {
    currentTimeMs += (-Math.log(1 - random()) / arrivalRps) * 1000;
    const serviceMs = (-Math.log(1 - random()) / capacityRps) * 1000;
    generated[i] = { arrivesAtMs: currentTimeMs, serviceMs };
  }

  const schedule = scheduleRequests(generated, servers);
  const waits = new Float64Array(requests);
  let totalWaitMs = 0;
  for (let i = 0; i < requests; i += 1) {
    const waitMs = schedule[i].waitMs;
    waits[i] = waitMs;
    totalWaitMs += waitMs;
  }

  waits.sort();
  return {
    averageWaitMs: totalWaitMs / requests,
    medianWaitMs: percentile(waits, 0.5),
    p95WaitMs: percentile(waits, 0.95),
    p99WaitMs: percentile(waits, 0.99),
  };
}
