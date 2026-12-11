// Verifies the desktop-only drag surface in an existing dashboard page.
import { expect, test } from '@playwright/test';

test('given a locked Traffic overlay when layout editing starts and ends then its drag label is visible only during editing', async ({
  page,
}) => {
  await page.goto('/traffic');
  const surface = page.locator('[data-tauri-drag-region]');
  await expect(surface).toBeAttached();
  await expect(surface).toBeHidden();

  await page.evaluate(() => document.documentElement.setAttribute('data-h2h-edit-layout', ''));

  await expect(surface.getByText('Traffic', { exact: true })).toBeVisible();

  await page.evaluate(() => document.documentElement.removeAttribute('data-h2h-edit-layout'));

  await expect(surface).toBeHidden();
});
