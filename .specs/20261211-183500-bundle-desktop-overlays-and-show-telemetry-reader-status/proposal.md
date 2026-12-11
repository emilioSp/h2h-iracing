# Bundle desktop overlays and show telemetry reader status

## Problem

Tauri waits for Node before opening the manager, and the overlay windows load their pages from Node. If Node is unavailable, the user cannot edit the layout. The manager does not explicitly show whether its telemetry reader is running.

## Goal and scope

Bundle the six overlay pages and their previews with Tauri so users can edit the layout offline. Keep Node responsible for live telemetry and let the manager show the reader status reported by Rust.

## Out of scope

Manual start, stop, or restart controls; automatic process restart; changes to telemetry calculations or the SSE API; and support for browser, OBS, and SimHub overlays.

## Required behavior

See [spec.md](spec.md).
