---
type: ADR
id: 'ADR-008'
title: 'Store reference lap samples in two Float64Arrays'
status: active
---

## Context

H2H keeps the current lap and up to five recent valid laps per car for [gap calculations](../gap-calculation.md). Each lap records at most one sample per 10 m segment.
With 60 cars on a 25,378 m circuit, six laps per car can hold up to 913,680 samples.

The original `Map` stores a normalized position as the key and a separate object with the measured position and elapsed time as the value. The circuit length and
segment size already tell us how many slots we need and where each sample belongs. Storing a key and an object for every sample adds avoidable memory overhead.

## Decision

Replace the sample `Map` within each lap with two `Float64Array` instances. Use the same segment index for the measured lap fraction and elapsed seconds.
Keep the measured position because [interpolation](../gap-calculation.md) needs the actual location of the car, not the start of the segment. For example, a reading
at 23 m belongs to slot 2, but treating it as a reading at 20 m would change the estimated time.

## Alternatives considered

- An array of objects removes the keys but still allocates an object for every recorded segment.
- Two ordinary number arrays can be optimized by the JavaScript engine, but their storage size is not guaranteed.
- One interleaved `Float64Array` uses the same sample space but requires separate offsets for position and time. Two arrays make both values readable at the same index.

## Consequences

**The typed arrays used about 87% less memory for reference lap samples across all three simulations.** On the longest circuit with 60 cars, the difference was
91.2 MiB. These figures apply to reference lap storage, not the whole application.

| Circuit length | Cars | Original `Map` | `Float64Array` | Memory saved |
| -------------: | ---: | -------------: | -------------: | -----------: |
|      5,191.4 m |   13 |        5.1 MiB |        0.6 MiB |      4.5 MiB |
|      5,191.4 m |   60 |       23.5 MiB |        2.9 MiB |     20.6 MiB |
|     25,378.0 m |   60 |      105.2 MiB |       14.0 MiB | **91.2 MiB** |

The simulation used Node.js 26.12.1 on macOS, with a sample every 33 ms at 50 m/s. Each car had five completed laps and half a lap in progress. We measured heap
and ArrayBuffer usage after garbage collection, comparing the original lap records with the same samples copied into typed arrays.

**Why the savings grow with circuit length and grid size:** each lap needs only two arrays, regardless of how many segments it contains. Each slot reserves
16 bytes for two values at JavaScript `number` precision, excluding array headers and lap metadata.

| Circuit length | Cars | Laps per car | Maximum sample objects with `Map` | Typed arrays instead |
| -------------: | ---: | -----------: | --------------------------------: | -------------------: |
|      5,191.4 m |   13 |            6 |                            40,560 |                  156 |
|      5,191.4 m |   60 |            6 |                           187,200 |                  720 |
|     25,378.0 m |   60 |            6 |                           913,680 |                  720 |

The trade-off is that each lap reserves all slots up front, even if few samples arrive. Use `NaN` for missing samples because zero is a valid time. Count only the
first write to each slot when checking lap coverage; later readings replace the sample.
