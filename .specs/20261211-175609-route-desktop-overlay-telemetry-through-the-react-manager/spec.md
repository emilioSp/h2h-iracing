# 20261211-175609-route-desktop-overlay-telemetry-through-the-react-manager: Route desktop overlay telemetry through the React manager

## Requirements

### REQ1: The React manager MUST maintain at most one live SSE connection for exactly the enabled overlays

Delta: added

Subscribe only when Node has reported its listening port, the manager is in live mode, and at least one overlay is enabled. Close the old connection before replacing it. The selected overlay, window visibility, and layout scale do not determine subscriptions.

Verified by: [AC1](#ac1-one-connection-for-live-overlays), [AC2](#ac2-changes-replace-rather-than-add-connections), [AC3](#ac3-edit-layout-suspends-the-connection), [AC4](#ac4-selecting-another-overlay-does-not-reconnect), [AC5](#ac5-no-connection-before-node-is-ready)

#### AC1: One connection for live overlays

- GIVEN Node is ready and the desktop app has enabled overlays
- WHEN the manager enters live mode
- THEN it opens one stream requesting exactly those dashboard IDs

| Enabled overlays | Live mode starts | Requested dashboard IDs on the only connection |
| --- | --- | --- |
| Weather, Fuel | Manager opens in live mode | weather, fuel |
| All six; Spotter and Traffic have no visible alert | Manager opens in live mode | car, h2h, weather, fuel, spotter, traffic |

#### AC2: Changes replace rather than add connections

- GIVEN the manager has an active stream in live mode
- WHEN the enabled set changes
- THEN the old stream closes before any replacement for the new set opens

| Current stream | Manager action | Resulting connection |
| --- | --- | --- |
| Weather and Fuel | Disable Fuel | One Weather connection, opened after the old stream closes |
| Weather only | Disable Weather | No connection |

#### AC3: Edit Layout suspends the connection

- GIVEN Weather is enabled and Node is ready
- WHEN the user changes layout mode
- THEN the live stream state matches the new mode

| Starting mode | User action | Weather stream |
| --- | --- | --- |
| Live | Enter Edit Layout | Closed; no new stream |
| Edit Layout | Save Layout | One new stream for Weather |

#### AC4: Selecting another overlay does not reconnect

- GIVEN the manager is connected for Weather and Fuel
- WHEN the user changes the manager selection without changing the enabled set
- THEN the same connection remains open

| Current selection | User action | Active connection |
| --- | --- | --- |
| Weather | Select Fuel without toggling it | Original Weather and Fuel connection |

#### AC5: No connection before Node is ready

- GIVEN Weather is enabled in live mode
- WHEN the manager has no reported listening port for Node
- THEN it makes no SSE request

| Enabled dashboard | Reported Node port | Active connections |
| --- | --- | --- |
| Weather | None | 0 |

### REQ2: Desktop overlays MUST receive live telemetry only through targeted Tauri events from the manager

Delta: modified

Before: Each overlay attempted to open its own SSE stream. The manager now routes each named update only to the matching window. Overlay pages do not open an SSE connection, including when opened outside Tauri.

Verified by: [AC6](#ac6-only-the-matching-window-receives-an-update), [AC7](#ac7-overlay-pages-do-not-open-sse-connections), [AC8](#ac8-hidden-overlays-can-display-new-alerts)

#### AC6: Only the matching window receives an update

- GIVEN Weather and Fuel are listening in live mode
- WHEN the manager receives a named dashboard event
- THEN only the matching overlay receives the payload

| SSE event | Weather window | Fuel window |
| --- | --- | --- |
| weather with airTemperatureC = 24.5 | Displays 24.5°C | Receives no Weather update |

#### AC7: Overlay pages do not open SSE connections

Verification: Code inspection only. No automated test is required for this criterion.

- GIVEN a Node-hosted overlay page is available
- WHEN the page loads outside Edit Layout
- THEN the page itself sends no SSE request

| Page | Host | SSE requests from that page |
| --- | --- | --- |
| /weather-dashboard/ | Desktop overlay window | 0 |
| /weather-dashboard/ | Standalone browser | 0 |

#### AC8: Hidden overlays can display new alerts

- GIVEN an alert overlay is enabled but not visible in live mode
- WHEN the manager receives an update containing an eligible alert for it
- THEN the alert is displayed without toggling or re-enabling the overlay

| Enabled but not visible | Incoming alert | Displayed result |
| --- | --- | --- |
| Spotter | Car alongside on the left | Left-side overlap alert |
| Traffic | Faster-class car 1.0 seconds behind | Incoming traffic alert |

### REQ3: The manager MUST notify the subscribed overlays when the live stream fails

Delta: modified

Before: Each overlay cleared its own data when its stream failed. Loss notifications now come from the manager. The overlays retain the existing visibility rules when they have no telemetry.

Verified by: [AC9](#ac9-stream-loss-hides-live-overlays)

#### AC9: Stream loss hides live overlays

- GIVEN Weather and Fuel are visible with live telemetry
- WHEN Node closes their shared stream because there is no valid player car
- THEN both overlays hide without retaining the last live values onscreen

| Last visible data | iRacing state reported to Node | Visible overlays after stream closes |
| --- | --- | --- |
| Weather: 24.5°C; Fuel: 12.5 L | No valid player car | Neither Weather nor Fuel |

### REQ4: The manager MUST retry a failed live stream every five seconds only while a live subscription is needed

Delta: modified

Before: Each overlay scheduled its own retry. A failed connection closes before the manager schedules the next attempt. Reconnecting uses the same named-event routing as the initial connection.

Verified by: [AC10](#ac10-one-retry-after-five-seconds), [AC11](#ac11-pending-retry-is-cancelled), [AC12](#ac12-live-data-resumes-after-reconnection)

#### AC10: One retry after five seconds

- GIVEN Weather and Fuel remain enabled in live mode
- WHEN their shared stream fails
- THEN the manager waits five seconds before opening one replacement stream for both dashboards

| Failed stream | Before 5 seconds | At 5 seconds |
| --- | --- | --- |
| Weather and Fuel | No active stream and no retry request | One new request for Weather and Fuel |

#### AC11: Pending retry is cancelled

- GIVEN a live stream retry is pending
- WHEN live subscriptions are no longer needed before the retry is due
- THEN the manager does not open a replacement stream

| Failed stream | Action 2 seconds after failure | Retry at 5 seconds |
| --- | --- | --- |
| Weather only | Disable Weather | No request |
| Weather and Fuel | Enter Edit Layout | No request |

#### AC12: Live data resumes after reconnection

- GIVEN Weather is enabled and hidden after stream loss
- WHEN a retry succeeds and delivers a fresh Weather update
- THEN Weather displays the new live data without user action

| Before reconnect | First Weather update | Visible result |
| --- | --- | --- |
| Weather hidden; last value 24.5°C | airTemperatureC = 26 | Weather shows 26.0°C |
