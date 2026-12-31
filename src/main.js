const CATALOG_URL = './data/catalog.json';

/**
 * Format a catalog status slug into a readable label.
 * @param {string} status
 * @returns {string}
 */
function formatStatus(status) {
  if (status === 'coming-soon') {
    return 'Coming Soon';
  }
  return status;
}

/**
 * Render lab cards into the catalog container.
 * @param {HTMLElement} container
 * @param {Array<{id: string, title: string, description: string, status: string}>} labs
 */
function renderLabs(container, labs) {
  container.innerHTML = '';

  if (!Array.isArray(labs) || labs.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'status-message';
    empty.textContent = 'No learning labs are available yet.';
    container.appendChild(empty);
    return;
  }

  for (const lab of labs) {
    const card = document.createElement('article');
    card.className = 'card';
    card.setAttribute('data-lab-id', lab.id);

    const header = document.createElement('div');
    header.className = 'card-header';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = lab.title;

    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = formatStatus(lab.status);

    header.appendChild(title);
    header.appendChild(badge);

    const description = document.createElement('p');
    description.className = 'card-description';
    description.textContent = lab.description;

    card.appendChild(header);
    card.appendChild(description);
    container.appendChild(card);
  }
}

/**
 * Load the learning lab catalog and update the DOM.
 */
async function loadCatalog() {
  const container = document.getElementById('labs-container');
  if (!container) return;

  container.innerHTML = '';
  const loadingMessage = document.createElement('p');
  loadingMessage.className = 'status-message';
  loadingMessage.textContent = 'Loading learning labs...';
  container.appendChild(loadingMessage);

  try {
    const response = await fetch(CATALOG_URL);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const labs = await response.json();
    renderLabs(container, labs);
  } catch (error) {
    console.error('Failed to load catalog:', error);
    container.innerHTML = '';
    const errorBox = document.createElement('p');
    errorBox.className = 'status-message';
    errorBox.textContent =
      'Unable to load the learning lab catalog. If you opened index.html directly via file://, run "npm start" to serve the site locally.';
    container.appendChild(errorBox);
  }
}

/**
 * Initialise the light/dark theme toggle.
 */
function initThemeToggle() {
  const toggleButton = document.getElementById('theme-toggle');
  if (!toggleButton) return;

  const root = document.documentElement;
  const savedTheme = localStorage.getItem('systematlas-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    root.setAttribute('data-theme', savedTheme);
  }

  const updateLabel = () => {
    const current =
      root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    toggleButton.textContent = current === 'dark' ? 'Light Theme' : 'Dark Theme';
    toggleButton.setAttribute(
      'aria-label',
      current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
    );
    toggleButton.setAttribute('aria-pressed', String(current === 'dark'));
  };

  updateLabel();

  toggleButton.addEventListener('click', () => {
    const current =
      root.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('systematlas-theme', next);
    updateLabel();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  loadCatalog();
});
