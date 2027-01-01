/**
 * Find structural mistakes in an architecture without changing it.
 * Mistakes are returned in check order; reachability follows directed connections.
 */
export function validateArchitecture({ components, connections }) {
  const mistakes = [];
  const neighbours = new Map();
  const duplicateIds = new Set();
  const clients = new Set();

  for (const { id, type } of components) {
    if (neighbours.has(id)) {
      duplicateIds.add(id);
    } else {
      neighbours.set(id, []);
    }

    if (type === 'client') clients.add(id);
  }

  for (const id of duplicateIds) {
    mistakes.push({
      code: 'duplicate-id',
      message: `More than one component uses the ID "${id}".`,
      ids: [id],
    });
  }

  const selfConnections = [];
  for (const { from, to } of connections) {
    const unknown = [...new Set([from, to])].filter((id) => !neighbours.has(id));

    if (unknown.length > 0) {
      mistakes.push({
        code: 'unknown-component',
        message: `Connection ${from} -> ${to} uses ${unknown.length === 1 ? 'an unknown component' : 'unknown components'}`,
        ids: unknown,
      });
    } else {
      neighbours.get(from).push(to);
    }

    if (from === to) {
      selfConnections.push({
        code: 'self-connection',
        message: `Component "${from}" is connected to itself.`,
        ids: [from],
      });
    }
  }

  for (const mistake of selfConnections) mistakes.push(mistake);

  if (clients.size === 0) {
    mistakes.push({
      code: 'missing-client',
      message: 'Add a client component so requests have a starting point.',
      ids: [],
    });
    return mistakes;
  }

  // Mark IDs when adding them to the stack so cycles and shared paths are safe.
  const reached = new Set(clients);
  const pending = [...clients];
  while (pending.length > 0) {
    const id = pending.pop();
    for (const next of neighbours.get(id)) {
      if (!reached.has(next)) {
        reached.add(next);
        pending.push(next);
      }
    }
  }

  for (const id of neighbours.keys()) {
    if (!reached.has(id)) {
      mistakes.push({
        code: 'unreachable',
        message: `Component "${id}" cannot be reached from any client. Check its incoming connections.`,
        ids: [id],
      });
    }
  }

  return mistakes;
}
