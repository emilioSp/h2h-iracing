# 20261213-100619-compact-reference-laps-with-float64array: Compact reference laps with Float64Array

## Requirements

### REQ1: The telemetry reader MUST store active and recent lap samples within 16 bytes per track segment

Delta: modified

The budget covers sample storage, excluding fixed per-lap metadata and array headers. Each 10 m segment, including a partial final segment, holds the actual sampled position and elapsed seconds at full numeric precision.

Verified by: [AC1](#ac1-sample-storage-per-lap)

#### AC1: Sample storage per lap

- GIVEN a circuit of known length
- WHEN the reader retains a lap
- THEN its sample storage fits within 16 bytes per segment.

| Circuit | Lap retained | Maximum sample bytes |
| --- | --- | ---: |
| 5,000 m | Active lap at 2,500 m | 8,000 |
| 5,191.4 m | Completed valid lap in recent history | 8,320 |

### REQ2: The repository MUST retain the characterization tests as permanent regressions run by `npm test`

Delta: added

Keep the deterministic inputs and frozen Map results for every scenario in AC2–AC6 in version control. Remove temporary comparison code after migration. The tests run against the current reader without a copy of the old algorithm.

Verified by: [AC2](#ac2-latest-reading-in-a-segment), [AC3](#ac3-coverage-on-a-circuit-with-a-partial-final-segment), [AC4](#ac4-interpolation-around-segment-boundaries), [AC5](#ac5-partial-segment-before-the-finish-line), [AC6](#ac6-race-gaps-from-a-recorded-lap), [AC7](#ac7-permanent-regression-suite)

#### Migration safeguard

Before changing production code, run the new characterization checks against the original Map implementation. Freeze the observed results for deterministic telemetry, then replay identical inputs after migration. Compare unrounded results exactly, including missing values. If the baseline disagrees with an example, stop and report the discrepancy rather than changing the algorithm or expectations. Keep the existing regression coverage.

#### AC2: Latest reading in a segment

- GIVEN three different readings in one segment with no sample in the next segment
- WHEN the recorded sample is read back
- THEN it is the latest position and elapsed time pair.

| Circuit | Readings since lap start | Segment read | Expected sample |
| --- | --- | --- | --- |
| 5,000 m | 21 m at 1.20 s, 24 m at 1.30 s, 28 m at 1.40 s | 20 to <30 m | 28 m at 1.40 s |

#### AC3: Coverage on a circuit with a partial final segment

- GIVEN a clean 100 s lap recorded from telemetry on a 5,191.4 m circuit with no prior history
- WHEN the car crosses the finish line
- THEN the lap is available as a reference only from 311 distinct recorded segments onward.

| Distinct segments including the last | Extra readings in already recorded segments | Reference after crossing |
| ---: | ---: | --- |
| 310 | 20 | None |
| 311 | 0 | 100 s lap |
| 312 | 0 | 100 s lap |

#### AC4: Interpolation around segment boundaries

- GIVEN a 5,120 m circuit with samples at 0 m (0 s), 12 m (3 s) and 22 m (5 s), and no sample from 30 to 40 m
- WHEN the reference time is queried around segment boundaries
- THEN the result matches the original interpolation, including missing values.

| Recorded samples on a 5,120 m circuit (m : s) | Query (m) | Reference time |
| --- | ---: | ---: |
| 0:0, 12:3, 22:5 | 9.5 | 2.375 s |
| 0:0, 12:3, 22:5 | 10 | 2.6 s |
| 0:0, 12:3, 22:5 | 10.5 | 2.7 s |
| 0:0, 12:3, 22:5 | 25 | 5 s |
| 0:0, 12:3, 22:5 | 35 | null |

#### AC5: Partial segment before the finish line

- GIVEN a clean 500 s lap on a 25,378 m circuit recorded from telemetry with every segment populated
- WHEN the reference time is queried at the final measured position
- THEN the result is the time recorded in the partial final segment.

| Circuit | Last reading before crossing | Query after crossing | Reference time |
| --- | --- | --- | --- |
| 25,378 m | 25,375 m at 499.875 s | 25,375 m | 499.875 s |

#### AC6: Race gaps from a recorded lap

- GIVEN two cars on track with two laps completed and a clean reference lap recorded from telemetry for the trailing car
- WHEN each consumer computes the gap behind the player
- THEN the gap in seconds equals the recorded time difference, not the class estimate.

Example: On a 5,000 m circuit, record a full 100 s lap for the trailing car with readings at 5 m, 15 m and every 10 m thereafter through 4,995 m, spaced 0.2 s apart. Cross the line at 5 m after 100 s. With the player at 1,055 m and the trailing car at 1,005 m, use these independent race scenarios:

| Consumer | Player / trailing class estimates | Player / trailing positions | Expected gap behind |
| --- | --- | --- | --- |
| H2H, same class | 120 s / 120 s | 1,055 m / 1,005 m | 1 s |
| Traffic, faster class behind | 120 s / 110 s | 1,055 m / 1,005 m | 1 s |

#### AC7: Permanent regression suite

- GIVEN a clean checkout after migration with dependencies installed and no legacy algorithm or temporary comparison tools
- WHEN a developer runs `npm test`
- THEN the suite checks every AC2–AC6 scenario against its frozen pre-migration result.

Example: On a 5,191.4 m circuit, if a future change rejects a clean 100 s lap covering 311 distinct segments, `npm test` fails because the recorded result is a valid 100 s reference lap.
