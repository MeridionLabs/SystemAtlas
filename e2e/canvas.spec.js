import { test, expect } from '@playwright/test';

const EXPECTED_COMPONENTS = ['client', 'load-balancer', 'app-1', 'app-2', 'database'];

test('canvas page renders 5 components and 5 connections', async ({ page }) => {
  await page.goto('/canvas.html');

  const diagram = page.getByRole('img', { name: /Architecture diagram/i });
  await expect(diagram).toBeVisible();
  await expect(diagram).toHaveAttribute(
    'aria-label',
    'Architecture diagram with 5 components and 5 connections'
  );

  await expect(diagram.locator('.architecture-component')).toHaveCount(5);
  await expect(diagram.locator('.architecture-connection')).toHaveCount(5);

  for (const id of EXPECTED_COMPONENTS) {
    await expect(diagram.locator(`.architecture-component[data-component-id="${id}"]`)).toHaveCount(
      1
    );
  }
});

test('canvas page has no horizontal scroll at 320px width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/canvas.html');

  await expect(page.getByRole('img', { name: /Architecture diagram/i })).toBeVisible();

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});
