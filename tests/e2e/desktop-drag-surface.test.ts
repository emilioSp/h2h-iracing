// Verifies the desktop-only drag surface in an existing dashboard page.
import { expect, test } from '@playwright/test';

test('given a desktop Traffic page when switching between normal and preview URLs then only the preview has a drag label', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.set(window, 'isTauri', true);
    Reflect.set(window, '__TAURI_INTERNALS__', { invoke: async () => {} });
  });
  await page.goto('/traffic-dashboard/index.html');
  const surface = page.locator('[data-tauri-drag-region]');
  await expect(surface).toHaveCount(0);

  await page.goto('/traffic-dashboard/index.html?mock=1');
  await expect(surface.getByText('Traffic', { exact: true })).toBeVisible();

  await page.goto('/traffic-dashboard/index.html');
  await expect(surface).toHaveCount(0);
});
