# Hide all overlay windows from the Manager header

## Verification scope

Windows testing is outside the agent's scope because the agent has no access to Windows. The owner will run the final Windows checks manually after implementation.

"Code review" means the criterion can be verified by inspecting the code without a dedicated automated test.

## Requirements

### REQ1: The Manager MUST hide all native Tauri overlay windows without closing them

Delta: added

"Hide overlays" affects visibility only, not individual activation.

Verified by: [AC1](#ac1-hidden-windows), [AC6](#ac6-enable-while-hidden), [AC10](#ac10-standalone-clients)

#### AC1: Hidden windows

- GIVEN live overlay windows are visible
- WHEN the driver turns on "Hide overlays"
- THEN the original windows stay open but hidden, even as new data arrives.

| Visible windows | Header action | Window state through the next Weather update |
| --- | --- | --- |
| Weather and Fuel | Switch on | Both original windows hidden |

### REQ2: The Manager MUST preserve the live telemetry connection across visibility changes

Delta: added

Verified by: [AC2](#ac2-telemetry-requests)

#### AC2: Telemetry requests

- GIVEN enabled overlays share a healthy SSE stream
- WHEN the driver turns "Hide overlays" on and off
- THEN the original stream remains the only telemetry request throughout.

| Active subscription | Header actions | Telemetry request history |
| --- | --- | --- |
| Weather and Fuel | Switch on, then off | Original SSE request still open, zero additional requests |

### REQ3: The Manager MUST continue forwarding live events to hidden overlays

Delta: added

Verified by: [AC3](#ac3-hidden-updates), [AC6](#ac6-enable-while-hidden)

#### AC3: Hidden updates

- GIVEN an enabled overlay is hidden by the switch
- WHEN the server sends updates for it
- THEN its window receives the updates while hidden.

| Hidden window | Incoming temperatures | Temperatures received before showing |
| --- | --- | --- |
| Weather | 24.5°C, then 26.0°C | 24.5°C, then 26.0°C |

### REQ4: The Manager MUST disable the visibility switch in Edit Layout

Delta: added

Verified by: [AC4](#ac4-header-controls)

#### AC4: Header controls

Verification: Code review.

- GIVEN Weather is enabled in live mode
- WHEN the driver changes mode
- THEN the header shows the "Enabled"-style switch immediately left of the layout button in the state below.

| Initial mode | Driver action | Header controls, left to right |
| --- | --- | --- |
| Live, switch off | Turn switch on | "Hide overlays" on, "Edit Layout" disabled |
| Live, switch on | Turn switch off | "Hide overlays" off, "Edit Layout" enabled |
| Live, switch off | Click "Edit Layout" | "Hide overlays" disabled, "Save Layout" enabled |

### REQ5: The Manager MUST disable Edit Layout while the visibility switch is on

Delta: modified

Verified by: [AC4](#ac4-header-controls)

### REQ6: The Manager MUST start each app session with the visibility switch off

Delta: added

The switch state is never saved.

Verified by: [AC5](#ac5-restart-after-hiding)

#### AC5: Restart after hiding

Verification: Code review.

- GIVEN the driver closed the app with "Hide overlays" on
- WHEN the driver starts the app again
- THEN the switch is off.

| State at shutdown | Action | Switch at startup |
| --- | --- | --- |
| Weather enabled, switch on | Relaunch the desktop app | Off |

### REQ7: The Manager MUST allow individual overlay activation changes while windows are hidden

Delta: added

Changing the enabled set still updates the live subscription. REQ2 applies to visibility changes alone.

Verified by: [AC6](#ac6-enable-while-hidden), [AC7](#ac7-disable-while-hidden)

#### AC6: Enable while hidden

- GIVEN "Hide overlays" is on and an overlay is off
- WHEN the driver enables that overlay with live telemetry available
- THEN its window receives updates while remaining hidden.

| Initial state | Driver action | New window after a Weather event |
| --- | --- | --- |
| Switch on, Fuel on, Weather off | Enable Weather | Weather receives 26.0°C without appearing |

#### AC7: Disable while hidden

- GIVEN "Hide overlays" is on and two overlays are enabled
- WHEN the driver disables one overlay
- THEN only the remaining enabled overlay is subscribed.

| Initial state | Driver action | Live subscription |
| --- | --- | --- |
| Switch on, only Weather and Fuel enabled | Disable Fuel | Weather only |

### REQ8: The Manager MUST keep the visibility switch usable in live mode with no enabled overlays

Delta: added

Disabling the last overlay does not reset the switch.

Verified by: [AC8](#ac8-no-enabled-overlays)

#### AC8: No enabled overlays

Verification: Code review.

- GIVEN only one overlay is enabled in live mode
- WHEN the driver disables it
- THEN the switch remains usable in its previous state.

| Only enabled overlay | Driver action | "Hide overlays" |
| --- | --- | --- |
| Weather, switch on | Disable Weather | On and usable |
| Weather, switch off | Disable Weather | Off and usable |

### REQ9: The Manager MUST show a "Hide overlays" switch immediately left of the header layout button

Delta: added

Use the same switch styling as the individual "Enabled" control.

Verified by: [AC4](#ac4-header-controls)

### REQ10: The Manager MUST resume normal live visibility without forcing a telemetry refresh

Delta: added

Turning the switch off does not require immediate display of previously received data.

Verified by: [AC2](#ac2-telemetry-requests), [AC9](#ac9-resume-live-visibility)

#### AC9: Resume live visibility

- GIVEN an enabled overlay has live data while hidden
- WHEN the driver turns off "Hide overlays" and the next valid update arrives
- THEN the overlay is visible with the updated value.

| Hidden overlay | Switch action and next event | Visible result |
| --- | --- | --- |
| Weather receiving 24.5°C | Turn off "Hide overlays", then Weather reports 26.0°C | Weather shows 26.0°C |

## Regression checks

### AC10: Standalone clients

Verification: Code review.

- GIVEN Weather is visible in standalone clients
- WHEN the driver turns on "Hide overlays" in the Manager
- THEN Weather remains visible in every standalone client.

| Standalone Weather clients | Header action | Weather still visible in |
| --- | --- | --- |
| Browser, OBS and SimHub | Switch on | Browser, OBS and SimHub |
