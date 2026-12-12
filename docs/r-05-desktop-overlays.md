# R-05: Desktop overlays without SimHub — technical design

The desktop app targets Windows 11 x64. macOS is for development with local Node and telemetry dumps, not for distribution.
[MVP specification](../.specs/20261210-151116-r-05-desktop-app-code-layout/spec.md) · [SSE architecture decision](adr/0005-multiplex-dashboard-updates-over-sse.md) ·
[Selected manager prototype](../.specs/20261210-151116-r-05-desktop-app-code-layout/prototypes/index.html#sheet).

## Driver workflow

Open the desktop launcher or use the [macOS development launcher](../README.md#macos-desktop-development-app). Enabled overlays show live data when iRacing reports a
valid player car. **Edit Layout** pauses live telemetry and shows fixed previews, even when the telemetry reader is stopped or iRacing is closed. Drag the previews or use
**Scale** to resize them from 25% to 150%. **Background opacity** adjusts the background from transparent (0%) to opaque (100%) without fading text or indicators. Spotter
and Traffic already have transparent backgrounds, so the slider has no visual effect on them. **Save Layout** stores positions, scales and background opacity, resumes
live mode, and lets clicks pass through again. **Hide overlays** hides every enabled overlay window at once without stopping their live updates, so turning it off brings
them back with the next telemetry value. It starts off at every launch and is unavailable while editing the layout. The physical **Ctrl + Space** toggles the same switch
from anywhere, including while iRacing or another application has focus. If the system or another application already owns the combination, the app starts without it and
the header switch still works.

## Integration and compatibility

At 100%, Car Dashboard, H2H, Weather and Fuel use 800×480 windows, Spotter uses 800×200, and Traffic uses 500×200. During a session, Spotter and Traffic let the game show
through wherever there is no warning on screen.

During editing, the visible windows are those enabled at entry; saving returns control to the current enabled flags. Enabling or disabling an overlay saves that choice
immediately, but does not save pending position, scale or opacity changes.

`overlay-layout.json` lives beside the executable and requires both `scale` and `opacity` for every overlay (`1.0` means 100%). Older files without either field are not
supported. To start over at 100%, close the app and move the old layout file out of that folder.

The launcher starts Node as a separate process: local Node on macOS, bundled `node.exe` on Windows. The manager reports whether that reader is listening or stopped, not
whether iRacing is connected. If iRacing disconnects, the live overlays hide and can resume when telemetry returns. If the reader stops, reopen the desktop app to start
it again. The server does not host overlay pages for browsers, SimHub, or OBS.

## Windows packaging

Run `npm run package` on macOS with Homebrew LLVM and LLD, the Rust target `x86_64-pc-windows-msvc` and `cargo-xwin`. It assembles the desktop executable and the
telemetry reader into one ZIP. The first cross-build downloads the Windows build libraries. Windows 11 provides WebView2; the ZIP does not include an installer.

## Implementation order

The original macOS MVP covered steps 1–3. Steps 4–5 cover Windows packaging and verification separately.

1. Start the native container and its own local server; confirm that closing the app stops its child.
2. Build the timing-sheet manager and open the existing dashboards in independently controlled native windows.
3. Connect edit/save, click-through and JSON restore; check the complete flow on macOS with local Node and the repository telemetry dumps. Use another window to check
   click-through.
4. Add the Windows desktop executable to the existing ZIP alongside the server-only launcher. Reuse its bundled Node runtime and server files.
5. On the owner's PC, start from the ZIP, position the enabled overlays without telemetry, then focus borderless iRacing. Check stacking, input and restart placement.
   Browser or macOS checks cannot establish the Windows result.
