import { COMPONENT_TYPES, createArchitecture, createComponent } from '../sim/architecture.js';
import { validateArchitecture } from '../sim/validate-architecture.js';
import {
  addComponent,
  addConnection,
  removeComponent,
  removeConnection,
} from './edit-architecture.js';
import { createHistory, redo, saveChange, undo } from './history.js';
import { layoutArchitecture } from './layout-architecture.js';
import { renderArchitecture } from './render-architecture.js';

const DEFAULT_VALUES = {
  client: { latencyMs: 0, capacityRps: 10000 },
  'load-balancer': { latencyMs: 2, capacityRps: 5000 },
  server: { latencyMs: 20, capacityRps: 500 },
  cache: { latencyMs: 1, capacityRps: 20000 },
  database: { latencyMs: 10, capacityRps: 1000 },
};

// Error messages name the fields of a component. On this page they have other names.
const FIELD_LABELS = { id: 'Name', latencyMs: 'Latency', capacityRps: 'Capacity' };

const find = (id) => document.getElementById(id);

const undoButton = find('undo');
const redoButton = find('redo');
const nameInput = find('component-name');
const typeSelect = find('component-type');
const latencyInput = find('component-latency');
const capacityInput = find('component-capacity');
const fromSelect = find('connection-from');
const toSelect = find('connection-to');

// Every version keeps the change that led to it, so that undo and redo can name it.
let versions = createHistory({
  architecture: createArchitecture({
    components: [{ id: 'client', type: 'client', ...DEFAULT_VALUES.client }],
    connections: [],
  }),
  change: '',
});

function showMessage(text, isError = false) {
  const message = find('message');
  message.textContent = text;
  message.classList.toggle('editor-message-error', isError);
}

/** Saves the design that `edit` returns. If it throws, shows why and keeps the design as it was. */
function applyChange(edit, change) {
  let architecture;
  try {
    architecture = edit(versions.present.architecture);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    showMessage(
      error.message.replace(/^\w+/, (word) => FIELD_LABELS[word] ?? word),
      true
    );
    return false;
  }

  versions = saveChange(versions, { architecture, change });
  showDesign();
  showMessage(`${change[0].toUpperCase()}${change.slice(1)}.`);
  return true;
}

function showDesign() {
  const { architecture } = versions.present;
  const { components, connections } = architecture;

  undoButton.disabled = versions.past.length === 0;
  redoButton.disabled = versions.future.length === 0;

  const diagram = find('diagram');
  renderArchitecture(diagram, architecture, layoutArchitecture(architecture));
  // Keep the text at its normal size. A wide diagram scrolls inside its own box.
  const svg = diagram.firstElementChild;
  svg.style.width = `${svg.viewBox.baseVal.width}px`;

  const mistakes = validateArchitecture(architecture).map(({ message }) => message);
  showList(
    'design-check',
    (mistakes.length > 0 ? mistakes : ['No mistakes found.']).map((text) => ({ text }))
  );

  showList(
    'components',
    components.map(({ id, type, latencyMs, capacityRps }) => ({
      text: `${id}: ${type}, ${latencyMs} ms, ${capacityRps} requests per second`,
      removeLabel: `Remove ${id}`,
      edit: (current) => removeComponent(current, id),
      change: describeRemoval(id, connections),
    })),
    'No components yet.'
  );

  showList(
    'connections',
    connections.map(({ from, to }) => ({
      text: `${from} → ${to}`,
      removeLabel: `Remove connection from ${from} to ${to}`,
      edit: (current) => removeConnection(current, { from, to }),
      change: `removed the connection from ${from} to ${to}`,
    })),
    'No connections yet.'
  );

  for (const select of [fromSelect, toSelect]) {
    showOptions(
      select,
      components.map(({ id }) => id)
    );
  }
}

function describeRemoval(id, connections) {
  const count = connections.filter(({ from, to }) => from === id || to === id).length;
  if (count === 0) return `removed ${id}`;
  return `removed ${id} and its ${count === 1 ? 'connection' : `${count} connections`}`;
}

/** Fills a list. Items with an `edit` get a "Remove" button. */
function showList(listId, items, emptyText) {
  const rows = items.length > 0 ? items : [{ text: emptyText }];

  find(listId).replaceChildren(
    ...rows.map(({ text, removeLabel, edit, change }, index) => {
      const row = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = text;
      row.append(label);

      if (edit) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn btn-secondary editor-remove';
        button.textContent = 'Remove';
        button.setAttribute('aria-label', removeLabel);
        button.addEventListener('click', () => {
          applyChange(edit, change);
          focusRow(listId, index);
        });
        row.append(button);
      }

      return row;
    })
  );
}

/** The pressed button is gone, so moves on to the next one, or to the heading of an empty list. */
function focusRow(listId, index) {
  const buttons = find(listId).querySelectorAll('button');
  const next = buttons[Math.min(index, buttons.length - 1)] ?? find(`${listId}-heading`);
  next.focus();
}

/** Fills a select and keeps the chosen value if it still exists. */
function showOptions(select, values) {
  const chosen = select.value;
  select.replaceChildren(...values.map((value) => new Option(value, value)));
  if (values.includes(chosen)) select.value = chosen;
}

function fillDefaultValues() {
  const { latencyMs, capacityRps } = DEFAULT_VALUES[typeSelect.value];
  latencyInput.value = latencyMs;
  capacityInput.value = capacityRps;
}

typeSelect.addEventListener('change', fillDefaultValues);

find('component-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const id = nameInput.value.trim();

  const isAdded = applyChange((architecture) => {
    const component = createComponent({
      id,
      type: typeSelect.value,
      latencyMs: latencyInput.valueAsNumber,
      capacityRps: capacityInput.valueAsNumber,
    });
    return addComponent(architecture, component);
  }, `added ${id}`);

  if (isAdded) {
    nameInput.value = '';
    nameInput.focus();
  }
});

find('connection-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const link = { from: fromSelect.value, to: toSelect.value };

  if (versions.present.architecture.components.length === 0) {
    showMessage('Add a component first.', true);
    return;
  }

  applyChange(
    (architecture) => addConnection(architecture, link),
    `connected ${link.from} to ${link.to}`
  );
});

undoButton.addEventListener('click', () => {
  const { change } = versions.present;
  versions = undo(versions);
  showDesign();
  showMessage(`Undone: ${change}.`);
  // A disabled button cannot keep the focus.
  if (undoButton.disabled) redoButton.focus();
});

redoButton.addEventListener('click', () => {
  versions = redo(versions);
  showDesign();
  showMessage(`Redone: ${versions.present.change}.`);
  if (redoButton.disabled) undoButton.focus();
});

showOptions(typeSelect, COMPONENT_TYPES);
fillDefaultValues();
showDesign();
