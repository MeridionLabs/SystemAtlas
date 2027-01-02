export const BOX_WIDTH = 140;
export const BOX_HEIGHT = 60;

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const PADDING = 20;

export function shortenName(name) {
  return name.length <= 13 ? name : `${name.slice(0, 11)}…`;
}

export function getConnectionLine(fromPosition, toPosition) {
  const fromCentre = {
    x: fromPosition.x + BOX_WIDTH / 2,
    y: fromPosition.y + BOX_HEIGHT / 2,
  };
  const toCentre = {
    x: toPosition.x + BOX_WIDTH / 2,
    y: toPosition.y + BOX_HEIGHT / 2,
  };

  const dx = toCentre.x - fromCentre.x;
  const dy = toCentre.y - fromCentre.y;

  if (dx === 0 && dy === 0) {
    return {
      x1: fromCentre.x,
      y1: fromCentre.y,
      x2: fromCentre.x,
      y2: fromCentre.y,
    };
  }

  const distanceScale = (width, height, deltaX, deltaY) => {
    const horizontal = deltaX === 0 ? Number.POSITIVE_INFINITY : width / Math.abs(deltaX);
    const vertical = deltaY === 0 ? Number.POSITIVE_INFINITY : height / Math.abs(deltaY);
    return Math.min(horizontal, vertical);
  };

  const fromScale = distanceScale(BOX_WIDTH / 2, BOX_HEIGHT / 2, dx, dy);
  const toScale = distanceScale(BOX_WIDTH / 2, BOX_HEIGHT / 2, -dx, -dy);

  return {
    x1: fromCentre.x + dx * fromScale,
    y1: fromCentre.y + dy * fromScale,
    x2: toCentre.x - dx * toScale,
    y2: toCentre.y - dy * toScale,
  };
}

function createSvgElement(tagName, attributes = {}) {
  const element = document.createElementNS(SVG_NAMESPACE, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, String(value));
  }
  return element;
}

function createMarker(svg) {
  const defs = createSvgElement('defs');
  const marker = createSvgElement('marker', {
    id: 'architecture-arrowhead',
    markerWidth: 10,
    markerHeight: 7,
    refX: 10,
    refY: 3.5,
    orient: 'auto',
    markerUnits: 'strokeWidth',
  });
  const arrowhead = createSvgElement('path', {
    d: 'M 0 0 L 10 3.5 L 0 7 Z',
    class: 'architecture-arrowhead',
  });
  marker.appendChild(arrowhead);
  defs.appendChild(marker);
  svg.appendChild(defs);
}

function calculateViewBox(architecture, positions) {
  const placedComponents = architecture.components.filter((component) =>
    Object.prototype.hasOwnProperty.call(positions, component.id)
  );

  if (placedComponents.length === 0) {
    return '0 0 40 40';
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const component of placedComponents) {
    const position = positions[component.id];
    minX = Math.min(minX, position.x);
    minY = Math.min(minY, position.y);
    maxX = Math.max(maxX, position.x + BOX_WIDTH);
    maxY = Math.max(maxY, position.y + BOX_HEIGHT);
  }

  const x = minX - PADDING;
  const y = minY - PADDING;
  const width = maxX - minX + PADDING * 2;
  const height = maxY - minY + PADDING * 2;
  return `${x} ${y} ${width} ${height}`;
}

export function renderArchitecture(
  container,
  architecture,
  positions,
  { failed = [], unreachable = [] } = {}
) {
  const failedIds = new Set(failed);
  const unreachableIds = new Set(unreachable);
  const isUnavailable = (id) => failedIds.has(id) || unreachableIds.has(id);

  const svg = createSvgElement('svg', {
    class: 'architecture-svg',
    viewBox: calculateViewBox(architecture, positions),
    role: 'img',
    'aria-label': `Architecture diagram with ${architecture.components.length} components and ${architecture.connections.length} connections`,
  });
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  createMarker(svg);

  for (const connection of architecture.connections) {
    const fromPosition = positions[connection.from];
    const toPosition = positions[connection.to];
    if (!fromPosition || !toPosition) continue;

    const line = getConnectionLine(fromPosition, toPosition);
    const lineElement = createSvgElement('line', {
      x1: line.x1,
      y1: line.y1,
      x2: line.x2,
      y2: line.y2,
      class:
        isUnavailable(connection.from) || isUnavailable(connection.to)
          ? 'architecture-connection architecture-connection-unavailable'
          : 'architecture-connection',
      'marker-end': 'url(#architecture-arrowhead)',
    });
    svg.appendChild(lineElement);
  }

  for (const component of architecture.components) {
    const position = positions[component.id];
    if (!position) continue;

    const state = failedIds.has(component.id)
      ? 'failed'
      : unreachableIds.has(component.id)
        ? 'unreachable'
        : 'working';

    const group = createSvgElement('g', {
      class: 'architecture-component',
      'data-component-id': component.id,
    });
    const box = createSvgElement('rect', {
      x: position.x,
      y: position.y,
      width: BOX_WIDTH,
      height: BOX_HEIGHT,
      rx: 8,
      class:
        state === 'working' ? 'architecture-box' : `architecture-box architecture-box-${state}`,
    });
    const idText = createSvgElement('text', {
      x: position.x + BOX_WIDTH / 2,
      y: position.y + 25,
      class: 'architecture-id',
      'text-anchor': 'middle',
    });
    idText.textContent = shortenName(component.id);

    const typeText = createSvgElement('text', {
      x: position.x + BOX_WIDTH / 2,
      y: position.y + 43,
      class: 'architecture-type',
      'text-anchor': 'middle',
    });
    typeText.textContent =
      state === 'failed' ? 'Failed' : state === 'unreachable' ? 'Not reachable' : component.type;

    const title = createSvgElement('title');
    title.textContent = component.id;

    group.appendChild(title);
    group.appendChild(box);
    group.appendChild(idText);
    group.appendChild(typeText);
    svg.appendChild(group);
  }

  container.replaceChildren(svg);
}
