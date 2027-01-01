/**
 * Classify components by reachability from healthy clients, excluding failed components.
 * Results preserve the order of architecture.components without mutating the inputs.
 */
export function simulateFailure(architecture, failedIds) {
  const { components, connections } = architecture;
  const outgoing = new Map(components.map(({ id }) => [id, []]));
  const failedSet = new Set(failedIds);

  for (const id of failedSet) {
    if (!outgoing.has(id)) {
      throw new RangeError(`Unknown failed component: ${id}`);
    }
  }

  for (const { from, to } of connections) {
    outgoing.get(from).push(to);
  }

  const reachable = new Set();
  const pending = [];

  for (const { id, type } of components) {
    if (type === 'client' && !failedSet.has(id)) {
      reachable.add(id);
      pending.push(id);
    }
  }

  while (pending.length > 0) {
    const id = pending.pop();
    for (const nextId of outgoing.get(id)) {
      if (!failedSet.has(nextId) && !reachable.has(nextId)) {
        reachable.add(nextId);
        pending.push(nextId);
      }
    }
  }

  const result = { failed: [], working: [], unreachable: [] };

  for (const { id } of components) {
    if (failedSet.has(id)) {
      result.failed.push(id);
    } else if (reachable.has(id)) {
      result.working.push(id);
    } else {
      result.unreachable.push(id);
    }
  }

  return result;
}
