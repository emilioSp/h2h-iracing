# Desktop overlays and telemetry reader status: specification

See [proposal.md](proposal.md) for scope and [design.md](design.md) for architecture.

## Assumptions

- Windows remains the release target. The workflow checks the desktop behavior on the native macOS app with simulated telemetry where needed. Windows runtime and real iRacing smoke checks are deferred to the owner after the workflow.

## Requirements

### REQ1: Tauri MUST open the manager without waiting for the telemetry reader

Delta: modified

Before: the manager opened only after the Node startup call returned successfully.

Verified by: [AC1](#ac1-manager-opens-without-reader-readiness)

#### AC1: Manager opens without reader readiness

- GIVEN the desktop app can load its saved layout but the telemetry reader is not ready
- WHEN the user opens the desktop app
- THEN the manager becomes usable without waiting for the reader

| Reader at launch | User action | Manager outcome |
| --- | --- | --- |
| Node is unavailable to the macOS app | Open the desktop app | The manager shows the overlay controls and lets the user enable Weather |
| Node has started but is still waiting to listen | Open the desktop app | The manager lets the user enable Weather before Node starts listening |

### REQ2: Tauri MUST load each overlay from its own bundled page

Delta: modified

Before: each overlay window loaded a page hosted by Node.

Verified by: [AC2](#ac2-all-six-preview-windows-render-without-node), [AC3](#ac3-offline-layout-changes-are-saved), [AC10](#ac10-bundled-overlay-receives-live-telemetry)

#### AC2: All six preview windows render without Node

- GIVEN all six overlays are enabled and Node and iRacing are unavailable
- WHEN the user enters Edit Layout
- THEN each enabled overlay shows its own bundled preview in a separate window

Example: Launch the macOS app with Node unavailable and no telemetry source. With all six overlays enabled, select Edit Layout. Car, H2H, Weather, Fuel, Spotter, and Traffic each render a preview in their own window.

#### AC3: Offline layout changes are saved

- GIVEN an enabled overlay is open in Edit Layout while Node is unavailable
- WHEN the user changes its position and scale and selects Save Layout
- THEN the saved geometry is restored the next time the user enters Edit Layout

| Offline overlay | Layout edit | Restored geometry |
| --- | --- | --- |
| Weather at 100% | Move Weather and set its scale to 110%, save, then reopen Edit Layout | Weather appears at the saved position and at 110% |

### REQ3: Node MUST NOT serve frontend assets

Delta: removed

Before: Node served overlay pages, styles, scripts, and previews from the dashboard builds.

Verified by: [AC4](#ac4-former-frontend-urls-return-404)

#### AC4: Former frontend URLs return 404

- GIVEN the Node telemetry server is ready
- WHEN a client requests a former frontend URL
- THEN the server returns HTTP 404

| Node state | Request | HTTP status |
| --- | --- | --- |
| Listening on loopback | `GET /car` | 404 |
| Listening on loopback | `GET /weather-dashboard/preview.json` | 404 |

### REQ4: The manager MUST show the telemetry reader status reported by Rust

Delta: added

The status is persistent and read-only. It describes the managed Node process, not iRacing or the SSE connection. Do not show "started" before the managed server is listening.

Verified by: [AC5](#ac5-started-after-reader-readiness), [AC6](#ac6-stopped-after-launch-failure), [AC7](#ac7-stopped-after-reader-exit), [AC8](#ac8-simulator-disconnection-does-not-change-reader-status)

#### AC5: Started after reader readiness

- GIVEN the manager is open and the managed reader has not yet started listening
- WHEN the reader becomes ready
- THEN the manager displays "Telemetry reader started" without a reload

| Manager state | Reader change | Status text |
| --- | --- | --- |
| Weather enabled and iRacing closed; Node is not listening yet | Node starts listening on its loopback port | Telemetry reader started |

#### AC6: Stopped after launch failure

- GIVEN the Node executable is unavailable
- WHEN the user launches the desktop app
- THEN the manager displays "Telemetry reader stopped"

| macOS reader availability | User action | Status text |
| --- | --- | --- |
| Node is unavailable to the app | Open the desktop app | Telemetry reader stopped |

#### AC7: Stopped after reader exit

- GIVEN the manager displays "Telemetry reader started"
- WHEN the managed reader process exits
- THEN the manager updates the status to "Telemetry reader stopped" without a reload

| Current status | Process action | Updated status |
| --- | --- | --- |
| Telemetry reader started | End the managed Node process on macOS | Telemetry reader stopped |

#### AC8: Simulator disconnection does not change reader status

- GIVEN the reader is ready and iRacing is supplying live telemetry
- WHEN iRacing disconnects but Node stays running
- THEN the manager continues to display "Telemetry reader started"

| Live macOS app state | Simulated disconnect | Status text |
| --- | --- | --- |
| Weather is receiving simulated telemetry and the managed reader is listening | Simulate iRacing losing its connection so the stream closes while the reader stays listening | Telemetry reader started |

### REQ5: The manager MUST subscribe to live telemetry only while the reader is ready

Delta: modified

Before: the manager received the Node port at startup, with no lifecycle update when the child exited. When readiness arrives in live mode, the manager subscribes using the current enabled overlays. When readiness is lost, it clears the live data and stops using that port. Edit Layout does not depend on reader readiness.

Verified by: [AC9](#ac9-late-readiness-opens-one-stream), [AC10](#ac10-bundled-overlay-receives-live-telemetry), [AC11](#ac11-reader-exit-hides-live-overlays), [AC12](#ac12-reader-exit-cancels-stream-retries), and the [existing telemetry tests](../../tests/e2e/desktop-live-telemetry.test.ts) "given Weather is enabled when Node has reported no port then no stream opens" and "given Weather is streaming when layout editing starts and is saved then its stream closes until live mode returns".

#### AC9: Late readiness opens one stream

- GIVEN the manager is in live mode with overlays enabled but Node not ready
- WHEN Node becomes ready
- THEN the manager opens one SSE connection for the enabled overlays

| Enabled overlays before readiness | Reader change | Active SSE requests |
| --- | --- | --- |
| Weather and Fuel only | Node starts listening while the manager stays open | One request to `/sse?dashboard=weather&dashboard=fuel` |

#### AC10: Bundled overlay receives live telemetry

- GIVEN a bundled overlay is enabled in live mode and the reader is ready
- WHEN the reader sends a telemetry update for that overlay
- THEN its local page renders the value from that update

| Bundled window | SSE update | Displayed result |
| --- | --- | --- |
| Weather | Weather reports air temperature of 24.5°C | Weather displays 24.5°C |

#### AC11: Reader exit hides live overlays

- GIVEN an overlay is visible with live telemetry
- WHEN the managed Node process exits
- THEN the overlay hides instead of leaving the last live values on screen

| Live window | Process action | Window outcome |
| --- | --- | --- |
| Weather showing 24.5°C | End the managed Node process | Weather hides |

#### AC12: Reader exit cancels stream retries

- GIVEN the manager has an enabled live subscription
- WHEN Rust reports that the managed reader has stopped
- THEN the manager does not retry the SSE connection to that process

| Live subscription | Process action | Result after the normal retry delay |
| --- | --- | --- |
| Weather on port 4173 | The managed Node process exits and Rust reports it stopped | No new SSE request is made to port 4173 |
