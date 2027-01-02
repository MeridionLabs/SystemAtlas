/** Above 0 when the point is on one side of the line from start to end, below 0 on the other side. */
function sideOfLine(start, end, point) {
  return Math.sign(
    (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x)
  );
}

/** Lines that only touch, or lie on top of each other, do not cross: one side is then 0. */
function linesCross(a, b) {
  return (
    sideOfLine(a.start, a.end, b.start) * sideOfLine(a.start, a.end, b.end) < 0 &&
    sideOfLine(b.start, b.end, a.start) * sideOfLine(b.start, b.end, a.end) < 0
  );
}

/**
 * Returns how many pairs of connections cross, as straight lines between their components.
 * Connections that share a component never cross. A connection without both positions is left out.
 */
export function countCrossings({ connections }, positions) {
  const lines = connections
    .filter(({ from, to }) => Object.hasOwn(positions, from) && Object.hasOwn(positions, to))
    .map(({ from, to }) => ({ from, to, start: positions[from], end: positions[to] }));

  let crossings = 0;
  lines.forEach((a, index) => {
    for (const b of lines.slice(index + 1)) {
      const shared = a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to;
      if (!shared && linesCross(a, b)) crossings += 1;
    }
  });
  return crossings;
}
