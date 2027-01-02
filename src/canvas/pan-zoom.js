const MAX_ZOOM = 4;
const ZOOM_STEP = 1.5;
const MOVE_STEP = 0.1;
const WHEEL_STEP = 100; // about one notch of a mouse wheel, in pixels
const WHEEL_UNITS = [1, 16, 100]; // pixels, lines and pages, by deltaMode
const ROUNDING = 1e-9;

const ARROWS = {
  ArrowLeft: [-MOVE_STEP, 0],
  ArrowRight: [MOVE_STEP, 0],
  ArrowUp: [0, -MOVE_STEP],
  ArrowDown: [0, MOVE_STEP],
};

const clamp = (value, lowest, highest) => Math.min(highest, Math.max(lowest, value));

/** Returns a view with this width and the shape of the whole diagram, moved inside its edges. */
function fitView({ x, y, width }, full) {
  const height = (full.height * width) / full.width;
  return {
    x: full.x + clamp(x - full.x, 0, full.width - width),
    y: full.y + clamp(y - full.y, 0, full.height - height),
    width,
    height,
  };
}

function limitWidth(width, full) {
  const closest = full.width / MAX_ZOOM;
  // Without this, a tiny rounding error could leave a view that is almost, but not quite, a limit.
  if (width >= full.width * (1 - ROUNDING)) return full.width;
  if (width <= closest * (1 + ROUNDING)) return closest;
  return width;
}

/**
 * Returns a new view that shows everything `factor` times as large, inside the limits.
 * The point, in the units of the diagram, stays in the same place on the screen.
 */
export function zoomView(view, full, factor, point) {
  const fixed = point ?? { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const width = limitWidth(view.width / factor, full);
  const scale = width / view.width;
  return fitView(
    {
      x: fixed.x - (fixed.x - view.x) * scale,
      y: fixed.y - (fixed.y - view.y) * scale,
      width,
    },
    full
  );
}

/** Returns a new view, moved by dx and dy in the units of the diagram, inside the limits. */
export function moveView(view, full, dx, dy) {
  return fitView({ x: view.x + dx, y: view.y + dy, width: view.width }, full);
}

/**
 * Lets people zoom and move the diagram in the container with buttons, a mouse, a finger or the
 * arrow keys. When the diagram is drawn again, the whole diagram is shown.
 * @param {HTMLElement} container Element that holds the SVG of the diagram.
 * @param {{ zoomIn: HTMLButtonElement, zoomOut: HTMLButtonElement, reset: HTMLButtonElement }} buttons
 */
export function enablePanZoom(container, buttons) {
  let svg = null;
  let full = null;
  let view = null;
  let drag = null;

  const isZoomed = () => view !== null && view.width < full.width;

  function setDisabled(button, disabled) {
    // A disabled button loses the focus, so keyboard users continue on the diagram.
    if (disabled && button === document.activeElement) container.focus({ preventScroll: true });
    button.disabled = disabled;
  }

  function update() {
    container.classList.toggle('is-zoomed', isZoomed());
    container.classList.toggle('is-dragging', drag !== null && drag.moved);
    setDisabled(buttons.zoomIn, view === null || view.width <= full.width / MAX_ZOOM);
    setDisabled(buttons.zoomOut, !isZoomed());
    setDisabled(buttons.reset, !isZoomed());
  }

  function show(nextView) {
    view = nextView;
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.width} ${view.height}`);
    update();
  }

  function readDiagram() {
    svg = container.querySelector('svg');
    full = null;
    view = null;
    drag = null;
    if (svg) {
      const { x, y, width, height } = svg.viewBox.baseVal;
      full = { x, y, width, height };
      view = full;
    }
    update();
  }

  /** Turns the place of the pointer on the screen into a point in the diagram. */
  function toDiagram({ clientX, clientY }) {
    return new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
  }

  function stopDrag(event) {
    if (drag?.pointerId !== event.pointerId) return;
    drag = null;
    update();
  }

  buttons.zoomIn.addEventListener('click', () => show(zoomView(view, full, ZOOM_STEP)));
  buttons.zoomOut.addEventListener('click', () => show(zoomView(view, full, 1 / ZOOM_STEP)));
  buttons.reset.addEventListener('click', () => show(full));

  container.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey || !view) return;
      event.preventDefault();
      const pixels = event.deltaY * WHEEL_UNITS[event.deltaMode];
      const factor = ZOOM_STEP ** -clamp(pixels / WHEEL_STEP, -1, 1);
      show(zoomView(view, full, factor, toDiagram(event)));
    },
    { passive: false }
  );

  container.addEventListener('keydown', (event) => {
    const arrow = ARROWS[event.key];
    const withModifier = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    // While the whole diagram is visible, the arrow keys scroll the page as usual.
    if (!arrow || withModifier || !isZoomed()) return;
    event.preventDefault();
    show(moveView(view, full, arrow[0] * view.width, arrow[1] * view.height));
  });

  container.addEventListener('pointerdown', (event) => {
    if (drag || event.button !== 0 || !isZoomed()) return;
    drag = { pointerId: event.pointerId, point: toDiagram(event), moved: false };
  });

  // On the document, because a fast pointer can leave the diagram before its first movement.
  document.addEventListener('pointermove', (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    if (event.buttons === 0) {
      stopDrag(event);
      return;
    }
    if (!drag.moved) {
      // Waiting for the first movement keeps normal clicks on the diagram working.
      drag.moved = true;
      container.setPointerCapture(event.pointerId);
    }
    // The point that was picked up goes back under the pointer.
    const point = toDiagram(event);
    show(moveView(view, full, drag.point.x - point.x, drag.point.y - point.y));
  });

  document.addEventListener('pointerup', stopDrag);
  document.addEventListener('pointercancel', stopDrag);

  container.tabIndex = 0;
  new MutationObserver(readDiagram).observe(container, { childList: true });
  readDiagram();
}
