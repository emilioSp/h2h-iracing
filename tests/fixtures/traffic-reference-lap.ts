// Supplies a 100-second reference segment when traffic tests compare estimated and recorded gaps.
import { lapSamples } from '#fixtures/lap-samples.ts';
import type { ReferenceLap } from '#repository/reference-lap.repository.ts';

export const trafficReferenceLap: ReferenceLap = {
  startTime: 0,
  finishTime: 100,
  lastTrackedPct: 1,
  isOnPitRoad: false,
  ...lapSamples({
    sampleSlotsPerLap: 128,
    readings: [
      [24, 0.1875, 18.75],
      [25, 0.1953125, 19.53125],
      [26, 0.203125, 20.3125],
    ],
  }),
};
