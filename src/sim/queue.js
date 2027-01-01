/**
 * Calculates how long requests wait, on average, when several identical servers share one queue.
 *
 * Requests arrive at random moments, so some arrive while every server is busy and have to wait.
 * The wait grows very quickly as the servers get close to their limit, even before they are full.
 *
 * This uses the M/M/c queue formula, where `c` is the number of servers:
 *
 * 1. `load` is how many servers' worth of work arrives: arrivals ÷ the capacity of one server.
 * 2. `utilization` is the share of time the servers are busy: load ÷ servers.
 * 3. `waitChance` is the chance that a new request finds every server busy (the Erlang C formula).
 * 4. The average wait is `waitChance` ÷ the spare capacity. Less spare capacity means a longer wait.
 *
 * At a utilization of 1 or more there is no spare capacity, so the queue never stops growing and
 * both times are `Infinity`. Results are not rounded.
 *
 * @see https://en.wikipedia.org/wiki/M/M/c_queue
 *
 * @param {object} input
 * @param {number} input.arrivalRps Requests arriving each second. Must be 0 or more.
 * @param {number} input.capacityRps Requests that one server can finish each second. Must be above 0.
 * @param {number} [input.servers=1] Number of identical servers. Must be a whole number of 1 or more.
 * @returns {{ utilization: number, averageWaitMs: number, averageTimeMs: number }}
 *   - `utilization`: how busy the servers are, where 0.8 means 80%.
 *   - `averageWaitMs`: average time a request waits before a server starts it.
 *   - `averageTimeMs`: average wait plus the time to handle the request.
 * @throws {RangeError} If an input is not valid. The message names the input.
 *
 * @example
 * calculateQueue({ arrivalRps: 80, capacityRps: 100 });
 * // About: { utilization: 0.8, averageWaitMs: 40, averageTimeMs: 50 }
 */
export function calculateQueue({ arrivalRps, capacityRps, servers = 1 }) {
  if (!Number.isFinite(arrivalRps) || arrivalRps < 0) {
    throw new RangeError('arrivalRps must be a finite number of 0 or more');
  }
  if (!Number.isFinite(capacityRps) || capacityRps <= 0) {
    throw new RangeError('capacityRps must be a finite number above 0');
  }
  if (!Number.isInteger(servers) || servers < 1) {
    throw new RangeError('servers must be a whole number of 1 or more');
  }

  const load = arrivalRps / capacityRps;
  const utilization = load / servers;

  if (utilization >= 1) {
    return { utilization, averageWaitMs: Infinity, averageTimeMs: Infinity };
  }

  // Adding one server at a time avoids the huge factorials in the textbook formula, which are too
  // big for a JavaScript number once there are more than 170 servers.
  let blocked = 1;
  for (let n = 1; n <= servers; n += 1) {
    blocked = (load * blocked) / (n + load * blocked);
  }

  const waitChance = blocked / (1 - utilization * (1 - blocked));
  const spareRps = servers * capacityRps - arrivalRps;
  const averageWaitMs = (waitChance / spareRps) * 1000;
  const averageTimeMs = averageWaitMs + 1000 / capacityRps;

  return { utilization, averageWaitMs, averageTimeMs };
}
