import { validateArchitecture } from './validate-architecture.js';

/**
 * Sends `requestsPerSecond` through the architecture and returns what every component receives,
 * handles and drops. `maxRps` and `bottleneck` describe the design itself: the most requests per
 * second it can take without dropping any, and the component that reaches its limit first.
 */
export function simulateTraffic(architecture, requestsPerSecond) {
  if (!Number.isFinite(requestsPerSecond) || requestsPerSecond < 0) {
    throw new RangeError('requestsPerSecond must be a finite number of 0 or more.');
  }

  const mistakes = validateArchitecture(architecture);
  const mistake = mistakes.find(({ code }) => code !== 'unreachable');
  if (mistake) throw new RangeError(mistake.message);

  const unreachable = new Set(mistakes.flatMap(({ ids }) => ids));
  const order = sortByFlow(architecture, unreachable);

  const incoming = sendRequests(order, requestsPerSecond, ({ capacityRps }) => capacityRps);
  const components = architecture.components.map(({ id, capacityRps }) => {
    const incomingRps = incoming.get(id) ?? 0;
    const handledRps = Math.min(incomingRps, capacityRps);
    return { id, incomingRps, handledRps, droppedRps: round(incomingRps - handledRps) };
  });

  return { ...findLimit(architecture, order), components };
}

/**
 * Until a component is full, it always receives the same share of all requests. The one that
 * fills up first is therefore the one with the least capacity for its share.
 */
function findLimit({ components }, order) {
  const shares = sendRequests(order, 1, () => Infinity);
  let maxRps = Infinity;
  let bottleneck;

  for (const { id, capacityRps } of components) {
    if (!shares.has(id)) continue;

    const limit = round(capacityRps / shares.get(id));
    if (limit < maxRps) {
      maxRps = limit;
      bottleneck = id;
    }
  }

  return { maxRps, bottleneck };
}

/** Returns the requests that arrive at each component, by id. `order` comes from sortByFlow. */
function sendRequests(order, requestsPerSecond, getCapacity) {
  const clients = order.filter(({ type }) => type === 'client');
  const incoming = new Map(order.map(({ id }) => [id, 0]));
  for (const { id } of clients) incoming.set(id, requestsPerSecond / clients.length);

  for (const component of order) {
    const { id, type, nextIds } = component;
    const received = round(incoming.get(id));
    incoming.set(id, received);

    const handled = Math.min(received, getCapacity(component));
    const isShared = type === 'client' || type === 'load-balancer';
    const sent = isShared ? handled / nextIds.length : handled;
    for (const nextId of nextIds) incoming.set(nextId, incoming.get(nextId) + sent);
  }

  return incoming;
}

/**
 * Returns the components that clients can reach, each with its `nextIds` and placed after every
 * component that sends requests to it. Throws a RangeError if requests can go around in a loop.
 */
function sortByFlow({ components, connections }, unreachable) {
  const waiting = new Map();
  for (const component of components) {
    if (!unreachable.has(component.id)) {
      waiting.set(component.id, { ...component, nextIds: [], sources: 0 });
    }
  }

  for (const { from, to } of connections) {
    if (!waiting.has(from)) continue;
    waiting.get(from).nextIds.push(to);
    waiting.get(to).sources += 1;
  }

  const order = [...waiting.values()].filter(({ sources }) => sources === 0);
  // The list grows while it is being read.
  for (const { id, nextIds } of order) {
    waiting.delete(id);
    for (const nextId of nextIds) {
      const next = waiting.get(nextId);
      next.sources -= 1;
      if (next.sources === 0) order.push(next);
    }
  }

  if (waiting.size > 0) {
    throw new RangeError(
      `Requests can go around in a loop: ${findLoop(connections, waiting).join(' -> ')}.`
    );
  }

  return order;
}

/** Walks backwards through components that all wait for another one, until one comes up again. */
function findLoop(connections, waiting) {
  const path = [];
  let [id] = waiting.keys();

  while (!path.includes(id)) {
    path.unshift(id);
    id = connections.find(({ from, to }) => to === path[0] && waiting.has(from)).from;
  }

  return [id, ...path.slice(0, path.indexOf(id) + 1)];
}

/** Removes tiny rounding errors, so that ten times a tenth of the requests is all of them. */
function round(value) {
  return Number(value.toPrecision(12));
}
