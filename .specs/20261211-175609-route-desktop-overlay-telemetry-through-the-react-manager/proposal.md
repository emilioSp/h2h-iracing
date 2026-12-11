# 20261211-175609-route-desktop-overlay-telemetry-through-the-react-manager: Route desktop overlay telemetry through the React manager

## Problem

Task 1 replaced the per-dashboard SSE routes with one multiplexed endpoint. The desktop overlays still use the removed routes, so they cannot display live telemetry.

## Goal and scope

Restore live telemetry to all six desktop overlays by making the React manager the sole SSE client and forwarding updates to each overlay window. This is [task 2 of the architecture plan](../../tauri_architecture.md#2-tauri-connect-the-react-manager-and-overlays-through-events).

## Out of scope

Bundling overlay pages and previews with Tauri, removing Node static hosting, and changing startup so Edit Layout works without Node belong to task 3. No browser, OBS, or SimHub live fallback is added.

See [required behavior](spec.md) and [design](design.md).
