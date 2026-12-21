// Verifies the manager's shared browser stream and the overlay pages with Tauri IPC simulated.
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect, test as base, type Page } from '@playwright/test';

import { DASHBOARD_TELEMETRY_EVENT } from '#common/constants/dashboard-telemetry-event.ts';
import { dashboardType, type DashboardType } from '#common/constants/dashboard-type.ts';
import { emulateDesktopOverlay, type DashboardEvent } from '#fixtures/emulate-desktop-overlay.ts';
import { openManager } from '#fixtures/open-desktop-manager.ts';

type BoundAddress = ReturnType<ReturnType<typeof createServer>['address']>;

const isTcpAddress = (address: BoundAddress): address is AddressInfo =>
  address !== null && typeof address !== 'string';

const test = base.extend<{ telemetry: { port: number; streams: ServerResponse[] } }>({
  // Playwright requires destructuring even when a fixture has no dependencies.
  // oxlint-disable-next-line no-empty-pattern
  telemetry: async ({}, use) => {
    const streams: ServerResponse[] = [];

    const server = createServer((request, response) => {
      if (request.url?.split('?')[0] !== '/sse') {
        response.writeHead(404).end();

        return;
      }

      response.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Access-Control-Allow-Origin': 'http://127.0.0.1:4177',
      });
      response.flushHeaders();
      streams.push(response);
    });

    const address = await new Promise<ReturnType<typeof server.address>>((resolve) => {
      server.listen(4173, '127.0.0.1', () => resolve(server.address()));
    });

    if (!isTcpAddress(address)) throw new Error('Expected a loopback port');

    try {
      await use({ port: address.port, streams });
    } finally {
      server.closeAllConnections();
      server.close();
    }
  },
});

const observeStreams = async (page: Page) => {
  await page.addInitScript(() => {
    const log: string[] = [];

    const record = (entry: string) => {
      log.push(entry);
      document.documentElement.dataset.streams = log.join(' → ');
    };

    window.EventSource = class extends EventSource {
      constructor(url: string | URL, init?: EventSourceInit) {
        super(url, init);
        record(`open ${new URL(this.url).searchParams.getAll('dashboard').join(',')}`);
      }

      override close() {
        record('close');
        super.close();
      }
    };
  });
};

const pauseClock = async (page: Page) => {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1_000);
};

type ReaderChange = { page: Page; port: number | null };

const reportReaderPort = async ({ page, port }: ReaderChange) => {
  await page.evaluate((port) => {
    window.dispatchEvent(new CustomEvent('telemetry-reader-port', { detail: port }));
  }, port);
};

const weather = {
  airTemperatureC: 24.5,
  trackTemperatureC: 31.2,
  relativeHumidityPct: 58,
  precipitationPct: 0,
  trackWetness: 'Dry',
  windDirectionDeg: 90,
  windRelativeDirectionDeg: 24,
  windVelocityMs: 3.5,
  sessionSecondsAfterMidnight: 43_200,
};

const fuel = {
  fuelLevel: 12.5,
  medianFuelPerLap: 1.83,
  lastLapNumber: 14,
  lapsRemaining: 6.4,
  timeRemaining: 498.1,
};

type Update = { stream: ServerResponse | undefined; dashboard: DashboardType; data: unknown };

const sendUpdate = ({ stream, dashboard, data }: Update) => {
  if (!stream) throw new Error('Expected an open SSE response');

  stream.write(`event: ${dashboard}\ndata: ${JSON.stringify({ data })}\n\n`);
};

type OpenOverlay = { page: Page; dashboard: DashboardType; path: string };

const openOverlay = async ({ page, dashboard, path }: OpenOverlay) => {
  await emulateDesktopOverlay({ page, dashboard });
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-listening', DASHBOARD_TELEMETRY_EVENT);
};

type Relay = { page: Page; overlays: Partial<Record<DashboardType, Page>> };

const relayNativeEvents = async ({ page, overlays }: Relay) => {
  const emitted: DashboardEvent[] = [];
  await page.exposeFunction('relayOverlayHidden', async (hidden: boolean) => {
    for (const overlay of Object.values(overlays)) {
      await overlay?.evaluate((hidden) => {
        Reflect.set(window, '__overlayHidden', hidden);

        if (hidden) document.documentElement.dataset.visibility = 'false';
      }, hidden);
    }
  });
  await page.exposeFunction('relayDashboardEvent', async (message: DashboardEvent) => {
    emitted.push(message);
    const { target, event, payload } = message;

    if (target.kind !== 'AnyLabel') throw new Error('Expected a targeted overlay event');

    await overlays[target.label]?.evaluate(
      ({ event, payload }) => {
        window.dispatchEvent(new CustomEvent(event, { detail: payload }));
      },
      { event, payload },
    );
  });

  return emitted;
};

for (const { label, enabled, query } of [
  {
    label: 'Weather and Fuel enabled',
    enabled: { weather: true, fuel: true },
    query: 'weather,fuel',
  },
  {
    label: 'all six enabled with no alerts yet',
    enabled: { car: true, h2h: true, weather: true, fuel: true, spotter: true, traffic: true },
    query: 'car,h2h,weather,fuel,spotter,traffic',
  },
]) {
  test(`given ${label} when the manager opens in live mode then one stream requests ${query}`, async ({
    page,
    telemetry,
  }) => {
    await observeStreams(page);
    await openManager({ page, enabled, port: telemetry.port });

    await expect(page.locator('html')).toHaveAttribute('data-streams', `open ${query}`);
    await expect.poll(() => telemetry.streams.length).toBe(1);
  });
}

for (const { enabled, initial, row, expected } of [
  {
    enabled: { weather: true, fuel: true },
    initial: 'weather,fuel',
    row: 'Fuel',
    expected: 'open weather,fuel → close → open weather',
  },
  {
    enabled: { weather: true },
    initial: 'weather',
    row: 'Weather',
    expected: 'open weather → close',
  },
]) {
  test(`given ${initial} is streaming when ${row} is disabled then the connection history is ${expected}`, async ({
    page,
    telemetry,
  }) => {
    await observeStreams(page);
    await openManager({ page, enabled, port: telemetry.port });
    await expect(page.locator('html')).toHaveAttribute('data-streams', `open ${initial}`);

    await page.getByRole('button', { name: `${row} On` }).click();
    await page.getByRole('switch', { name: 'Enabled' }).click();

    await expect(page.locator('html')).toHaveAttribute('data-streams', expected);
  });
}

test('given Weather is streaming when layout editing starts and is saved then its stream closes until live mode returns', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather');

  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather → close');

  await page.getByRole('button', { name: 'Save Layout' }).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-streams',
    'open weather → close → open weather',
  );
});

test('given Weather is selected while Weather and Fuel are streaming when Fuel is selected then the original stream stays open', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await page.getByRole('button', { name: 'Weather On' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel');

  await page.getByRole('button', { name: 'Fuel On' }).click();

  await expect(page.getByRole('button', { name: 'Fuel On', pressed: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel');
});

test('given Weather is enabled when Node has reported no port then no stream opens', async ({
  page,
}) => {
  await observeStreams(page);
  await openManager({ page, enabled: { weather: true } });

  expect(await page.locator('html').getAttribute('data-streams')).toBeNull();
});

test('given the reader is not ready when it starts listening then the manager shows started and subscribes once for the current overlays', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await openManager({ page, enabled: { fuel: true } });
  await page.getByRole('button', { name: 'Weather Off' }).click();
  await page.getByRole('switch', { name: 'Enabled' }).click();
  await expect(page.getByRole('button', { name: 'Weather On' })).toBeVisible();
  await expect(page.getByText('Telemetry reader stopped')).toBeVisible();
  expect(telemetry.streams).toHaveLength(0);

  await reportReaderPort({ page, port: telemetry.port });

  await expect(page.getByText('Telemetry reader started')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel');
  await expect.poll(() => telemetry.streams.length).toBe(1);
});

test('given Weather is receiving live values when Rust reports the reader stopped then Weather hides and the manager shows stopped', async ({
  page,
  context,
  telemetry,
}) => {
  const overlay = await context.newPage();
  await openOverlay({
    page: overlay,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: overlay } });
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect(page.getByText('Telemetry reader started')).toBeVisible();
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  await expect(overlay.getByText('24.5°C', { exact: true })).toBeVisible();

  await reportReaderPort({ page, port: null });

  await expect(page.getByText('Telemetry reader stopped')).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(overlay.locator('#root')).toBeEmpty();
});

test('given Weather is waiting to retry on port 4173 when Rust reports the reader stopped then no new request is made', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await pauseClock(page);
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  telemetry.streams[0]?.end();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather → close');

  await reportReaderPort({ page, port: null });
  await expect(page.getByText('Telemetry reader stopped')).toBeVisible();
  await page.clock.runFor(5_001);

  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather → close');
  expect(telemetry.streams).toHaveLength(1);
});

test('given a visible H2H overlay when data becomes unavailable and then returns then the overlay hides and reappears without reconnecting', async ({
  page,
  context,
  telemetry,
}) => {
  const overlay = await context.newPage();
  const errors: Error[] = [];
  overlay.on('pageerror', (error) => errors.push(error));
  const dashboard = dashboardType.H2H;
  await openOverlay({ page: overlay, dashboard, path: '/h2h-dashboard/index.html' });
  await relayNativeEvents({ page, overlays: { h2h: overlay } });
  await openManager({ page, enabled: { h2h: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);

  const stream = telemetry.streams[0];
  const preview = await overlay.request.get('/h2h-dashboard/preview.json');
  const { data } = await preview.json();
  sendUpdate({ stream, dashboard, data });
  await expect(overlay.getByText('Çalışkan')).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'true');

  sendUpdate({ stream, dashboard, data: null });
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(overlay.locator('#root')).toBeEmpty();

  sendUpdate({ stream, dashboard, data });
  await expect(overlay.getByText('Çalışkan')).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'true');
  expect(telemetry.streams).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('given Weather and Fuel are listening when Weather reports 24.5°C then only Weather receives and displays it', async ({
  page,
  context,
  telemetry,
}) => {
  const weatherPage = await context.newPage();
  const fuelPage = await context.newPage();
  await openOverlay({
    page: weatherPage,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await openOverlay({
    page: fuelPage,
    dashboard: dashboardType.FUEL,
    path: '/fuel-dashboard/index.html',
  });

  const emitted = await relayNativeEvents({
    page,
    overlays: { weather: weatherPage, fuel: fuelPage },
  });

  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);

  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });

  await expect(weatherPage.getByText('24.5°C', { exact: true })).toBeVisible();
  expect(emitted.map(({ target }) => target.label)).toEqual([dashboardType.WEATHER]);
});

for (const { dashboard, idle, alert, selector, text } of [
  {
    dashboard: dashboardType.SPOTTER,
    idle: { left: null, right: null, isThreeWide: false },
    alert: { left: { overlapStartPct: 20, overlapEndPct: 60 }, right: null, isThreeWide: false },
    selector: '#root .grid > :first-child .bg-yellow',
    text: '',
  },
  {
    dashboard: dashboardType.TRAFFIC,
    idle: { cars: [] },
    alert: {
      cars: [
        {
          carIdx: 10,
          carNumber: '6',
          classPosition: null,
          driverName: 'Faster Driver',
          className: 'Dallara P217',
          license: 'A 3.51',
          iRating: 4200,
          gapSeconds: 1.0,
        },
      ],
    },
    selector: '#root .text-dim',
    text: '-',
  },
]) {
  test(`given ${dashboard} is enabled without an alert when eligible telemetry arrives then the alert appears`, async ({
    page,
    context,
    telemetry,
  }) => {
    const overlay = await context.newPage();
    await openOverlay({ page: overlay, dashboard, path: `/${dashboard}-dashboard/index.html` });
    const emitted = await relayNativeEvents({ page, overlays: { [dashboard]: overlay } });
    await openManager({ page, enabled: { [dashboard]: true }, port: telemetry.port });
    await expect.poll(() => telemetry.streams.length).toBe(1);
    sendUpdate({ stream: telemetry.streams[0], dashboard, data: idle });
    await expect.poll(() => emitted.length).toBe(1);
    await expect(overlay.locator('#root')).toBeEmpty();

    sendUpdate({ stream: telemetry.streams[0], dashboard, data: alert });

    await expect(overlay.locator(selector)).toBeVisible();
    await expect(overlay.locator(selector)).toHaveText(text);
  });
}

test('given Weather shows 24.5°C and Fuel shows 12.5 L when Node ends the stream then both overlays hide and clear their values', async ({
  page,
  context,
  telemetry,
}) => {
  const weatherPage = await context.newPage();
  const fuelPage = await context.newPage();
  await openOverlay({
    page: weatherPage,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await openOverlay({
    page: fuelPage,
    dashboard: dashboardType.FUEL,
    path: '/fuel-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: weatherPage, fuel: fuelPage } });
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.FUEL, data: fuel });
  await expect(weatherPage.getByText('24.5°C', { exact: true })).toBeVisible();
  await expect(fuelPage.getByText('12.5', { exact: true })).toBeVisible();
  await expect(weatherPage.locator('html')).toHaveAttribute('data-visibility', 'true');
  await expect(fuelPage.locator('html')).toHaveAttribute('data-visibility', 'true');

  telemetry.streams[0]?.end();

  await expect(weatherPage.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(fuelPage.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(weatherPage.locator('#root')).toBeEmpty();
  await expect(fuelPage.locator('#root')).toBeEmpty();
  await expect(page.getByText('Telemetry reader started')).toBeVisible();
});

test('given Weather and Fuel remain enabled when their stream fails then exactly one retry starts at five seconds', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await pauseClock(page);
  await relayNativeEvents({ page, overlays: {} });
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  telemetry.streams[0]?.end();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel → close');

  await page.clock.runFor(4_999);
  expect(telemetry.streams).toHaveLength(1);
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel → close');

  await page.clock.runFor(1);
  await expect(page.locator('html')).toHaveAttribute(
    'data-streams',
    'open weather,fuel → close → open weather,fuel',
  );
  await expect.poll(() => telemetry.streams.length).toBe(2);
});

test('given Weather is waiting to retry when it is disabled at two seconds then no retry starts', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await pauseClock(page);
  await relayNativeEvents({ page, overlays: {} });
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  telemetry.streams[0]?.end();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather → close');
  await page.clock.runFor(2_000);

  await page.getByRole('button', { name: 'Weather On' }).click();
  await page.getByRole('switch', { name: 'Enabled' }).click();
  await expect(page.getByRole('button', { name: 'Weather Off' })).toBeVisible();

  await page.clock.runFor(3_000);
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather → close');
  expect(telemetry.streams).toHaveLength(1);
});

test('given Weather and Fuel are waiting to retry when Edit Layout starts at two seconds then no retry starts', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await pauseClock(page);
  await relayNativeEvents({ page, overlays: {} });
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  telemetry.streams[0]?.end();
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel → close');
  await page.clock.runFor(2_000);

  await page.getByRole('button', { name: 'Edit Layout' }).click();
  await expect(page.getByRole('button', { name: 'Save Layout' })).toBeEnabled();

  await page.clock.runFor(3_000);
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel → close');
  expect(telemetry.streams).toHaveLength(1);
});

test('given Weather hid after losing 24.5°C when its retry receives 26°C then it shows 26.0°C without user action', async ({
  page,
  context,
  telemetry,
}) => {
  await pauseClock(page);
  const overlay = await context.newPage();
  await openOverlay({
    page: overlay,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: overlay } });
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  await expect(overlay.getByText('24.5°C', { exact: true })).toBeVisible();
  telemetry.streams[0]?.end();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');

  await page.clock.runFor(5_000);
  await expect.poll(() => telemetry.streams.length).toBe(2);
  sendUpdate({
    stream: telemetry.streams[1],
    dashboard: dashboardType.WEATHER,
    data: { ...weather, airTemperatureC: 26 },
  });

  await expect(overlay.getByText('26.0°C', { exact: true })).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'true');
});

test('given Weather and Fuel are visible when Hide overlays turns on then both windows hide through the next Weather update', async ({
  page,
  context,
  telemetry,
}) => {
  const weatherPage = await context.newPage();
  const fuelPage = await context.newPage();
  await openOverlay({
    page: weatherPage,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await openOverlay({
    page: fuelPage,
    dashboard: dashboardType.FUEL,
    path: '/fuel-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: weatherPage, fuel: fuelPage } });
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.FUEL, data: fuel });
  await expect(weatherPage.locator('html')).toHaveAttribute('data-visibility', 'true');
  await expect(fuelPage.locator('html')).toHaveAttribute('data-visibility', 'true');

  await page.getByRole('switch', { name: 'Hide overlays' }).click();

  await expect(weatherPage.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(fuelPage.locator('html')).toHaveAttribute('data-visibility', 'false');
  sendUpdate({
    stream: telemetry.streams[0],
    dashboard: dashboardType.WEATHER,
    data: { ...weather, airTemperatureC: 26 },
  });
  await expect(weatherPage.locator('html')).toHaveAttribute('data-visibility', 'false');
});

test('given Weather is hidden by the switch when 24.5 then 26.0 arrive then Weather renders both while hidden', async ({
  page,
  context,
  telemetry,
}) => {
  const overlay = await context.newPage();
  await openOverlay({
    page: overlay,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: overlay } });
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({
    stream: telemetry.streams[0],
    dashboard: dashboardType.WEATHER,
    data: { ...weather, airTemperatureC: 20 },
  });
  await expect(overlay.getByText('20.0°C', { exact: true })).toBeVisible();

  await page.getByRole('switch', { name: 'Hide overlays' }).click();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');

  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  await expect(overlay.getByText('24.5°C', { exact: true })).toBeVisible();
  sendUpdate({
    stream: telemetry.streams[0],
    dashboard: dashboardType.WEATHER,
    data: { ...weather, airTemperatureC: 26 },
  });
  await expect(overlay.getByText('26.0°C', { exact: true })).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');
});

test('given Weather is visible when Ctrl and Space are pressed then the manager hides its window', async ({
  page,
  context,
  telemetry,
}) => {
  const overlay = await context.newPage();
  await openOverlay({
    page: overlay,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: overlay } });
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'true');

  await page.evaluate(() => window.dispatchEvent(new CustomEvent('toggle-overlays')));

  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');
  await expect(page.getByRole('switch', { name: 'Hide overlays' })).toBeChecked();
});

test('given Weather and Fuel stream when Hide overlays turns on then off then the original stream stays the only request', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel');
  const hide = page.getByRole('switch', { name: 'Hide overlays' });

  await hide.click();
  await expect(hide).toBeChecked();
  await hide.click();
  await expect(hide).not.toBeChecked();

  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel');
  expect(telemetry.streams).toHaveLength(1);
});

test('given Fuel is on and Weather is off when Hide overlays is on and Weather is enabled then Weather receives 26.0°C while hidden', async ({
  page,
  context,
  telemetry,
}) => {
  const overlay = await context.newPage();
  await openOverlay({
    page: overlay,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: overlay } });
  await openManager({ page, enabled: { fuel: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  await page.getByRole('switch', { name: 'Hide overlays' }).click();
  await expect(page.getByRole('switch', { name: 'Hide overlays' })).toBeChecked();

  await page.getByRole('button', { name: 'Weather Off' }).click();
  await page.getByRole('switch', { name: 'Enabled' }).click();
  await expect(page.getByRole('button', { name: 'Weather On' })).toBeVisible();
  await expect.poll(() => telemetry.streams.length).toBe(2);

  sendUpdate({
    stream: telemetry.streams[1],
    dashboard: dashboardType.WEATHER,
    data: { ...weather, airTemperatureC: 26 },
  });
  await expect(overlay.getByText('26.0°C', { exact: true })).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');
});

test('given Weather and Fuel are enabled and hidden when Fuel is disabled then Weather is the only subscription', async ({
  page,
  telemetry,
}) => {
  await observeStreams(page);
  await openManager({ page, enabled: { weather: true, fuel: true }, port: telemetry.port });
  await expect(page.locator('html')).toHaveAttribute('data-streams', 'open weather,fuel');

  await page.getByRole('switch', { name: 'Hide overlays' }).click();
  await page.getByRole('button', { name: 'Fuel On' }).click();
  await page.getByRole('switch', { name: 'Enabled' }).click();

  await expect(page.locator('html')).toHaveAttribute(
    'data-streams',
    'open weather,fuel → close → open weather',
  );
});

test('given Weather is hidden with 24.5°C when Hide overlays turns off and Weather reports 26.0°C then Weather shows 26.0°C', async ({
  page,
  context,
  telemetry,
}) => {
  const overlay = await context.newPage();
  await openOverlay({
    page: overlay,
    dashboard: dashboardType.WEATHER,
    path: '/weather-dashboard/index.html',
  });
  await relayNativeEvents({ page, overlays: { weather: overlay } });
  await openManager({ page, enabled: { weather: true }, port: telemetry.port });
  await expect.poll(() => telemetry.streams.length).toBe(1);
  sendUpdate({ stream: telemetry.streams[0], dashboard: dashboardType.WEATHER, data: weather });
  await expect(overlay.getByText('24.5°C', { exact: true })).toBeVisible();
  const hide = page.getByRole('switch', { name: 'Hide overlays' });

  await hide.click();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');
  await hide.click();
  await expect(hide).not.toBeChecked();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'false');

  sendUpdate({
    stream: telemetry.streams[0],
    dashboard: dashboardType.WEATHER,
    data: { ...weather, airTemperatureC: 26 },
  });

  await expect(overlay.getByText('26.0°C', { exact: true })).toBeVisible();
  await expect(overlay.locator('html')).toHaveAttribute('data-visibility', 'true');
});

test('given Weather is on with Hide overlays off when the switch turns on then Hide overlays is on and Edit Layout is disabled', async ({
  page,
}) => {
  await openManager({ page, enabled: { weather: true }, port: 3210 });
  const hide = page.getByRole('switch', { name: 'Hide overlays' });
  await expect(hide).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();

  await hide.click();

  await expect(hide).toBeChecked();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeDisabled();
});

test('given Weather is on with Hide overlays on when the switch turns off then Edit Layout is enabled', async ({
  page,
}) => {
  await openManager({ page, enabled: { weather: true }, port: 3210 });
  const hide = page.getByRole('switch', { name: 'Hide overlays' });
  await hide.click();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeDisabled();

  await hide.click();

  await expect(hide).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Edit Layout' })).toBeEnabled();
});

test('given Weather is on with Hide overlays off when Edit Layout starts then Hide overlays is disabled and Save Layout is enabled', async ({
  page,
}) => {
  await openManager({ page, enabled: { weather: true }, port: 3210 });

  await page.getByRole('button', { name: 'Edit Layout' }).click();

  await expect(page.getByRole('switch', { name: 'Hide overlays' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Save Layout' })).toBeEnabled();
});

for (const { hidden, label } of [
  { hidden: true, label: 'on' },
  { hidden: false, label: 'off' },
]) {
  test(`given Weather is the only enabled overlay and Hide overlays is ${label} when Weather is disabled then the switch stays ${label} and usable`, async ({
    page,
  }) => {
    await openManager({ page, enabled: { weather: true }, port: 3210 });
    const hide = page.getByRole('switch', { name: 'Hide overlays' });

    if (hidden) await hide.click();
    await expect(hide).toBeChecked({ checked: hidden });

    await page.getByRole('button', { name: 'Weather On' }).click();
    await page.getByRole('switch', { name: 'Enabled' }).click();

    await expect(page.getByRole('button', { name: 'Weather Off' })).toBeVisible();
    await expect(hide).toBeChecked({ checked: hidden });
    await expect(hide).toBeEnabled();
  });
}
