import { countCrossings } from './count-crossings.js';

const COLUMN_WIDTH = 220;
const ROW_HEIGHT = 100;
const ROUNDS = 4;

/**
 * Returns the top-left position of every component, by id, with requests going left to right.
 * A component's column is the fewest connections needed to reach it from any client.
 * Components that no client can reach go in one extra column at the end.
 * Inside a column, components keep the order of the list unless another order has fewer crossings.
 */
export function layoutArchitecture(architecture) {
  const { components, connections } = architecture;
  const found = findColumns(components, connections);
  const lastColumn = Math.max(-1, ...found.values()) + 1;
  const columns = Array.from({ length: lastColumn + 1 }, () => []);
  for (const { id } of components) columns[found.get(id) ?? lastColumn].push(id);

  return reduceCrossings(architecture, columns);
}

function placeColumns(columns) {
  return Object.fromEntries(
    columns.flatMap((ids, column) =>
      ids.map((id, row) => [id, { x: column * COLUMN_WIDTH, y: row * ROW_HEIGHT }])
    )
  );
}

/**
 * Tries other orders inside the columns with the barycenter heuristic: each pass sorts every column
 * by the average height of the neighbours in the column before it. Returns the best positions.
 */
function reduceCrossings(architecture, columns) {
  const neighbours = findNeighbours(architecture);
  let best = placeColumns(columns);
  let fewest = countCrossings(architecture, best);
  let current = columns;

  for (let pass = 0; pass < ROUNDS * 2 && fewest > 0; pass += 1) {
    current = sortColumns(current, neighbours, pass % 2 === 0 ? 1 : -1);
    const positions = placeColumns(current);
    const crossings = countCrossings(architecture, positions);
    if (crossings < fewest) {
      best = positions;
      fewest = crossings;
    }
  }

  return best;
}

function findNeighbours({ components, connections }) {
  const neighbours = new Map(components.map(({ id }) => [id, []]));
  for (const { from, to } of connections) {
    neighbours.get(from)?.push(to);
    neighbours.get(to)?.push(from);
  }
  return neighbours;
}

/** Goes through the columns once, from left to right (step 1) or from right to left (step -1). */
function sortColumns(columns, neighbours, step) {
  const sorted = [...columns];
  const first = step === 1 ? 1 : columns.length - 2;

  for (let column = first; column >= 0 && column < columns.length; column += step) {
    const rows = new Map(sorted[column - step].map((id, row) => [id, row]));
    const heights = new Map(
      sorted[column].map((id, row) => {
        const passed = neighbours.get(id).filter((other) => rows.has(other));
        const total = passed.reduce((sum, other) => sum + rows.get(other), 0);
        // Without a neighbour in that column, the component stays near its own row.
        return [id, passed.length > 0 ? total / passed.length : row];
      })
    );
    sorted[column] = [...sorted[column]].sort((a, b) => heights.get(a) - heights.get(b));
  }

  return sorted;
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
