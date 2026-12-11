// Verifies dashboard data and desktop visibility reports across normal and preview pages.
import { expect, type Request, test } from '@playwright/test';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import { emulateDesktopOverlay } from '#fixtures/emulate-desktop-overlay.ts';

test('given no live telemetry when opening Weather in Edit Layout then it uses only the packaged preview', async ({
  page,
}) => {
  await emulateDesktopOverlay({ page, dashboard: dashboardType.WEATHER });
  const previewRequests: string[] = [];

  page.on('request', (request: Request) => {
    previewRequests.push(new URL(request.url()).pathname);
  });

  await page.goto('/weather-dashboard/?mock=1');

  await expect(page.getByText('34.4°C', { exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-visibility', 'true');
  expect(
    previewRequests.filter((path) => path.startsWith('/sse') || path.endsWith('.json')),
  ).toEqual(['/weather-dashboard/preview.json']);
});

test('given Weather has only preview data when returning to live mode then it reports no usable data and shows no welcome page', async ({
  page,
}) => {
  await emulateDesktopOverlay({ page, dashboard: dashboardType.WEATHER });
  await page.goto('/weather-dashboard/?mock=1');
  await expect(page.getByText('34.4°C', { exact: true })).toBeVisible();

  await page.goto('/weather-dashboard/');
  await expect(page.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(page.locator('#root')).toBeEmpty();
});

for (const { name, selector } of [
  { name: 'spotter', selector: '.bg-yellow' },
  { name: 'traffic', selector: '.truncate' },
]) {
  test(`given no stream for ${name} when opening its preview then it shows an alert`, async ({
    page,
  }) => {
    await page.goto(`/${name}?mock=1`);
    await expect(page.locator('#root').locator(selector).first()).toBeVisible();
  });
}
