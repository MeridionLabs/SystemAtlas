const COLUMN_WIDTH = 220;
const ROW_HEIGHT = 100;

/**
 * Returns the top-left position of every component, by id, with requests going left to right.
 * A component's column is the fewest connections needed to reach it from any client.
 * Components that no client can reach go in one extra column at the end.
 */
export function layoutArchitecture({ components, connections }) {
  const columns = findColumns(components, connections);
  const lastColumn = Math.max(-1, ...columns.values()) + 1;
  const rows = new Map();

  return Object.fromEntries(
    components.map(({ id }) => {
      const column = columns.get(id) ?? lastColumn;
      const row = rows.get(column) ?? 0;
      rows.set(column, row + 1);
      return [id, { x: column * COLUMN_WIDTH, y: row * ROW_HEIGHT }];
    })
  );
}

/** Walks outwards from the clients one column at a time. Each id is placed once, so loops end. */
function findColumns(components, connections) {
  const columns = new Map();
  let current = components.filter(({ type }) => type === 'client').map(({ id }) => id);

  for (let column = 0; current.length > 0; column += 1) {
    for (const id of current) columns.set(id, column);

    const reached = new Set(current);
    const next = connections.filter(({ from, to }) => reached.has(from) && !columns.has(to));
    current = [...new Set(next.map(({ to }) => to))];
  }

  return columns;
}
