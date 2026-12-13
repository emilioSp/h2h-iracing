// Verifies reference lap tracking and interpolation during regression tests.
import { assert, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { gapUnit } from '#common/constants/gap-unit.ts';
import { gapCars } from '#fixtures/gap-cars.ts';
import { lapSamples } from '#fixtures/lap-samples.ts';
import driverRepository from '#repository/driver.repository.ts';
import irsdkRepository from '#repository/irsdk.repository.ts';
import referenceLapRepository from '#repository/reference-lap.repository.ts';
import { interpolateTimeAtTrackPosition } from '#server/utils/interpolate-time-at-track-position.ts';
import { normalizeTrackPct } from '#server/utils/normalize-track-pct.ts';
import { getGap } from '#service/gap.service.ts';
import referenceLapService from '#service/reference-lap.service.ts';
import { findTrafficBehind } from '#service/traffic.service.ts';

beforeEach(() => {
  referenceLapRepository.resetReferenceLaps();
});

// Exact results captured with the original Map-backed reader.
describe('recorded reference laps', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const startRecording = (lengthMeters: number) => {
    irsdkRepository.loadTelemetryFixture(
      'tests/fixtures/telemetry-mock/reference-lap/session-start.json',
    );
    referenceLapService.initReferenceInterval(lengthMeters);
    const positions = vi.spyOn(irsdkRepository, 'getLapDistPct');
    const time = vi.spyOn(irsdkRepository, 'getSessionTime');

    type Reading = { meters: number; seconds: number };

    return async ({ meters, seconds }: Reading) => {
      positions.mockResolvedValue([meters / lengthMeters]);
      time.mockResolvedValue(seconds);
      await referenceLapService.updateReferenceLaps();
    };
  };

  it('given three readings in one segment when recorded then only the latest position and time remain', async () => {
    const record = startRecording(5000);
    await record({ meters: 0, seconds: 0 });
    await record({ meters: 21, seconds: 1.2 });
    await record({ meters: 24, seconds: 1.3 });
    await record({ meters: 28, seconds: 1.4 });

    const lap = referenceLapRepository.getActiveRefLap(0);
    expect(lap?.trackPositions[2]).toBe(28 / 5000);
    expect(lap?.elapsedTimes[2]).toBe(1.4);
    expect(lap?.trackPositions[3]).toBeNaN();
    expect(lap?.elapsedTimes[3]).toBeNaN();
  });

  it('given a 5000 m circuit when recording at 2500 m then active samples use 8000 bytes', async () => {
    const record = startRecording(5000);
    await record({ meters: 0, seconds: 0 });
    await record({ meters: 2500, seconds: 50 });
    const lap = referenceLapRepository.getActiveRefLap(0);
    assert.isNotNull(lap);
    expect(lap.trackPositions.byteLength + lap.elapsedTimes.byteLength).toBe(8000);
  });

  it('given a 5191.4 m circuit when retaining a complete lap then recent samples use 8320 bytes', async () => {
    const record = startRecording(5191.4);

    for (let i = 0; i < 519; i++) {
      await record({ meters: i * 10 + 5, seconds: i * 0.19 });
    }

    await record({ meters: 5191, seconds: 99.98 });
    await record({ meters: 5, seconds: 100 });
    const lap = referenceLapRepository.getRefLap(0);
    assert.isNotNull(lap);
    expect(lap.trackPositions.byteLength + lap.elapsedTimes.byteLength).toBe(8320);
  });

  it.each([
    { segments: 310, repeats: 20, expected: null },
    { segments: 311, repeats: 0, expected: 100 },
    { segments: 312, repeats: 0, expected: 100 },
  ])(
    'given $segments segments and $repeats repeats on 5191.4 m when crossing then reference seconds are $expected',
    async ({ segments, repeats, expected }) => {
      const record = startRecording(5191.4);

      for (let i = 0; i < segments - 1; i++) {
        await record({ meters: i * 10 + 5, seconds: i * 0.2 });

        if (i < repeats) await record({ meters: i * 10 + 7, seconds: i * 0.2 + 0.04 });
      }

      await record({ meters: 5191, seconds: 99.98 });
      await record({ meters: 5, seconds: 100 });

      const lap = referenceLapRepository.getRefLap(0);
      expect(lap && lap.finishTime - lap.startTime).toBe(expected);
    },
  );

  it.each([
    { meters: 9.5, expected: 2.375 },
    { meters: 10, expected: 2.6 },
    { meters: 10.5, expected: 2.7 },
    { meters: 25, expected: 5 },
    { meters: 35, expected: null },
  ])(
    'given readings at 0, 12 and 22 m when querying $meters m then reference seconds are $expected',
    async ({ meters, expected }) => {
      const record = startRecording(5120);
      await record({ meters: 0, seconds: 0 });
      await record({ meters: 12, seconds: 3 });
      await record({ meters: 22, seconds: 5 });
      const lap = referenceLapRepository.getActiveRefLap(0);
      assert.isNotNull(lap);
      expect(
        interpolateTimeAtTrackPosition({
          lap,
          currentTrackPositionPct: meters / 5120,
          referenceInterval: referenceLapService.getReferenceInterval(),
        }),
      ).toBe(expected);
    },
  );

  it('given a full 25378 m lap when querying the partial final segment after crossing then the time is 499.875 seconds', async () => {
    const record = startRecording(25378);

    for (let i = 0; i < 2537; i++) {
      await record({ meters: i * 10 + 5, seconds: (i * 499.875) / 2537 });
    }

    await record({ meters: 25375, seconds: 499.875 });
    await record({ meters: 5, seconds: 500 });

    const lap = referenceLapRepository.getRefLap(0);
    assert.isNotNull(lap);
    expect(
      interpolateTimeAtTrackPosition({
        lap,
        currentTrackPositionPct: 25375 / 25378,
        referenceInterval: referenceLapService.getReferenceInterval(),
      }),
    ).toBe(499.875);
  });

  const recordTrailingCarLap = async () => {
    const record = startRecording(5000);

    for (let i = 0; i < 500; i++) {
      await record({ meters: i * 10 + 5, seconds: i * 0.2 });
    }

    await record({ meters: 5, seconds: 100 });
  };

  it('given a recorded 100 s lap and two 120 s cars when H2H computes the gap behind then it returns one second', async () => {
    await recordTrailingCarLap();
    vi.spyOn(irsdkRepository, 'getLapDistPct').mockResolvedValue([1005 / 5000, 1055 / 5000]);
    vi.spyOn(irsdkRepository, 'getLapsCompleted').mockResolvedValue([2, 2]);
    vi.spyOn(irsdkRepository, 'getOnPitRoad').mockResolvedValue([false, false]);
    vi.spyOn(driverRepository, 'getClassEstLapTime').mockReturnValue(120);

    const result = await getGap({ player: gapCars[1], behind: gapCars[0], ahead: null });
    expect(result.gapBehind).toEqual({ value: 1, unit: gapUnit.SECONDS });
  });

  it('given a recorded 100 s lap for a 110 s car behind a 120 s player when traffic computes the gap then it returns one second', async () => {
    await recordTrailingCarLap();
    const lap = referenceLapRepository.getRefLap(0);
    assert.isNotNull(lap);

    const cars = findTrafficBehind({
      playerCarIdx: 1,
      playerClassEstLapTime: 120,
      drivers: [
        { ...gapCars[0].driver, classEstLapTime: 110 },
        { ...gapCars[1].driver, classEstLapTime: 120 },
      ],
      lapDistPct: [1005 / 5000, 1055 / 5000],
      lapsCompleted: [2, 2],
      onPitRoad: [false, false],
      referenceLaps: new Map([[0, lap]]),
      referenceInterval: referenceLapService.getReferenceInterval(),
    });

    expect(cars[0]?.gapSeconds).toBe(1);
  });
});

const consecutiveSamples = (count: number) =>
  lapSamples({
    sampleSlotsPerLap: 500,
    readings: Array.from({ length: count }, (_, i) => [i, i * 0.002, i]),
  });

describe('updateReferenceLaps', () => {
  const loadReferenceLapScenario = async (scenario: string) => {
    irsdkRepository.loadTelemetryFixture(
      `tests/fixtures/telemetry-mock/reference-lap/${scenario}.json`,
    );
    await driverRepository.refreshDriverInfo();
    referenceLapService.initReferenceInterval(await irsdkRepository.getTrackLengthMeters());
  };

  it('given iRacing reports a negative lap position when reference laps are updated then no active lap is created', async () => {
    await loadReferenceLapScenario('negative');
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getActiveRefLap(0)).toBeNull();
  });
  it('given iRacing reports the first point of a lap when reference laps are updated then a new active lap is created', async () => {
    await loadReferenceLapScenario('session-start');
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getActiveRefLap(0)).toEqual({
      startTime: 50,
      finishTime: -1,
      ...lapSamples({ sampleSlotsPerLap: 500, readings: [[249, 0.5, 0]] }),
      lastTrackedPct: 0.5,
      isOnPitRoad: false,
    });
  });
  it('given iRacing reports two points in different buckets when reference laps are updated then both points are stored', async () => {
    await loadReferenceLapScenario('two-points');
    await irsdkRepository.refreshTelemetry();
    await referenceLapService.updateReferenceLaps();
    await irsdkRepository.refreshTelemetry();
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getActiveRefLap(0)?.sampleCount).toBe(2);
  });
  it('given iRacing repeats a point in the same bucket when reference laps are updated then no duplicate point is stored', async () => {
    await loadReferenceLapScenario('two-points');
    await irsdkRepository.refreshTelemetry();
    await referenceLapService.updateReferenceLaps();
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getActiveRefLap(0)?.sampleCount).toBe(1);
  });
  it('given iRacing reports that a car entered pit road when reference laps are updated then its active lap is dirty', async () => {
    await loadReferenceLapScenario('pit-road');
    referenceLapRepository.setActiveRefLap({
      carIdx: 0,
      lap: {
        startTime: 0,
        finishTime: -1,
        ...consecutiveSamples(5),
        lastTrackedPct: 0.5,
        isOnPitRoad: false,
      },
    });
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getActiveRefLap(0)?.isOnPitRoad).toBe(true);
  });
  it('given iRacing reports a finish-line crossing when reference laps are updated then a new active lap starts', async () => {
    await loadReferenceLapScenario('finish');
    referenceLapRepository.setActiveRefLap({
      carIdx: 0,
      lap: {
        startTime: 0,
        finishTime: -1,
        ...consecutiveSamples(5),
        lastTrackedPct: 0.97,
        isOnPitRoad: false,
      },
    });
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getActiveRefLap(0)).toEqual({
      startTime: 80,
      finishTime: -1,
      ...lapSamples({ sampleSlotsPerLap: 500, readings: [[5, 0.01, 0]] }),
      lastTrackedPct: 0.01,
      isOnPitRoad: false,
    });
  });
  it('given iRacing reports a complete clean lap when reference laps are updated then the lap enters the recent window', async () => {
    await loadReferenceLapScenario('finish');
    referenceLapRepository.setActiveRefLap({
      carIdx: 0,
      lap: {
        startTime: 0,
        finishTime: -1,
        ...consecutiveSamples(referenceLapService.getMinPointsForValidLap()),
        lastTrackedPct: 0.97,
        isOnPitRoad: false,
      },
    });
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getRefLap(0)).not.toBeNull();
  });
  it('given iRacing reports a lap below the point threshold when reference laps are updated then the lap is excluded from the recent window', async () => {
    await loadReferenceLapScenario('finish');
    referenceLapRepository.setActiveRefLap({
      carIdx: 0,
      lap: {
        startTime: 0,
        finishTime: -1,
        ...consecutiveSamples(referenceLapService.getMinPointsForValidLap() - 1),
        lastTrackedPct: 0.97,
        isOnPitRoad: false,
      },
    });
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getRefLap(0)).toBeNull();
  });
  it('given iRacing reports a dirty lap when reference laps are updated then the lap is excluded from the recent window', async () => {
    await loadReferenceLapScenario('finish');
    referenceLapRepository.setActiveRefLap({
      carIdx: 0,
      lap: {
        startTime: 0,
        finishTime: -1,
        ...consecutiveSamples(referenceLapService.getMinPointsForValidLap()),
        lastTrackedPct: 0.97,
        isOnPitRoad: true,
      },
    });
    await referenceLapService.updateReferenceLaps();
    expect(referenceLapRepository.getRefLap(0)).toBeNull();
  });
});

describe('normalizeTrackPct', () => {
  it('given the track position is at the start line when the position is normalized then zero is returned', () => {
    expect(
      normalizeTrackPct({
        trackPct: 0,
        referenceInterval: 10 / 5_000,
      }),
    ).toBe(0);
  });
  it('given the track position is on a bucket boundary when the position is normalized then the position is unchanged', () => {
    expect(
      normalizeTrackPct({
        trackPct: 10 / 5_000,
        referenceInterval: 10 / 5_000,
      }),
    ).toBe(10 / 5_000);
  });
  it('given the track position is between bucket boundaries when the position is normalized then it is truncated to the lower boundary', () => {
    const interval = 10 / 5_000;
    const positionBetweenBoundaries = interval * 1.5;
    expect(
      normalizeTrackPct({
        trackPct: positionBetweenBoundaries,
        referenceInterval: 10 / 5_000,
      }),
    ).toBe(interval);
  });
  it('given the track position is negative when the position is normalized then it is clamped to zero', () => {
    expect(
      normalizeTrackPct({
        trackPct: -0.1,
        referenceInterval: 10 / 5_000,
      }),
    ).toBe(0);
  });
});

describe('interpolateTimeAtTrackPosition', () => {
  it('given the target bucket has no reference point when the time is interpolated then null is returned', () => {
    const lap = {
      ...lapSamples({ sampleSlotsPerLap: 500, readings: [[250, 0.5, 50]] }),
      startTime: 0,
      finishTime: 100,
      lastTrackedPct: 0,
      isOnPitRoad: false,
    };

    expect(
      interpolateTimeAtTrackPosition({
        referenceInterval: 10 / 5_000,
        lap,
        currentTrackPositionPct: 0.3,
      }),
    ).toBeNull();
  });
  it('given the next reference point is missing when the time is interpolated then the known time is returned', () => {
    const trackPct = 0.5;

    const lap = {
      ...lapSamples({ sampleSlotsPerLap: 500, readings: [[249, 0.5, 50]] }),
      startTime: 0,
      finishTime: 100,
      lastTrackedPct: 0,
      isOnPitRoad: false,
    };

    expect(
      interpolateTimeAtTrackPosition({
        referenceInterval: 10 / 5_000,
        lap,
        currentTrackPositionPct: trackPct,
      }),
    ).toBe(50);
  });
  it('given two reference points surround the track position when the time is interpolated then the time is linearly interpolated', () => {
    const interval = 10 / 5_000;

    const lap = {
      ...lapSamples({
        sampleSlotsPerLap: 500,
        readings: [
          [0, 0, 0],
          [1, interval, 10],
        ],
      }),
      startTime: 0,
      finishTime: 100,
      lastTrackedPct: 0,
      isOnPitRoad: false,
    };

    expect(
      interpolateTimeAtTrackPosition({
        referenceInterval: 10 / 5_000,
        lap,
        currentTrackPositionPct: interval / 2,
      }),
    ).toBeCloseTo(5, 10);
  });
  it('given reference points cross the finish line when the time is interpolated then the completed lap time is used for interpolation', () => {
    const interval = 10 / 5_000;
    const lapTime = 100;
    const lastPct = 1 - interval;

    const lap = {
      ...lapSamples({
        sampleSlotsPerLap: 500,
        readings: [
          [499, lastPct, lastPct * lapTime],
          [0, 0, 0],
        ],
      }),
      startTime: 0,
      finishTime: lapTime,
      lastTrackedPct: 0,
      isOnPitRoad: false,
    };

    const currentTrackPositionPct = lastPct + interval / 2;
    const expected = lastPct * lapTime + (interval / 2) * lapTime;
    expect(
      interpolateTimeAtTrackPosition({
        referenceInterval: 10 / 5_000,
        lap,
        currentTrackPositionPct,
      }),
    ).toBeCloseTo(expected, 3);
  });
});
