// Verifies dashboard data and desktop visibility reports across normal and preview pages.
import { expect, type Request, test } from '@playwright/test';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import { emulateDesktopOverlay } from '#fixtures/emulate-desktop-overlay.ts';

test('given H2H at half opacity when its desktop preview opens then the driver rows have translucent backgrounds', async ({
  page,
}) => {
  await emulateDesktopOverlay({ page, dashboard: dashboardType.H2H });
  await page.goto('/h2h-dashboard/index.html?mock=1&opacity=0.5');

  await expect(page.locator('.bg-card').first()).toHaveCSS(
    'background-color',
    'rgba(22, 22, 22, 0.5)',
  );
  await expect(page.locator('.bg-player-bg')).toHaveCSS(
    'background-color',
    'rgba(26, 26, 46, 0.5)',
  );
});

test('given no live telemetry when opening Weather in Edit Layout then it uses only the packaged preview', async ({
  page,
}) => {
  await emulateDesktopOverlay({ page, dashboard: dashboardType.WEATHER });
  const previewRequests: string[] = [];

  page.on('request', (request: Request) => {
    previewRequests.push(new URL(request.url()).pathname);
  });

  await page.goto('/weather-dashboard/index.html?mock=1');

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
  await page.goto('/weather-dashboard/index.html?mock=1');
  await expect(page.getByText('34.4°C', { exact: true })).toBeVisible();

  await page.goto('/weather-dashboard/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(page.locator('#root')).toBeEmpty();
});

test('given no H2H telemetry when opening Edit Layout then the preview shows Çalışkan and García', async ({
  page,
}) => {
  await page.goto('/h2h-dashboard/index.html?mock=1');

  await expect(page.getByText('Çalışkan', { exact: true })).toBeVisible();
  await expect(page.getByText('García', { exact: true })).toBeVisible();
});

for (const { name, selector } of [
  { name: 'car', selector: 'text=ABS' },
  { name: 'fuel', selector: 'text=42.5' },
  { name: 'spotter', selector: '.bg-yellow' },
  { name: 'traffic', selector: 'text=Sam Carter' },
]) {
  test(`given no telemetry for ${name} when opening its bundled page in Edit Layout then its preview renders`, async ({
    page,
  }) => {
    await page.goto(`/${name}-dashboard/index.html?mock=1`);
    await expect(page.locator('#root').locator(selector).first()).toBeVisible();
  });
}
