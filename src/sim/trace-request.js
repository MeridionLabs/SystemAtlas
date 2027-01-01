/**
 * Follows one request from `startId` until a component has no outgoing connections.
 * Returns the ids visited in order and the total latency of those components.
 * Where the path splits, `chooseNext(nextIds, currentId)` picks the next id.
 */
export function traceRequest(architecture, startId, chooseNext = (nextIds) => nextIds[0]) {
  const components = new Map(architecture.components.map((item) => [item.id, item]));

  if (!components.has(startId)) {
    throw new RangeError(`Cannot start at "${startId}" because it does not exist.`);
  }

  const visited = new Set();
  let latencyMs = 0;
  let currentId = startId;

  while (currentId !== undefined) {
    if (visited.has(currentId)) {
      const loop = [...visited, currentId].join(' -> ');
      throw new RangeError(`The request goes back to "${currentId}": ${loop}.`);
    }

    visited.add(currentId);
    latencyMs += components.get(currentId).latencyMs;
    currentId = findNext(architecture.connections, currentId, chooseNext);
  }

  return { path: [...visited], latencyMs };
}

function findNext(connections, currentId, chooseNext) {
  const nextIds = connections.filter(({ from }) => from === currentId).map(({ to }) => to);

  if (nextIds.length < 2) return nextIds[0];

  const chosen = chooseNext([...nextIds], currentId);
  if (!nextIds.includes(chosen)) {
    throw new RangeError(`chooseNext returned "${chosen}", which does not follow "${currentId}".`);
  }

  return chosen;
}
