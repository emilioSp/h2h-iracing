// Exercises real dashboard computations, connection rejection, and tracking cleanup through broadcasting.
import { VARS } from '@emiliosp/node-iracing-sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { dashboardType } from '#common/constants/dashboard-type.ts';
import { computeCarTelemetry } from '#dashboard/car-telemetry.dashboard.ts';
import { computeFuel } from '#dashboard/fuel.dashboard.ts';
import { computeHead2Head } from '#dashboard/head2head.dashboard.ts';
import { computeSpotter } from '#dashboard/spotter.dashboard.ts';
import { computeTraffic } from '#dashboard/traffic.dashboard.ts';
import { computeWeather } from '#dashboard/weather.dashboard.ts';
import { IRSDKMock } from '#repository/irsdk-mock.ts';
import irsdkRepository from '#repository/irsdk.repository.ts';
import broadcaster, { type SSEClient } from '#server/broadcaster.ts';

vi.mock('#config', () => ({ config: { POLL_INTERVAL_MS: 100 } }));

afterEach(() => {
  broadcaster.stopBroadcasting();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('repository availability through broadcasting', () => {
  it('given a usable player with one fuel sample and no neighbouring cars when all dashboards are subscribed then every stream sends its normal computed payload', async () => {
    vi.useFakeTimers();
    irsdkRepository.loadTelemetryFixture('tests/fixtures/telemetry-mock/fuel/one-lap-sample.json');

    const clients = Object.values(dashboardType).map((event) => ({
      event,
      dashboards: new Set([event]),
      client: { write: vi.fn<SSEClient['write']>(), close: vi.fn<SSEClient['close']>() },
    }));

    for (const subscription of clients) broadcaster.addClient(subscription);

    await vi.advanceTimersByTimeAsync(100);

    const expected = {
      [dashboardType.H2H]: await computeHead2Head(),
      [dashboardType.WEATHER]: await computeWeather(),
      [dashboardType.CAR]: await computeCarTelemetry(),
      [dashboardType.FUEL]: await computeFuel(),
      [dashboardType.SPOTTER]: await computeSpotter(),
      [dashboardType.TRAFFIC]: await computeTraffic(),
    };

    for (const { event, client } of clients) {
      expect(client.write).toHaveBeenCalledExactlyOnceWith(
        event,
        JSON.stringify({ data: expected[event] }),
      );
      expect(client.close).not.toHaveBeenCalled();
    }

    expect(expected[dashboardType.SPOTTER]).toEqual({
      left: null,
      right: null,
      isThreeWide: false,
    });
    expect(expected[dashboardType.TRAFFIC]).toEqual({ cars: [] });
    expect(expected[dashboardType.FUEL]).toMatchObject({
      fuelLevel: 50,
      timeRemaining: 600,
      medianFuelPerLap: null,
    });
  });

  it('given a Dallara P217 without an ABS setting when car telemetry is broadcast then the stream publishes null ABS and the available controls', async () => {
    vi.useFakeTimers();
    irsdkRepository.loadTelemetryFixture(
      'tests/fixtures/telemetry-mock/car-telemetry/p217-no-abs-setting.json',
    );

    const get = IRSDKMock.prototype.get;
    vi.spyOn(IRSDKMock.prototype, 'get').mockImplementation(function (this: IRSDKMock, key) {
      if (key === VARS.DC_ABS) throw new Error(`Key ${key} not found in var headers`);

      return get.call(this, key);
    });

    const client = { write: vi.fn<SSEClient['write']>(), close: vi.fn<SSEClient['close']>() };
    broadcaster.addClient({ dashboards: new Set([dashboardType.CAR]), client });

    await vi.advanceTimersByTimeAsync(100);

    expect(client.write).toHaveBeenCalledExactlyOnceWith(
      dashboardType.CAR,
      JSON.stringify({
        data: {
          abs: null,
          tc: 3,
          isAbsActive: false,
          brakeBias: 56,
          isPitSpeedLimiterActive: false,
        },
      }),
    );
  });

  it.each([
    { label: 'negative', fixture: 'negative-player.json' },
    { label: 'missing', fixture: 'missing-player-index.json' },
  ])(
    'given a $label player index when all dashboards are subscribed then each receives null without closing',
    async ({ fixture }) => {
      vi.useFakeTimers();
      irsdkRepository.loadTelemetryFixture(`tests/fixtures/telemetry-mock/connection/${fixture}`);
      const client = { write: vi.fn<SSEClient['write']>(), close: vi.fn<SSEClient['close']>() };
      broadcaster.addClient({ dashboards: new Set(Object.values(dashboardType)), client });

      await vi.advanceTimersByTimeAsync(100);

      expect(client.write.mock.calls).toEqual(
        Object.values(dashboardType).map((event) => [event, '{"data":null}']),
      );
      expect(client.close).not.toHaveBeenCalled();
    },
  );

  it('given a valid player index when driver info is missing and then returns then H2H recovers on the same stream while Fuel keeps updating', async () => {
    vi.useFakeTimers();
    irsdkRepository.loadTelemetryFixture(
      'tests/fixtures/telemetry-mock/connection/weather-and-fuel-with-player.json',
    );
    const client = { write: vi.fn<SSEClient['write']>(), close: vi.fn<SSEClient['close']>() };
    broadcaster.addClient({ dashboards: new Set([dashboardType.H2H, dashboardType.FUEL]), client });

    await vi.advanceTimersByTimeAsync(100);

    expect(client.write).toHaveBeenCalledWith(dashboardType.H2H, '{"data":null}');
    expect(client.write).toHaveBeenCalledWith(
      dashboardType.FUEL,
      expect.stringContaining('"fuelLevel":12.5'),
    );

    irsdkRepository.loadTelemetryFixture('tests/fixtures/telemetry-mock/fuel/one-lap-sample.json');
    await vi.advanceTimersByTimeAsync(100);

    expect(client.write).toHaveBeenCalledWith(
      dashboardType.H2H,
      expect.stringContaining('"name":"Player"'),
    );
    expect(client.write).toHaveBeenCalledWith(
      dashboardType.FUEL,
      expect.stringContaining('"fuelLevel":50'),
    );
    expect(client.close).not.toHaveBeenCalled();
  });
});
