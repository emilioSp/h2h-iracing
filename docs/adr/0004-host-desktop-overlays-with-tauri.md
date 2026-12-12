---
type: ADR
id: 'ADR-004'
title: 'Host desktop overlays with Tauri'
status: active
---

## Context

[R-05](../roadmap/r-05-create-a-dedicated-h2h-ui-without-simhub.md) needs windows that stay above borderless iRacing and let clicks reach the game. Windows is the release
target; the team also wants to try the same app on macOS with telemetry dumps.

## Decision

Use Tauri v2 to host the existing dashboards. Prefer the system webview to shipping another browser engine in the Windows ZIP. Keep the local Node server described in
[ADR-001](0001-use-a-local-backend-with-browser-overlays.md); the desktop app starts it as a separate process.

## Alternatives considered

- Electron would support both platforms and let us manage windows in TypeScript without Rust, but ships Chromium and Node alongside the app.
- WPF with WebView2 would reuse the Windows webview, but we could not run the same desktop app on macOS for local development and testing with telemetry dumps. Windows
  remains the only release target.

## Consequences

- The desktop host requires Rust to build. The React dashboards and Node.js telemetry server remain independent of Rust.
- Limiting distribution size and impact on the game are goals. No comparative package size, startup time, memory usage or in-game frame rate has been measured. This
  decision does not assume Tauri is faster than Electron.
