// Converts the existing rounded bucket boundary to an array slot for recording and lookup.
import {
  normalizeTrackPct,
  type NormalizeTrackPctInput,
} from '#server/utils/normalize-track-pct.ts';

export const referenceSegmentIndex = (input: NormalizeTrackPctInput): number =>
  Math.round(normalizeTrackPct(input) / input.referenceInterval);
