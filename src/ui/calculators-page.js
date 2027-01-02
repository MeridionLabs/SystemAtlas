import { calculateRequestRate } from '../../calculators/request-rate.js';

const numberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

/**
 * Read the saved theme from localStorage, returning null when storage is unavailable.
 * @returns {string | null}
 */
function readSavedTheme() {
  try {
    const savedTheme = localStorage.getItem('systematlas-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      return savedTheme;
    }
  } catch (error) {
    console.warn('Unable to read the saved theme:', error);
  }
  return null;
}

/**
 * Save the selected theme to localStorage, ignoring failures when storage is unavailable.
 * @param {string} theme
 */
function saveTheme(theme) {
  try {
    localStorage.setItem('systematlas-theme', theme);
  } catch (error) {
    console.warn('Unable to save the selected theme:', error);
  }
}

/**
 * Initialise the light/dark theme toggle using the shared site preference key.
 */
function initThemeToggle() {
  const toggleButton = document.getElementById('theme-toggle');
  if (!toggleButton) return;

  const root = document.documentElement;
  const savedTheme = readSavedTheme();
  if (savedTheme) {
    root.setAttribute('data-theme', savedTheme);
  }

  const updateLabel = () => {
    const current =
      root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    toggleButton.setAttribute(
      'aria-label',
      current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
    );
  };

  updateLabel();

  toggleButton.addEventListener('click', () => {
    const current =
      root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    saveTheme(next);
    updateLabel();
  });
}

/**
 * Format a numeric value with up to 2 decimal places.
 * @param {number} value
 * @returns {string}
 */
function formatRps(value) {
  return `${numberFormatter.format(value)} req/s`;
}

/**
 * Parse a required numeric form field from FormData.
 * @param {FormData} formData
 * @param {string} name
 * @returns {number}
 */
function readNumberField(formData, name) {
  const raw = formData.get(name);
  if (typeof raw !== 'string' || raw.trim() === '') {
    return Number.NaN;
  }
  return Number(raw);
}

/**
 * Render calculated average and peak RPS values into the status element.
 * @param {HTMLElement} container
 * @param {{ averageRps: number, peakRps: number }} result
 */
function renderResult(container, result) {
  container.classList.remove('is-error');
  container.replaceChildren();

  const list = document.createElement('dl');
  list.className = 'result-grid';

  const metrics = [
    { label: 'Average RPS', value: formatRps(result.averageRps) },
    { label: 'Peak RPS', value: formatRps(result.peakRps) },
  ];

  for (const metric of metrics) {
    const item = document.createElement('div');
    item.className = 'result-item';

    const term = document.createElement('dt');
    term.className = 'result-label';
    term.textContent = metric.label;

    const definition = document.createElement('dd');
    definition.className = 'result-value';
    definition.textContent = metric.value;

    item.append(term, definition);
    list.appendChild(item);
  }

  container.appendChild(list);
}

/**
 * Render a validation error message into the status element.
 * @param {HTMLElement} container
 * @param {string} message
 */
function renderError(container, message) {
  container.classList.add('is-error');
  container.replaceChildren();

  const errorText = document.createElement('p');
  errorText.className = 'result-error';
  errorText.textContent = message;
  container.appendChild(errorText);
}

/**
 * Build a clear validation message for an invalid form control.
 * @param {HTMLInputElement} control
 * @returns {string}
 */
function getValidationMessage(control) {
  const label = control.labels?.[0]?.textContent?.trim() || control.name || 'Value';
  if (control.validity.valueMissing) {
    return `${label} is required.`;
  }
  if (control.validity.rangeUnderflow) {
    return `${label} must be at least ${control.min}.`;
  }
  if (control.validity.badInput) {
    return `${label} must be a valid number.`;
  }
  return control.validationMessage || `${label} must be a valid number.`;
}

/**
 * Initialise the Requests per Second calculator form handler.
 */
function initRequestRateCalculator() {
  const form = document.getElementById('request-rate-form');
  const resultContainer = document.getElementById('request-rate-result');
  if (!form || !resultContainer) return;

  form.addEventListener(
    'invalid',
    (event) => {
      const firstInvalid = form.querySelector(':invalid');
      if (event.target instanceof HTMLInputElement && event.target === firstInvalid) {
        renderError(resultContainer, getValidationMessage(event.target));
      }
    },
    true
  );

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(form);

    try {
      const result = calculateRequestRate({
        dailyActiveUsers: readNumberField(formData, 'dailyActiveUsers'),
        requestsPerUserPerDay: readNumberField(formData, 'requestsPerUserPerDay'),
        peakMultiplier: readNumberField(formData, 'peakMultiplier'),
      });
      renderResult(resultContainer, result);
    } catch (error) {
      renderError(
        resultContainer,
        error instanceof Error ? error.message : 'Unable to calculate request rate.'
      );
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  initRequestRateCalculator();
});
