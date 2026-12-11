# Desktop overlay visibility and Edit Layout previews

## Problem

Enabled desktop overlays show a welcome screen when iRacing has no usable telemetry. Those windows get in the driver's way, but the driver still needs to see each overlay's content while positioning it.

## Goal and scope

Show desktop overlays only when useful in normal mode. Give Edit Layout a stable preview of all six dashboards, without requiring iRacing to be running.

## Out of scope

- Changes to browser, SimHub or OBS behavior other than the shared five-second SSE retry.
- A telemetry status indicator in the manager.
- Changes to the live telemetry pipeline, including SSE routes, IRSDK and Fuel history.

## Verification boundaries

- Independent Maestro verification of the code is required. Focus new automated coverage on normal visibility and preview transitions (AC1–AC6), not one test per criterion.
- AC7 does not need a separate retry test for each dashboard or host. AC8 preserves the current Enabled behavior and does not require a new automated test.
- For AC9 and AC10, existing tests cover empty telemetry results and layout persistence, respectively, but not what the desktop displays. A manual check may cover the remaining behavior.
- A macOS check or a Windows build does not verify native Windows behavior. The owner checks the packaged app with iRacing on Windows: visibility on session entry and exit, previews with and without live data, and position and scale after Save Layout.

See [spec.md](spec.md) for behavior and [design.md](design.md) for the agreed data-source choices.
