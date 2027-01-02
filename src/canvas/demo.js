import { initFailureControls } from './failure-controls.js';
import { enablePanZoom } from './pan-zoom.js';
import { renderArchitecture } from './render-architecture.js';
import { architectureToText } from './architecture-file.js';
import { initThemeToggle } from '../ui/theme-toggle.js';

function initDownloadButton() {
  const downloadButton = document.getElementById('download-design');
  if (!downloadButton) return;

  downloadButton.addEventListener('click', () => {
    const fileText = architectureToText(architecture);
    const blob = new Blob([fileText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = 'architecture.json';

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}
const architecture = {
  components: [
    { id: 'client', type: 'client', latencyMs: 0, capacityRps: 10000 },
    { id: 'load-balancer', type: 'load-balancer', latencyMs: 2, capacityRps: 5000 },
    { id: 'app-1', type: 'server', latencyMs: 20, capacityRps: 500 },
    { id: 'app-2', type: 'server', latencyMs: 25, capacityRps: 500 },
    { id: 'database', type: 'database', latencyMs: 10, capacityRps: 1000 },
  ],
  connections: [
    { from: 'client', to: 'load-balancer' },
    { from: 'load-balancer', to: 'app-1' },
    { from: 'load-balancer', to: 'app-2' },
    { from: 'app-1', to: 'database' },
    { from: 'app-2', to: 'database' },
  ],
};

const desktopPositions = {
  client: { x: 0, y: 0 },
  'load-balancer': { x: 220, y: 0 },
  'app-1': { x: 440, y: 0 },
  'app-2': { x: 440, y: 100 },
  database: { x: 660, y: 0 },
};

// A compact, two-column layout keeps the labels legible on narrow screens.
const mobilePositions = {
  client: { x: 0, y: 0 },
  'load-balancer': { x: 0, y: 100 },
  'app-1': { x: 0, y: 200 },
  'app-2': { x: 180, y: 200 },
  database: { x: 90, y: 300 },
};

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  initDownloadButton();
  const container = document.getElementById('architecture-container');
  if (!container) return;

  const compactLayout = window.matchMedia('(max-width: 640px)');
  let failureState;
  const renderLayout = () => {
    const positions = compactLayout.matches ? mobilePositions : desktopPositions;
    renderArchitecture(container, architecture, positions, failureState);
  };

  initFailureControls(
    document.getElementById('failure-controls'),
    document.getElementById('failure-status'),
    architecture,
    (state) => {
      failureState = state;
      renderLayout();
    }
  );
  enablePanZoom(container, {
    zoomIn: document.getElementById('zoom-in'),
    zoomOut: document.getElementById('zoom-out'),
    reset: document.getElementById('zoom-reset'),
  });
  compactLayout.addEventListener('change', renderLayout);
});
