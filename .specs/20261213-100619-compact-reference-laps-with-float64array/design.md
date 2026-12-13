# 20261213-100619-compact-reference-laps-with-float64array: Compact reference laps with Float64Array

## Decisions

Use two separate Float64Array instances per lap for [reference lap samples](spec.md#req1-the-telemetry-reader-must-store-active-and-recent-lap-samples-within-16-bytes-per-track-segment). Two 64-bit values retain JavaScript number precision without a Map entry or object per sample.

Use the same segment index in both arrays: `trackPositions` stores the measured lap fraction and `elapsedTimes` stores seconds. Separate arrays make each value explicit without alternating offsets. Initialize missing samples to `NaN`. Count a segment only on its first write so overwriting it does not inflate coverage.

## Risks and limits

The segment identifies the slot, not the exact position used for interpolation. Keep the existing segment boundaries in both recording and lookup, including near the finish line. Zero is a valid elapsed time.
