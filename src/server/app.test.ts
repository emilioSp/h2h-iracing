// Verifies dashboard selection and the lifecycle of the multiplexed SSE response.
import { VARS } from '@emiliosp/node-iracing-sdk';
import { afterEach, expect, it, vi } from 'vitest';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import * as carDashboard from '#dashboard/car-telemetry.dashboard.ts';
import * as fuelDashboard from '#dashboard/fuel.dashboard.ts';
import * as h2hDashboard from '#dashboard/head2head.dashboard.ts';
import * as spotterDashboard from '#dashboard/spotter.dashboard.ts';
import * as trafficDashboard from '#dashboard/traffic.dashboard.ts';
import * as weatherDashboard from '#dashboard/weather.dashboard.ts';
import fuelRepository from '#repository/fuel.repository.ts';
import { IRSDKMock } from '#repository/irsdk-mock.ts';
import irsdkRepository from '#repository/irsdk.repository.ts';
import lapRepository from '#repository/lap.repository.ts';
import referenceLapRepository from '#repository/reference-lap.repository.ts';
import { app } from '#server/app.ts';
import broadcaster from '#server/broadcaster.ts';

vi.mock('#config', () => ({ config: { POLL_INTERVAL_MS: 100 } }));

vi.mock('#dashboard/car-telemetry.dashboard.ts', { spy: true });

vi.mock('#dashboard/fuel.dashboard.ts', { spy: true });

vi.mock('#dashboard/head2head.dashboard.ts', { spy: true });

vi.mock('#dashboard/spotter.dashboard.ts', { spy: true });

vi.mock('#dashboard/traffic.dashboard.ts', { spy: true });

vi.mock('#dashboard/weather.dashboard.ts', { spy: true });

const raceFixture = 'tests/fixtures/telemetry-mock/fuel/one-lap-sample.json';

const weatherAndFuel = `/sse?dashboard=${dashboardType.WEATHER}&dashboard=${dashboardType.FUEL}`;

const eventNames = (body: string) =>
  body
    .trimEnd()
    .split('\n\n')
    .map((event) => event.split('\n')[0]?.replace(/^event: /, ''))
    .sort();

afterEach(() => {
  broadcaster.stopBroadcasting();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
});

it.each([
  {
    label: 'weather and fuel',
    url: '/sse?dashboard=weather&dashboard=fuel',
    names: ['fuel', 'weather'],
  },
  { label: 'duplicate car', url: '/sse?dashboard=car&dashboard=car', names: ['car'] },
  {
    label: 'h2h, spotter, and traffic',
    url: '/sse?dashboard=h2h&dashboard=spotter&dashboard=traffic',
    names: ['h2h', 'spotter', 'traffic'],
  },
])(
  'given valid race telemetry when requesting $label then one stream emits each selected dashboard once',
  async ({ url, names }) => {
    vi.useFakeTimers();
    irsdkRepository.loadTelemetryFixture(raceFixture);
    const response = await app.request(url);
    const body = response.text();

    await vi.advanceTimersByTimeAsync(100);
    broadcaster.stopBroadcasting();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/event-stream');
    const responseText = await body;
    expect(eventNames(responseText)).toEqual(names);

    const dataLines = responseText.match(/^data: .*$/gm) ?? [];
    expect(dataLines.map((line) => JSON.parse(line.slice('data: '.length)))).toEqual(
      names.map(() => ({ data: expect.any(Object) })),
    );
  },
);

it.each([
  { label: 'no dashboard parameter', url: '/sse', message: 'At least one dashboard is required' },
  { label: 'an empty ID', url: '/sse?dashboard=', message: 'Invalid dashboard ID' },
  {
    label: 'mixed valid and unknown IDs',
    url: '/sse?dashboard=weather&dashboard=unknown',
    message: 'Invalid dashboard ID',
  },
  { label: 'an uppercase ID', url: '/sse?dashboard=FUEL', message: 'Invalid dashboard ID' },
])(
  'given the server is running when requesting $label then it returns HTTP 400 JSON instead of opening a stream',
  async ({ url, message }) => {
    const response = await app.request(url);

    expect(response.status).toBe(400);
    expect(response.headers.get('Content-Type')).toMatch(/^application\/json/);
    expect(await response.json()).toEqual({
      error: { code: 'INVALID_DASHBOARD_SELECTION', message },
    });
  },
);

it.each([
  {
    label: 'packaged Windows manager',
    origin: 'http://tauri.localhost',
    allowed: 'http://tauri.localhost',
  },
  { label: 'packaged macOS manager', origin: 'tauri://localhost', allowed: 'tauri://localhost' },
  { label: 'Vite outside development', origin: 'http://127.0.0.1:5173', allowed: null },
  { label: 'arbitrary web page', origin: 'https://example.com', allowed: null },
  { label: 'other loopback site', origin: 'http://127.0.0.1:8080', allowed: null },
  { label: 'opaque origin', origin: 'null', allowed: null },
])(
  'given a dashboard subscription when requested by $label then it grants CORS access only to a manager origin',
  async ({ origin, allowed }) => {
    irsdkRepository.loadTelemetryFixture(raceFixture);
    const response = await app.request(weatherAndFuel, { headers: { Origin: origin } });

    expect(response.headers.get('Content-Type')).toBe('text/event-stream');
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(allowed);
    expect(response.headers.get('Vary')).toBe('Origin');
    await response.body?.cancel();
  },
);

it.each(Object.values(dashboardType))(
  'given valid race telemetry when requesting the retired %s route then it returns HTTP 404',
  async (dashboard) => {
    irsdkRepository.loadTelemetryFixture(raceFixture);

    const response = await app.request(`/sse/${dashboard}`);

    expect(response.status).toBe(404);
  },
);

it('given one weather and fuel stream and one weather stream when telemetry is polled then only weather and fuel are computed once each', async () => {
  vi.useFakeTimers();
  irsdkRepository.loadTelemetryFixture(raceFixture);
  const weatherAndFuelBody = (await app.request(weatherAndFuel)).text();
  const weatherBody = (await app.request(`/sse?dashboard=${dashboardType.WEATHER}`)).text();

  await vi.advanceTimersByTimeAsync(100);
  broadcaster.stopBroadcasting();

  expect(weatherDashboard.computeWeather).toHaveBeenCalledOnce();
  expect(fuelDashboard.computeFuel).toHaveBeenCalledOnce();
  expect(carDashboard.computeCarTelemetry).not.toHaveBeenCalled();
  expect(h2hDashboard.computeHead2Head).not.toHaveBeenCalled();
  expect(spotterDashboard.computeSpotter).not.toHaveBeenCalled();
  expect(trafficDashboard.computeTraffic).not.toHaveBeenCalled();
  expect(eventNames(await weatherAndFuelBody)).toEqual([dashboardType.FUEL, dashboardType.WEATHER]);
  expect(eventNames(await weatherBody)).toEqual([dashboardType.WEATHER]);
});

it('given weather and fuel have sent updates to the only client when it cancels then no additional telemetry cycles run', async () => {
  vi.useFakeTimers();
  irsdkRepository.loadTelemetryFixture(raceFixture);
  const refresh = vi.spyOn(irsdkRepository, 'refreshTelemetry');
  const reader = (await app.request(weatherAndFuel)).body?.getReader();

  if (!reader) throw new Error('Expected an SSE response body');

  await vi.advanceTimersByTimeAsync(100);
  expect((await reader.read()).done).toBe(false);
  expect((await reader.read()).done).toBe(false);
  expect(refresh).toHaveBeenCalledOnce();
  await reader.cancel();
  await vi.advanceTimersByTimeAsync(300);

  expect(refresh).toHaveBeenCalledOnce();
});

it('given weather and fuel and car connections have sent updates when iRacing disconnects then both streams end without further events', async () => {
  vi.useFakeTimers();
  irsdkRepository.loadTelemetryFixture(raceFixture);
  const multi = (await app.request(weatherAndFuel)).body?.getReader();
  const car = (await app.request(`/sse?dashboard=${dashboardType.CAR}`)).body?.getReader();

  if (!multi || !car) throw new Error('Expected both SSE response bodies');

  await vi.advanceTimersByTimeAsync(100);
  expect((await multi.read()).done).toBe(false);
  expect((await multi.read()).done).toBe(false);
  expect((await car.read()).done).toBe(false);
  irsdkRepository.loadTelemetryFixture(
    'tests/fixtures/telemetry-mock/connection/disconnected.json',
  );
  await vi.advanceTimersByTimeAsync(100);

  expect((await multi.read()).done).toBe(true);
  expect((await car.read()).done).toBe(true);
});

it('given live Weather and Fuel when the player disappears and returns then both send null and resume on the same stream', async () => {
  vi.useFakeTimers();
  irsdkRepository.loadTelemetryFixture(
    'tests/fixtures/telemetry-mock/connection/weather-and-fuel-with-player.json',
  );
  const reader = (await app.request(weatherAndFuel)).body?.getReader();

  if (!reader) throw new Error('Expected an SSE response body');

  await vi.advanceTimersByTimeAsync(100);
  const decoder = new TextDecoder();

  const firstUpdates = [
    decoder.decode((await reader.read()).value),
    decoder.decode((await reader.read()).value),
  ];

  expect(firstUpdates).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/^event: weather\ndata: .*"airTemperatureC":24\.5/),
      expect.stringMatching(/^event: fuel\ndata: .*"fuelLevel":12\.5/),
    ]),
  );
  irsdkRepository.loadTelemetryFixture(
    'tests/fixtures/telemetry-mock/connection/negative-player.json',
  );
  await vi.advanceTimersByTimeAsync(100);

  const unavailable = [
    decoder.decode((await reader.read()).value),
    decoder.decode((await reader.read()).value),
  ];

  expect(unavailable.sort()).toEqual([
    'event: fuel\ndata: {"data":null}\n\n',
    'event: weather\ndata: {"data":null}\n\n',
  ]);
  expect(weatherDashboard.computeWeather).toHaveBeenCalledOnce();
  expect(fuelDashboard.computeFuel).toHaveBeenCalledOnce();

  irsdkRepository.loadTelemetryFixture(raceFixture);
  await vi.advanceTimersByTimeAsync(100);

  const resumed = [
    decoder.decode((await reader.read()).value),
    decoder.decode((await reader.read()).value),
  ];

  expect(resumed).toEqual(
    expect.arrayContaining([
      expect.stringMatching(/^event: weather\ndata: .*"airTemperatureC":/),
      expect.stringMatching(/^event: fuel\ndata: .*"fuelLevel":50/),
    ]),
  );
  await reader.cancel();
});

it('given a weather and fuel subscription with recorded history when the connected SDK reports player index -1 then all three histories are cleared', async () => {
  vi.useFakeTimers();
  irsdkRepository.loadTelemetryFixture(raceFixture);
  const body = (await app.request(weatherAndFuel)).text();
  await vi.advanceTimersByTimeAsync(100);

  // The first broadcast recorded lap 0 at 50 L and its 90-second lap time.
  fuelRepository.updateFuelTracking({ fuelLevel: 48, playerLapCompleted: 1 });
  lapRepository.updateLapTimeTracking({ carsIdx: [0], lapsCompleted: [1], lastLapTimes: [92] });

  const referenceLap = {
    startTime: 0,
    finishTime: 90,
    lastTrackedPct: 0.99,
    isOnPitRoad: false,
    trackPositions: Float64Array.of(0),
    elapsedTimes: Float64Array.of(0),
    sampleCount: 1,
  };

  referenceLapRepository.setActiveRefLap({ carIdx: 0, lap: referenceLap });
  referenceLapRepository.addRecentLap({ carIdx: 0, lap: referenceLap });
  expect(fuelRepository.getFuelSamples()).toEqual([
    { lapNumber: 0, fuelAtLapStart: 50 },
    { lapNumber: 1, fuelAtLapStart: 48 },
  ]);
  expect(lapRepository.getMedianLapTime(0)).toBe(91);
  expect(referenceLapRepository.getActiveRefLap(0)).not.toBeNull();
  expect(referenceLapRepository.getRefLap(0)).not.toBeNull();

  const get = IRSDKMock.prototype.get;
  vi.spyOn(IRSDKMock.prototype, 'get').mockImplementation(function (this: IRSDKMock, key) {
    return key === VARS.PLAYER_CAR_IDX ? [-1] : get.call(this, key);
  });
  await vi.advanceTimersByTimeAsync(100);

  expect(fuelRepository.getFuelSamples()).toEqual([]);
  expect(lapRepository.getMedianLapTime(0)).toBeNull();
  expect(referenceLapRepository.getActiveRefLap(0)).toBeNull();
  expect(referenceLapRepository.getRefLap(0)).toBeNull();
  broadcaster.stopBroadcasting();
  await body;
});
