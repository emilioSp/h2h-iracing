// Verifies the waiting screen, retry schedule and fixed preview outside Tauri.
import { expect, test } from '@playwright/test';

import { dashboardType } from '#common/constants/dashboard-type.ts';

for (const { id, width, height } of [
  { id: dashboardType.CAR, width: 800, height: 480 },
  { id: dashboardType.H2H, width: 800, height: 480 },
  { id: dashboardType.WEATHER, width: 800, height: 480 },
  { id: dashboardType.FUEL, width: 800, height: 480 },
  { id: dashboardType.SPOTTER, width: 800, height: 200 },
  { id: dashboardType.TRAFFIC, width: 500, height: 200 },
]) {
  test(`given no ${id} telemetry when a browser opens the overlay then it shows the ${width}x${height} waiting screen`, async ({
    page,
  }) => {
    await page.route('**/sse?*', (route) => route.abort());

    await page.goto(`/${id}-dashboard/index.html`);

    await expect(page.getByText('Waiting for session')).toBeVisible();
    const welcome = page.locator('#root > div');
    await expect(welcome).toHaveCSS('width', `${width}px`);
    await expect(welcome).toHaveCSS('height', `${height}px`);
  });
}

test('given the first two Weather requests fail when five seconds pass after each failure then exactly one Weather request retries', async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route('**/sse?*', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url.pathname + url.search);
    await route.abort();
  });
  await page.addInitScript(() => {
    window.EventSource = class extends EventSource {
      override close() {
        super.close();
        const failures = Number(document.documentElement.dataset.closed ?? 0);
        document.documentElement.dataset.closed = String(failures + 1);
      }
    };
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
  await page.goto('/weather-dashboard/index.html');
  await expect(page.locator('html')).toHaveAttribute('data-closed', '1');
  expect(requests).toEqual(['/sse?dashboard=weather']);

  await page.clock.runFor(4_999);
  expect(requests).toHaveLength(1);
  await page.clock.runFor(1);
  await expect(page.locator('html')).toHaveAttribute('data-closed', '2');
  expect(requests).toEqual(['/sse?dashboard=weather', '/sse?dashboard=weather']);

  await page.clock.runFor(4_999);
  expect(requests).toHaveLength(2);
  await page.clock.runFor(1);
  await expect(page.locator('html')).toHaveAttribute('data-closed', '3');
  expect(requests).toEqual([
    '/sse?dashboard=weather',
    '/sse?dashboard=weather',
    '/sse?dashboard=weather',
  ]);
});

test('given a Dallara P217 in the Traffic preview when opened in a browser then its row starts with class position 3 and P217', async ({
  page,
}) => {
  await page.goto('/traffic-dashboard/index.html?mock=1');
  const row = page.getByText('Sam Carter').locator('..');
  await expect(row.locator(':scope > span').first()).toHaveText('3');
  await expect(row.getByText('P217', { exact: true })).toBeVisible();
});

test('given Weather has fixed preview data when opened with mock=1 then it shows 34.4°C without a telemetry request', async ({
  page,
}) => {
  const streams: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/sse') streams.push(request.url());
  });

  await page.goto('/weather-dashboard/index.html?mock=1');

  await expect(page.getByText('34.4°C', { exact: true })).toBeVisible();
  await expect(page.getByText('Waiting for session')).toHaveCount(0);
  expect(streams).toEqual([]);
});
