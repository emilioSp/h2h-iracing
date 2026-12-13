# 20261213-100619-compact-reference-laps-with-float64array: Compact reference laps with Float64Array

## Problem

The telemetry reader retains a Map entry and an object for every recorded track segment. Long races with large grids can retain hundreds of thousands of points.

## Goal and scope

Reduce memory used by active and recent reference laps. Limit changes to storing and reading their samples and the related tests.

## Out of scope

Changes to sampling, lap selection, gap calculations, telemetry delivery and overlays.

See [spec.md](spec.md), [design.md](design.md), and [ADR-008: Store reference lap samples in two Float64Arrays](../../docs/adr/0008-store-reference-lap-samples-in-typed-arrays.md).
