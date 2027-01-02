import { simulateFailure } from '../sim/simulate-failure.js';

export function describeFailure({ failed, unreachable }) {
  const parts = [];
  if (failed.length) parts.push(`Failed: ${failed.join(', ')}.`);
  if (unreachable.length) parts.push(`Not reachable: ${unreachable.join(', ')}.`);
  return parts.length ? parts.join(' ') : 'All components are working.';
}

export function initFailureControls(fieldset, status, architecture, onChange) {
  const checkboxes = [];
  for (const { id, type } of architecture.components) {
    if (type === 'client') continue;

    const label = fieldset.ownerDocument.createElement('label');
    const checkbox = fieldset.ownerDocument.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = id;
    label.append(checkbox, id);
    fieldset.appendChild(label);
    checkboxes.push(checkbox);
  }

  const update = () => {
    const failedIds = checkboxes
      .filter((checkbox) => checkbox.checked)
      .map((checkbox) => checkbox.value);
    const state = simulateFailure(architecture, failedIds);
    status.textContent = describeFailure(state);
    onChange(state);
  };

  fieldset.addEventListener('change', update);
  update();
}
