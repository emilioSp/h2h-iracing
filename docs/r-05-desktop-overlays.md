# R-05: Desktop overlays without SimHub — technical design

The desktop app targets Windows 11 x64. macOS is for development with local Node and telemetry dumps, not for distribution.
[MVP specification](../.specs/20261210-151116-r-05-desktop-app-code-layout/spec.md) ·
[Single-stream server specification](../.specs/20261211-171642-replace-dashboard-routes-with-one-sse-endpoint/spec.md) ·
[Selected manager prototype](../.specs/20261210-151116-r-05-desktop-app-code-layout/prototypes/index.html#sheet).

## Driver workflow

Open the desktop launcher or use the [macOS development launcher](../README.md#macos-desktop-development-app). Live overlays are unavailable until the desktop client
migrates to the new SSE endpoint. **Edit Layout** shows fixed previews for enabled overlays, even when iRacing is closed. Drag the labeled previews to move them, or
select one in the manager and use **Scale** to resize it from 25% to 150%. **Save Layout** stores positions and scales, exits preview mode, and lets clicks pass through
again.

## Integration and compatibility

At 100%, Car Dashboard, H2H, Weather and Fuel use 800×480 windows, Spotter uses 800×200, and Traffic uses 500×200. During a session, Spotter and Traffic let the game show
through wherever there is no warning on screen.

During editing, the visible windows are those enabled at entry; saving returns control to the current enabled flags. Enabling or disabling an overlay saves that choice
immediately, but does not save pending position or scale changes.

`overlay-layout.json` lives beside the executable and requires a `scale` for every overlay (`1.0` means 100%). Older development files without scales are not supported.
To start over at 100%, close the app and move the old layout file out of that folder.

The launcher starts Node as a separate process: local Node on macOS, bundled `node.exe` on Windows. The separate server-only launcher does not share the desktop
launcher's server. Node still serves the dashboard pages, but the old SSE routes are gone. Live telemetry is unavailable in those pages in Tauri, SimHub, and OBS until
their clients support the [new SSE endpoint](../README.md#api).

## Windows packaging

Run `npm run package` on macOS with Homebrew LLVM and LLD, the Rust target `x86_64-pc-windows-msvc` and `cargo-xwin`. It adds the desktop executable to the same ZIP as
the server-only launcher. The first cross-build downloads the Windows build libraries. Windows 11 provides WebView2; the ZIP does not include an installer.

## Implementation order

The original macOS MVP covered steps 1–3. Steps 4–5 cover Windows packaging and verification separately.

1. Start the native container and its own local server; confirm that closing the app stops its child.
2. Build the timing-sheet manager and open the existing dashboards in independently controlled native windows.
3. Connect edit/save, click-through and JSON restore; check the complete flow on macOS with local Node and the repository telemetry dumps. Use another window to check
   click-through.
4. Add the Windows desktop executable to the existing ZIP alongside the server-only launcher. Reuse its bundled Node runtime and server files.
5. On the owner's PC, start from the ZIP, position the enabled overlays without telemetry, then focus borderless iRacing. Check stacking, input and restart placement.
   Browser or macOS checks cannot establish the Windows result.
