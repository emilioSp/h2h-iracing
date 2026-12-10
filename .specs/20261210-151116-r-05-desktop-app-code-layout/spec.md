# R-05: Desktop overlay MVP on macOS

Local development with Node and telemetry dumps only. Windows builds, packaging and validation are outside this increment.

## Verification boundary

| Method | What it verifies | Example |
| --- | --- | --- |
| Automated: Playwright | React manager interactions with the native boundary simulated | Selecting H2H changes the preview without enabling it. |
| Automated: Rust (`cargo test`) | Layout persistence using a real temporary JSON file | Save an edited position, then read the file back and verify the saved coordinates. |
| Manual: actual Tauri app on macOS with local Node and telemetry dumps | Integration and native window behavior: server lifecycle, dragging, stacking, click-through and restoration on restart | Move an overlay over a Finder file and save. Clicking the file through the visible overlay selects it in Finder. |

Browser and Rust tests do not establish native window behavior. No third automated suite is planned. Windows build, packaging and testing are excluded; the owner's later manual Windows check is not an acceptance gate for this increment.

## Management window

### REQ1: The manager MUST show both overlays and their enabled states in the timing-sheet layout

Delta: added

Use the [selected prototype](design.md#overlay-manager-layout). The header contains the H2H logo, `H2H iRacing Overlay` title, and layout action. The left column lists the overlays; the right shows the selected overlay's `Enabled` toggle above its existing static screenshot.

Verified by: [AC1](#ac1-manager-view)

#### AC1: Manager view

- GIVEN a saved layout with Car Dashboard enabled and H2H disabled
- WHEN the driver views Car Dashboard in the manager in normal mode
- THEN the manager displays the corresponding timing-sheet view.

Example: the header shows the H2H logo, `H2H iRacing Overlay`, and `Edit Layout`; the rows read `Car Dashboard On` and `H2H Off`; the detail pane shows `Car Dashboard`, a checked `Enabled` switch and the car telemetry screenshot.

### REQ2: The manager MUST allow overlay selection independently of activation

Delta: added

Verified by: [AC2](#ac2-viewing-a-disabled-overlay) and [AC3](#ac3-selection-preserves-activation).

#### AC2: Viewing a disabled overlay

- GIVEN Car Dashboard is selected and H2H is off
- WHEN the driver selects H2H
- THEN the details pane displays the disabled H2H overlay.

| Initial selection | H2H state | Row selected | Details displayed |
| --- | --- | --- | --- |
| Car Dashboard | Off | H2H | H2H title, unchecked Enabled toggle, H2H screenshot |

#### AC3: Selection preserves activation

- GIVEN the two overlays have different enabled states
- WHEN the driver selects another row
- THEN the enabled states remain unchanged.

| Initial selection | Initial states (Car / H2H) | Row selected | Resulting states (Car / H2H) |
| --- | --- | --- | --- |
| Car Dashboard | On / Off | H2H | On / Off |

### REQ3: The desktop app MUST start with all overlays off when no saved layout exists

Delta: added

Verified by: [AC4](#ac4-first-launch).

#### AC4: First launch

- GIVEN no saved layout exists
- WHEN the driver starts the desktop app
- THEN neither overlay is active.

| Saved layout | Launch action | Car Dashboard | H2H | Visible app windows |
| --- | --- | --- | --- | --- |
| None | Start the macOS development app | Off | Off | Manager only |

### REQ4: The manager MUST show Edit Layout in normal mode and enable it only when at least one overlay is on

Delta: added

Verified by: [AC5](#ac5-edit-layout-availability).

#### AC5: Edit Layout availability

- GIVEN the manager is in normal mode
- WHEN the driver views or changes the enabled overlays
- THEN the visible `Edit Layout` button reflects whether any overlay can be moved.

| Initial states (Car / H2H) | Action in normal mode | Edit Layout |
| --- | --- | --- |
| Off / Off | View manager | Visible, disabled |
| Off / Off | Enable H2H | Visible, enabled |
| On / On | Disable H2H | Visible, enabled |
| On / Off | Disable Car Dashboard | Visible, disabled |

### REQ5: The desktop app MUST save edited positions to the layout JSON on Save Layout

Delta: added

Closing the app discards pending position changes without prompting.

Verified by: [AC6](#ac6-save-an-edited-position).

#### AC6: Save an edited position

- GIVEN H2H is being edited and its saved position is (100, 80)
- WHEN the driver drags H2H to (350, 220) and selects `Save Layout`
- THEN the layout JSON records (350, 220) as the H2H position.

| Overlay | Initial JSON position | Action | Resulting JSON position |
| --- | --- | --- | --- |
| H2H | (100, 80) | Drag to (350, 220), select Save Layout | (350, 220) |

### REQ6: The manager MUST persist enabled-state changes independently of layout editing

Delta: added

Verified by: [AC7](#ac7-toggle-persistence).

#### AC7: Toggle persistence

- GIVEN an overlay is listed in the manager
- WHEN the driver changes its Enabled toggle
- THEN its enabled state in the layout JSON immediately matches the toggle.

| Mode | Selected overlay | Action | JSON enabled state |
| --- | --- | --- | --- |
| Normal | H2H | Toggle Off | false |
| Editing | H2H | Toggle Off | false |
| Editing | Car Dashboard | Toggle On | true |
| Normal | Car Dashboard | Toggle On | true |

### REQ7: The editor MUST keep the visible overlay set fixed from Edit Layout until Save Layout

Delta: added

Edit Layout reads which overlays are enabled when editing begins. Save Layout returns to normal mode, where visibility follows the current enabled states.

Verified by: [AC8](#ac8-visibility-changes-on-save).

#### AC8: Visibility changes on save

- GIVEN editing began with only H2H enabled
- WHEN the driver changes a toggle and then selects `Save Layout`
- THEN the window set changes on save, not on toggle.

| Enabled at entry | Toggle while editing | Visible before Save Layout | Visible after Save Layout |
| --- | --- | --- | --- |
| H2H only | H2H Off | H2H only | None |
| H2H only | Car Dashboard On | H2H only | H2H and Car Dashboard |

### REQ8: The desktop app MUST use each overlay's saved position or leave placement to the OS if none exists

Delta: added

Verified by: [AC9](#ac9-overlay-placement).

#### AC9: Overlay placement

- GIVEN an overlay is about to be shown
- WHEN the app opens its window
- THEN its initial position follows that overlay's own saved position, or OS placement if absent.

| Overlay to open | Saved positions | Action | Initial placement |
| --- | --- | --- | --- |
| Car Dashboard | H2H: (100, 80); none for Car Dashboard | Enable Car Dashboard in normal mode | Chosen by the OS, with no coordinates requested by the app |
| H2H | H2H: (350, 220) | Restart with H2H enabled | (350, 220) |

## Local server lifecycle

### REQ9: The desktop app MUST leave an occupied-port startup failure unchanged

Delta: added

No reuse of the running server, fallback port, or app-specific error UI.

Verified by: [AC10](#ac10-occupied-port).

#### AC10: Occupied port

- GIVEN a local Node server is listening on the configured port
- WHEN the driver starts the desktop app on that same port
- THEN the new server's ordinary startup failure stands without app-specific handling.

Example: with a local server listening on port 8080, starting the macOS app configured for 8080 does not attach it to the existing server, retry on 8081, or show an error dialog.

### REQ10: The desktop launcher MUST start its own server and manager together

Delta: added

Verified by: [AC11](#ac11-desktop-startup).

#### AC11: Desktop startup

- GIVEN the configured port is free
- WHEN the driver opens the desktop launcher
- THEN the manager opens with its own local server running.

Example: Start the macOS development app with local Node, a configured dump and port 8080 free: the manager opens and its child server serves `/car` on port 8080.

### REQ11: The desktop app MUST stop its own server on exit

Delta: added

Verified by: [AC12](#ac12-app-shutdown).

#### AC12: App shutdown

- GIVEN the desktop launcher started a server on port 8080
- WHEN the driver closes the app
- THEN its child server no longer runs.

Example: After closing the manager, its Node process no longer listens on port 8080. A separately launched server on 8081 is not stopped.

## Native overlay windows

### REQ12: The desktop app MUST display each enabled dashboard in its own borderless window in normal mode

Delta: added

Verified by: [AC13](#ac13-normal-mode-visibility).

#### AC13: Normal mode visibility

- GIVEN the manager is in normal mode or is reopening with saved enabled states
- WHEN the app displays the enabled dashboards
- THEN the visible overlay windows correspond exactly to the current enabled set.

| Initial state | Driver action | Visible borderless overlay windows |
| --- | --- | --- |
| Both off, manager open | Enable Car Dashboard and H2H | Separate Car Dashboard (`/car`) and H2H (`/h2h`) windows |
| Both on, manager open | Disable Car Dashboard | H2H only |
| JSON beside the executable: H2H on, Car Dashboard off | Restart the desktop app | H2H only, alongside the manager |

### REQ13: The desktop app MUST keep enabled overlays visible without a telemetry session

Delta: added

Verified by: [AC14](#ac14-no-telemetry).

#### AC14: No telemetry

- GIVEN both overlays are enabled and iRacing is disconnected
- WHEN the driver views the overlays
- THEN both windows display their existing welcome pages.

Example: With no simulator connected, `/car` and `/h2h` show their respective welcome pages in normal mode and remain visible when Edit Layout is selected.

### REQ14: The desktop app MUST keep overlays above a focused macOS window

Delta: added

Verified by: [AC15](#ac15-foreground-window).

#### AC15: Foreground window

- GIVEN an enabled H2H window overlaps Finder on the same display
- WHEN Finder takes focus in normal mode
- THEN H2H remains visible over Finder.

Example: Focus Finder with H2H placed over its upper right corner: H2H stays above that corner.

### REQ15: The desktop app MUST pass clicks through locked overlay windows

Delta: added

Verified by: [AC16](#ac16-window-input).

#### AC16: Window input

- GIVEN a locked overlay covers an unselected file in Finder
- WHEN the driver clicks that file through the overlay
- THEN Finder selects the file.

Example: With Car Dashboard over report.txt in Finder, clicking the file selects report.txt.

### REQ16: The editor MUST allow each enabled window to be dragged independently

Delta: added

Verified by: [AC17](#ac17-independent-placement).

#### AC17: Independent placement

- GIVEN both overlays are enabled
- WHEN the driver selects Edit Layout and drags one overlay
- THEN only that overlay changes position.

| Before editing | Drag action | Position after the drag |
| --- | --- | --- |
| No telemetry; both overlays are enabled and showing their welcome pages | Select `Edit Layout` and drag Car Dashboard to another spot on the same display | Car Dashboard is at the new spot; H2H remains at its starting position |

The action button reads `Save Layout` while editing and returns to `Edit Layout` on save.

### REQ17: The desktop app MUST restore enabled overlays from the portable layout JSON

Delta: added

Verified by: [AC13](#ac13-normal-mode-visibility).
