# Tauri desktop architecture

Status: implemented.

## Goal

Keep six independent overlay windows, with one live telemetry connection for the entire desktop app. Tauri owns the UI and layout. The local Node.js server reads iRacing
telemetry and computes dashboard updates only for subscribed dashboards. The manager and layout editor work without Node.js or iRacing.

## System flowchart

```mermaid
flowchart LR
    IRacing["iRacing"]

    subgraph Node["Local Node.js telemetry server"]
        Poll["Refresh telemetry and session state"]
        Compute["Compute one payload per subscribed dashboard"]
        SSE["GET /sse · named dashboard events"]
        SSE -->|"Active subscriptions"| Compute
        Poll --> Compute
        Compute -->|"Dashboard payloads"| SSE
    end

    subgraph Tauri["Tauri desktop app"]
        Assets["Bundled pages, styles and preview data"]
        Host["Native host · windows, layout and Node lifecycle"]
        Manager["React manager · owns the only EventSource"]
        Overlays["React overlay windows · one page per dashboard"]

        Assets --> Manager
        Assets --> Overlays
        Host -->|"Enabled overlays, edit mode, server availability"| Manager
        Manager -->|"Targeted Tauri events: data or data unavailable"| Overlays
    end

    IRacing --> Poll
    Host -->|"Starts and stops the local process"| Node
    Manager -->|"One subscription request with enabled dashboards"| SSE
    SSE -->|"One live SSE connection"| Manager
```

## Responsibilities

| Component         | Owns                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js           | Reading iRacing, tracking session state, and serving a single loopback telemetry endpoint. No dashboard HTML, CSS, JavaScript or preview files.                                                         |
| Tauri native host | Starting and stopping Node, managing overlay windows and saved layout, and reporting when the server is ready. The UI starts without waiting for Node.                                                  |
| React manager     | Deriving the requested dashboards from the enabled layout, owning the SSE connection and reconnection, and forwarding updates to the matching windows through Tauri. Rust does not read the SSE stream. |
| Overlay windows   | Rendering their own page from bundled assets. In live mode they listen for Tauri events; in Edit Layout they read bundled preview data. They do not contact Node.                                       |

## Subscription and lifecycle

- The manager requests just the enabled dashboards, for example `GET /sse?dashboard=weather&dashboard=fuel`. Node validates the dashboard IDs before opening the stream.
  Each SSE event carries one dashboard update, not a combined snapshot. See the [payload example](#sse-payload-example).
- While the desktop app is in live mode, the manager opens at most one stream. When the enabled list changes, it closes the old stream before opening the replacement. No
  enabled dashboards means no stream; without any subscribers, Node stops polling.
- Subscription depends on whether an overlay is **enabled**, not whether its window is visible. Spotter and Traffic still need updates while hidden so they can appear
  when needed.
- The manager's **Hide overlays** switch hides every enabled window without closing it or changing the enabled set, so the manager keeps forwarding updates to hidden
  windows. The flag lives in memory, starts off on each launch, and cannot be turned on while editing the layout.
- In **Edit Layout**, the manager closes the stream and overlays use bundled previews. When editing ends, the manager resumes live subscriptions if Node is ready.
- If iRacing disconnects or there is no valid player car, Node closes the stream and resets tracking history. The manager signals that data is unavailable so the live
  overlays hide, and retries every five seconds while live subscriptions are needed. If Node is unavailable, the manager and layout editor remain usable.
- Shared session tracking keeps its current behavior while polling is active. Fuel tracks lap and consumption history only while subscribed; the move to a single SSE
  connection does not change how Fuel collects samples or computes estimates.

## SSE payload example

A single connection subscribed to Weather and Fuel can receive both events below. Only a few fields are shown; each real event carries the full payload for its dashboard.

```text
event: weather
data: {"data":{"airTemperatureC":24.5,"trackTemperatureC":31.2}}

event: fuel
data: {"data":{"fuelLevel":12.5,"medianFuelPerLap":1.83}}
```

The `event:` line tells the manager which overlay gets the update. The `data:` line contains the JSON envelope: the manager parses it and forwards the inner `data` object
to that overlay. A blank line separates SSE events.

## Compatibility

The overlay pages keep separate addresses **inside Tauri**, but the old Node-hosted page URLs and `/sse/<dashboard>` routes are removed. Opening an overlay directly in a
browser, OBS or SimHub is no longer supported by this design. Support for those hosts can be considered separately.

## Implementation plan

### 1. Node: replace dashboard routes with one SSE endpoint (Done)

- Replace `/sse/<dashboard>` with `GET /sse`. Accept one or more dashboard IDs and send a named event for each update.
- Compute each dashboard payload once per tick only if a client requested it. Preserve stream closure and history reset when iRacing disconnects or there is no valid
  player car.
- This task changes only the backend. The desktop overlays are expected to stop receiving live data until task 2.
- **Verify:** one connection receives events for two requested dashboards, and an unrequested dashboard is not computed.

### 2. Tauri: connect the React manager and overlays through events (Done)

- Move the only `EventSource` to the manager. Subscribe to enabled dashboards and forward each update to its matching overlay through Tauri events.
- Remove direct SSE subscriptions from the overlays, with no fallback. When the stream closes, hide the live overlays and retry every five seconds. Do not open a stream
  in Edit Layout or when no dashboards are enabled.
- **Verify:** all six overlays share one SSE connection, hide on telemetry loss, and receive updates again after reconnection. Spotter and Traffic continue to receive
  updates while hidden so they can reappear when needed.

### 3. Tauri: bundle the overlay UI (Done)

- Bundle the overlay pages and preview data with Tauri. Keep one page and one window per dashboard.
- Remove static file serving from Node. The manager and Edit Layout must not wait for Node to be ready.
- **Verify:** in the packaged Windows app, the manager and Edit Layout work without Node. With Node running, overlays receive live data through the single connection.
