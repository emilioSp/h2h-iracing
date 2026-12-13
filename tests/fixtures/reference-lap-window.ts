// Supplies six laps when tests check fastest-lap selection and expiry from a five-lap window.
import type { ReferenceLap } from '#repository/reference-lap.repository.ts';

export const referenceLapWindow: ReferenceLap[] = [
  { startTime: 0, finishTime: 45 },
  { startTime: 50, finishTime: 99 },
  { startTime: 99, finishTime: 150 },
  { startTime: 150, finishTime: 200 },
  { startTime: 200, finishTime: 248 },
  { startTime: 248, finishTime: 300 },
].map((times) => ({
  ...times,
  trackPositions: new Float64Array(0),
  elapsedTimes: new Float64Array(0),
  sampleCount: 0,
  lastTrackedPct: 0.99,
  isOnPitRoad: false,
}));
