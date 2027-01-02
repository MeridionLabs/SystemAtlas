import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test, expect } from '@playwright/test';

const CATALOG_PATH = resolve(process.cwd(), 'data/catalog.json');
const CATALOG_ERROR_MESSAGE =
  'Unable to load the learning lab catalog. If you opened index.html directly via file://, run "npm start" to serve the site locally.';

async function loadExpectedCatalog() {
  const raw = await readFile(CATALOG_PATH, 'utf8');
  return JSON.parse(raw);
}

test('home page renders one card for every catalog entry', async ({ page }) => {
  const catalog = await loadExpectedCatalog();

  await page.goto('/');

  const labsRegion = page.locator('#labs-container');
  const cards = labsRegion.getByRole('article');

  await expect(cards).toHaveCount(catalog.length);
  await expect(labsRegion.getByText('Loading learning labs...')).toBeHidden();

  for (const entry of catalog) {
    const card = labsRegion.locator(`[data-lab-id="${entry.id}"]`);
    await expect(card.getByRole('heading', { name: entry.title })).toBeVisible();
    await expect(card.getByText(entry.description)).toBeVisible();
  }
});

test('home page shows error message when catalog loading fails', async ({ page }) => {
  await page.route('**/data/catalog.json', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'text/plain',
      body: 'Internal Server Error',
    })
  );

  await page.goto('/');

  const labsRegion = page.locator('#labs-container');
  await expect(labsRegion.getByText(CATALOG_ERROR_MESSAGE)).toBeVisible();
  await expect(labsRegion.getByRole('article')).toHaveCount(0);
});

for (const scheme of [
  {
    system: 'light',
    initialLabel: 'Switch to dark theme',
    nextTheme: 'dark',
    nextLabel: 'Switch to light theme',
  },
  {
    system: 'dark',
    initialLabel: 'Switch to light theme',
    nextTheme: 'light',
    nextLabel: 'Switch to dark theme',
  },
]) {
  test(`theme toggle switches and persists selection with ${scheme.system} system preference`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme.system });
    await page.goto('/');

    const root = page.locator('html');
    const toggle = page.getByRole('button', { name: scheme.initialLabel });

    await expect(toggle).toBeVisible();
    await toggle.click();

    await expect(root).toHaveAttribute('data-theme', scheme.nextTheme);
    await expect(page.getByRole('button', { name: scheme.nextLabel })).toBeVisible();

    const storedTheme = await page.evaluate(() => localStorage.getItem('systematlas-theme'));
    expect(storedTheme).toBe(scheme.nextTheme);

    await page.reload();

    await expect(root).toHaveAttribute('data-theme', scheme.nextTheme);
    await expect(page.getByRole('button', { name: scheme.nextLabel })).toBeVisible();
  });
}

test('skip link moves keyboard focus to main content', async ({ page }) => {
  await page.goto('/');

  await page.keyboard.press('Tab');

  const skipLink = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();

  const skipLinkBox = await skipLink.boundingBox();
  expect(skipLinkBox).not.toBeNull();
  expect(skipLinkBox.x).toBeGreaterThanOrEqual(0);

  await page.keyboard.press('Enter');

  await expect(page.getByRole('main')).toBeFocused();
});

test('home page has no horizontal scroll at 320px width', async ({ page }) => {
  const catalog = await loadExpectedCatalog();

  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await expect(page.locator('#labs-container').getByRole('article')).toHaveCount(catalog.length);

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});
