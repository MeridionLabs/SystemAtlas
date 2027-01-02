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
 * Initialise the light/dark theme toggle.
 */
export function initThemeToggle() {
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
