function check(condition, message) {
  if (!condition) throw new RangeError(message);
}

const isWhole = (value, lowest) => Number.isInteger(value) && value >= lowest;

function checkOptions(options) {
  const { arrivals, capacityRps, targetPercent, minServers, maxServers } = options;
  check(Array.isArray(arrivals), 'arrivals must be a list');
  for (let index = 0; index < arrivals.length; index += 1) {
    check(
      Number.isFinite(arrivals[index]) && arrivals[index] >= 0,
      `arrivals[${index}] must be a finite number of 0 or more`
    );
  }
  check(Number.isFinite(capacityRps) && capacityRps > 0, 'capacityRps must be a number above 0');
  check(
    Number.isFinite(targetPercent) && targetPercent >= 1 && targetPercent <= 100,
    'targetPercent must be a number from 1 to 100'
  );
  check(isWhole(minServers, 0), 'minServers must be a whole number of 0 or more');
  check(isWhole(maxServers, 1), 'maxServers must be a whole number of 1 or more');
  check(maxServers >= minServers, 'maxServers must not be below minServers');
  for (const name of ['startupSeconds', 'cooldownSeconds']) {
    check(isWhole(options[name], 0), `${name} must be a whole number of 0 or more`);
  }
}

/** Rounds up, but takes a result that is a whole number except for a tiny rounding error as it is. */
function roundUp(value) {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= nearest * 1e-12 ? nearest : Math.ceil(value);
}

/**
 * Simulates servers that are added when traffic grows and removed when it drops, second by second.
 * New servers need time to start, and requests that the ready servers cannot handle are dropped.
 * @param {object} options
 * @param {number[]} options.arrivals Requests that arrive in each second.
 * @param {number} options.capacityRps Requests one server handles per second. Must be above 0.
 * @param {number} options.targetPercent How busy each server should be, from 1 to 100.
 * @param {number} options.minServers Fewest servers. The simulation begins with this many.
 * @param {number} options.maxServers Most servers, counting those that are still starting.
 * @param {number} options.startupSeconds Seconds until a new server works, but at least until the next one.
 * @param {number} options.cooldownSeconds Seconds to wait after any change before removing servers.
 * @returns {Array<{ second: number, arrivalRps: number, readyServers: number, startingServers: number, wantedServers: number, handledRps: number, droppedRps: number }>}
 *   One entry for each second, with the numbers before servers are ordered or removed in it.
 */
export function simulateAutoscaling(options) {
  checkOptions(options);
  const { arrivals, capacityRps, targetPercent, minServers, maxServers } = options;
  const { startupSeconds, cooldownSeconds } = options;

  let readyServers = minServers;
  let startingServers = 0;
  let orders = []; // { count, readyAt }, for the servers that are still starting
  let lastChange = -Infinity;

  return arrivals.map((arrivalRps, index) => {
    const second = index + 1;

    for (const { count, readyAt } of orders) {
      if (readyAt > second) continue;
      readyServers += count;
      startingServers -= count;
    }
    orders = orders.filter(({ readyAt }) => readyAt > second);

    const handledRps = Math.min(arrivalRps, readyServers * capacityRps);
    const needed = roundUp((arrivalRps * 100) / (capacityRps * targetPercent));
    const wantedServers = Math.min(maxServers, Math.max(minServers, needed));
    const result = {
      second,
      arrivalRps,
      readyServers,
      startingServers,
      wantedServers,
      handledRps,
      droppedRps: arrivalRps - handledRps,
    };

    const missing = wantedServers - readyServers - startingServers;
    if (missing > 0) {
      orders.push({ count: missing, readyAt: second + Math.max(1, startupSeconds) });
      startingServers += missing;
      lastChange = second;
    } else if (missing < 0 && startingServers === 0 && second - lastChange >= cooldownSeconds) {
      readyServers = wantedServers;
      lastChange = second;
    }
    return result;
  });
}
