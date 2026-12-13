// Interpolates elapsed lap time when a gap calculation queries a reference position.
import type { ReferenceLap } from '#repository/reference-lap.repository.ts';
import { referenceSegmentIndex } from '#server/utils/reference-segment-index.ts';

export type InterpolateTimeAtTrackPositionInput = {
  lap: ReferenceLap;
  currentTrackPositionPct: number;
  referenceInterval: number;
};

export const interpolateTimeAtTrackPosition = ({
  lap,
  currentTrackPositionPct,
  referenceInterval,
}: InterpolateTimeAtTrackPositionInput): number | null => {
  const index = referenceSegmentIndex({ trackPct: currentTrackPositionPct, referenceInterval });
  const position = lap.trackPositions[index];

  if (!Number.isFinite(position)) return null;

  const time = lap.elapsedTimes[index];

  const nextIndex = referenceSegmentIndex({
    trackPct: currentTrackPositionPct + referenceInterval,
    referenceInterval,
  });

  const nextPosition = lap.trackPositions[nextIndex];

  if (!Number.isFinite(nextPosition)) return time;

  const crossedFinishLine = nextPosition - position <= 0;
  const distance = crossedFinishLine ? 1 - position + nextPosition : nextPosition - position;

  const nextTime = crossedFinishLine
    ? lap.elapsedTimes[nextIndex] + (lap.finishTime - lap.startTime)
    : lap.elapsedTimes[nextIndex];

  const fraction = (currentTrackPositionPct - position) / distance;

  return time + fraction * (nextTime - time);
};
