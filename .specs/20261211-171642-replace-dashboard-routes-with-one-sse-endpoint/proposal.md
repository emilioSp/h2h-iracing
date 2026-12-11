# Replace dashboard routes with one SSE endpoint

## Problem

The Node server exposes a separate SSE route for each overlay. The desktop manager needs to receive updates for several overlays over one connection.

## Goal and scope

Deliver the Node-only first step of the [Tauri architecture plan](../../tauri_architecture.md). Retire the old SSE routes without a compatibility bridge. Remove tests that depend on the retired routes, while keeping coverage for behavior that does not depend on them.

## Out of scope

Connecting the desktop manager and overlay windows to the new stream, bundling assets with Tauri, and removing Node's static file serving. Until the client migration, the existing overlay pages still load but no longer receive live telemetry.

## Required behavior

See [spec.md](spec.md). See [design.md](design.md) for the architectural decision.
