// Supplies a 90-second reference lap when gap tests compare positions and finish-line wrapping.
import { lapSamples } from '#fixtures/lap-samples.ts';
import type { ReferenceLap } from '#repository/reference-lap.repository.ts';

export const gapReferenceLap: ReferenceLap = {
  startTime: 0,
  finishTime: 90,
  lastTrackedPct: 0.99,
  isOnPitRoad: false,
  ...lapSamples({
    sampleSlotsPerLap: 500,
    readings: [
      [10, 0.022, 1.98],
      [50, 0.1, 9],
      [51, 0.10200000000000001, 9.180000000000001],
      [149, 0.3, 27],
      [150, 0.302, 27.18],
      [249, 0.5, 45],
      [250, 0.502, 45.18],
      [489, 0.98, 88.2],
      [490, 0.982, 88.38],
    ],
  }),
};
