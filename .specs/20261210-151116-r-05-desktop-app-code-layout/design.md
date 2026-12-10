# R-05: Desktop overlay MVP design

See the [technical design and implementation order](../../docs/r-05-desktop-overlays.md) and [MVP requirements](spec.md).

## Decisions

### Overlay manager layout

Use [prototype 2: Tabella tempi](prototypes/index.html#sheet) as the visual reference. The compact timing-sheet rows show each overlay's name and On/Off state at a glance. The selected overlay's details, Enabled toggle, and screenshot appear on the right.

### Native container and server

Tauri v2 hosts the React manager and the existing `/car` and `/h2h` pages on the configured local port. The native container owns the windows; neither the manager nor the dashboards launch processes.

`server.rs` starts Node directly with Rust's `std::process::Command`, without a shell or Tauri plugin. It retains the child process handle so closing the app stops only the server it started.

- **macOS development:** run local `node --env-file=.env src/server/server.ts` from the repository root with `DATA_MODE=mock`; the configured dump supplies telemetry. Windows build, packaging and validation are outside this increment.
- **Occupied port:** leave the ordinary startup failure unchanged: no port retry, server reuse or dedicated error UI.

### Layout ownership

Rust owns the JSON beside the executable: one enabled flag and an optional saved position per overlay. Enabling or disabling updates the flag without committing pending position changes. The editor uses the set of windows visible at entry until Save Layout; no live synchronization of that set is needed during a drag.

### Test strategy

Reuse Playwright for the manager and Rust tests for persistence. Check native integration manually on macOS instead of adding a desktop automation framework. See the [verification boundary](spec.md#verification-boundary) for coverage and limits.

### Code layout

Use `src-desktop-app/` at the repository root, alongside `src/`, instead of `src-tauri/`. The directory name describes its role rather than its framework. Keep the React management UI in `src/overlay-manager/`, following the existing frontend layout. The dashboards and Node server stay in place.

```text
src/
  overlay-manager/       React management UI
  server/                Existing Node telemetry server
src-desktop-app/
  Cargo.toml
  tauri.conf.json
  capabilities/
  build.rs
  src/
    main.rs              Native executable entry point
    lib.rs               App setup and commands called by React
    server.rs            Start and stop the app's Node process
    overlays.rs          Manage native overlay windows
    layout.rs            Read and save enabled states and positions
```
