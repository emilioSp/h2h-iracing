# Desktop overlay visibility and Edit Layout previews

See [proposal.md](proposal.md) for scope and [design.md](design.md) for the preview design.

## Normal mode

### REQ1: The desktop app MUST show enabled overlays only when their normal telemetry is usable

Delta: modified

Before: an enabled desktop overlay showed a welcome page when its stream had no data. Usable telemetry comes from the overlay's normal SSE stream, including simulated sessions from the development server on macOS. A lack of telemetry does not change Enabled.

Verified by: [AC1](#ac1-no-overlay-without-telemetry), [AC2](#ac2-overlay-appears-on-usable-telemetry), [AC3](#ac3-overlay-hides-when-telemetry-stops), [AC9](#ac9-normal-alert-overlays-show-no-warning-without-a-trigger)

#### AC1: No overlay without telemetry

- GIVEN a desktop overlay is disabled and no usable telemetry is available
- WHEN the driver enables it in normal mode
- THEN its window does not appear

| Overlay and session | Manager action | Result |
| --- | --- | --- |
| Weather is off and iRacing is not running | Enable Weather | No Weather window or welcome page appears |

#### AC2: Overlay appears on usable telemetry

- GIVEN an enabled overlay in normal mode is waiting for usable telemetry
- WHEN its normal stream delivers a usable payload
- THEN it displays that data at its saved placement without another action in the manager

| Overlay and session | Incoming data | Result |
| --- | --- | --- |
| Weather is enabled on Windows at saved position (120, 80) and 75% scale, but is hidden because iRacing is closed | The iRacing session starts and the stream delivers a track temperature of 23.9°C | Weather appears at (120, 80) at 600×360, showing 23.9°C |
| Car Dashboard is enabled on macOS and the development server is in mock mode | The normal SSE stream delivers ABS 4 from a dump | Car Dashboard appears showing ABS 4 |

#### AC3: Overlay hides when telemetry stops

- GIVEN an enabled overlay is visible in normal mode
- WHEN its normal stream disconnects
- THEN its window disappears instead of showing the last values or the welcome page

| Overlay and session | Telemetry change | Result |
| --- | --- | --- |
| Weather is enabled and showing 23.9°C in a Windows iRacing session | The driver exits the session and the Weather stream closes | No Weather window remains on screen |

## Edit Layout

### REQ2: The desktop app MUST display a fixed preview for each overlay enabled when Edit Layout starts

Delta: modified

Before: the editor displayed the normal overlay pages, including welcome screens when no data was available. Preview data replaces the normal stream even during an active iRacing session.

Verified by: [AC4](#ac4-editing-without-iracing-shows-dashboard-content), [AC5](#ac5-editing-with-iracing-shows-preview-data), [AC8](#ac8-toggle-changes-do-not-change-the-editing-window-set)

#### AC4: Editing without iRacing shows dashboard content

- GIVEN iRacing is closed and only Spotter and Traffic are enabled
- WHEN the driver enters Edit Layout
- THEN both overlays show their preview content, including an alert in each

| Enabled overlays | Editor action | Visible preview |
| --- | --- | --- |
| Spotter and Traffic only; no iRacing session | Select Edit Layout | Spotter shows an alongside warning and Traffic shows an approaching car |

#### AC5: Editing with iRacing shows preview data

- GIVEN an enabled dashboard has usable live telemetry
- WHEN the driver enters Edit Layout
- THEN that dashboard shows its fixed preview instead of live data

| Overlay and session | Editor action | Visible data |
| --- | --- | --- |
| Weather is enabled and the live track temperature differs from its packaged preview | Select Edit Layout | Weather shows the packaged track temperature, even if the live value changes |

### REQ3: The desktop app MUST return to normal telemetry visibility after Save Layout

Delta: modified

Save Layout applies the current Enabled choices and ends the preview.

Verified by: [AC6](#ac6-saving-returns-to-normal-mode), [AC10](#ac10-preview-edits-are-kept-in-normal-mode)

#### AC6: Saving returns to normal mode

- GIVEN an overlay is visible in Edit Layout with preview data
- WHEN the driver selects Save Layout
- THEN the overlay follows its normal visibility rule instead of showing preview data

| Editing state and telemetry | Editor action | Result |
| --- | --- | --- |
| Weather is enabled and showing its preview; its normal stream has usable telemetry | Save Layout | Weather shows normal telemetry, not preview data |
| Weather is enabled and showing its preview; iRacing is closed | Save Layout | Weather disappears |

## Reconnection

### REQ4: The six dashboards MUST retry disconnected SSE streams after five seconds

Delta: modified

Before: the retry delay was ten seconds. The five-second delay is the same in Tauri, a browser, SimHub and OBS.

Verified by: [AC7](#ac7-sse-retries-after-five-seconds)

#### AC7: SSE retries after five seconds

- GIVEN a dashboard uses its normal SSE stream
- WHEN that stream disconnects
- THEN the dashboard waits five seconds before making its next connection attempt

| Dashboard host | Stream event | Next attempt |
| --- | --- | --- |
| Weather in Tauri | Stream disconnects at 12:00:00 | The next request is scheduled for 12:00:05 |
| Fuel in a browser source | Stream disconnects at 12:00:00 | The next request is scheduled for 12:00:05 |

## Regression checks

### AC8: Toggle changes do not change the editing window set

- GIVEN only Weather was enabled when the driver entered Edit Layout
- WHEN the driver enables Fuel and disables Weather before saving
- THEN the visible preview set remains unchanged while editing

| Overlay set at entry | Toggle changes in Edit Layout | Visible previews before Save Layout |
| --- | --- | --- |
| Weather only | Fuel on, Weather off | Weather only |

### AC9: Normal alert overlays show no warning without a trigger

- GIVEN an enabled alert overlay has a usable normal SSE stream
- WHEN the stream reports no warning
- THEN the desktop shows no alert from that overlay

| Alert overlay and session | Incoming data | Visible result |
| --- | --- | --- |
| Spotter is enabled during a Windows iRacing session | No car alongside and no three-wide condition | No Spotter warning |
| Traffic is enabled during a Windows iRacing session | No approaching faster-class cars | No Traffic warning |

### AC10: Preview edits are kept in normal mode

- GIVEN the driver has moved and resized an overlay while editing its preview
- WHEN the driver saves the layout and the normal stream delivers usable data
- THEN the normal overlay uses the position and scale set in Edit Layout

| Preview geometry | Normal-mode transition | Visible geometry |
| --- | --- | --- |
| Spotter is enabled and was moved to (120, 80) and resized to 83% | Save Layout, then receive a normal alongside warning | Spotter shows the warning at (120, 80) in a 664×166 window |
