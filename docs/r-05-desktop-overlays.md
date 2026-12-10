# R-05: Desktop overlays without SimHub — technical design

The desktop MVP is for macOS development with local Node and telemetry dumps. Windows distribution is planned, not part of this increment.
[MVP specification](../.specs/20261210-151116-r-05-desktop-app-code-layout/spec.md) ·
[Selected manager prototype](../.specs/20261210-151116-r-05-desktop-app-code-layout/prototypes/index.html#sheet).

## Driver workflow

Run the [macOS development launcher](../README.md#macos-desktop-development-app). Use the manager to enable Car Dashboard or H2H, choose Edit Layout, move the windows,
and save. Locked overlays sit above borderless iRacing without taking its clicks. With no telemetry, the welcome pages make positioning possible before entering a
session.

## Integration and compatibility

Tauri v2 hosts the manager and the two existing dashboard pages. The React manager controls selection and actions; the native container owns window movement,
click-through and persistence. Enabled flags are independent of position edits. During editing, the visible windows are those enabled at entry; saving returns control to
the current flags. The JSON lives next to the executable so the layout travels with the extracted folder.

On macOS the development app starts local Node as a child process, not an embedded server. The planned Windows ZIP will carry its own Node runtime. Dashboard URLs, SSE
and the telemetry pipeline stay unchanged. The separate server-only launcher remains available for SimHub and OBS. The two launchers do not share a server. No installer
or macOS release is planned.

## Implementation order

Only steps 1–3 belong to the current macOS development specification. Steps 4–5 describe future Windows work, not acceptance criteria for this increment.

1. Start the native container and its own local server; confirm that closing the app stops its child.
2. Build the timing-sheet manager and open the existing dashboards in independently controlled native windows.
3. Connect edit/save, click-through and JSON restore; check the complete flow on macOS with local Node and the repository telemetry dumps. Use another window to check
   click-through.
4. Add the Windows desktop executable to the existing ZIP alongside the server-only launcher. Reuse its bundled Node runtime and server files.
5. On the owner's PC, start from the ZIP, position both welcome pages without telemetry, then focus borderless iRacing. Check stacking, input and restart placement.
   Choose default sizes after viewing both dashboards there; browser or macOS checks cannot establish the Windows result.
