# Architecture Overview

Real-time racing overlay for iRacing. A local Node.js server reads telemetry from the iRacing simulator and pushes live updates to browser-based overlays running inside
OBS or SimHub.

---

## System Diagram

```mermaid
flowchart TD
    iRacing["iRacing (Simulator)<br/>Windows Shared Memory"]

    iRacing -->|"@emiliosp/node-iracing-sdk"| Repo

    subgraph Server["Node.js Server (Hono)"]
        Repo["Repository (data layer)"]
        Service["Service (business logic / algorithms)"]
        Dashboard["Dashboard (orchestrators)"]
        Broadcaster["Broadcaster (SSE clients)"]

        Repo --> Dashboard
        Repo --> Service
        Service --> Dashboard
        Dashboard --> Broadcaster
    end

    subgraph OBS["OBS Browser Source / SimHub"]
        H2H["H2H Overlay (React)"]
        Weather["Weather (React)"]
        Car["Car Telemetry (React)"]
        Fuel["Fuel (React)"]
        Spotter["Spotter (React)"]
        Traffic["Traffic (React)"]
    end

    Broadcaster -->|"GET /sse/h2h"| H2H
    Broadcaster -->|"GET /sse/weather"| Weather
    Broadcaster -->|"GET /sse/car"| Car
    Broadcaster -->|"GET /sse/fuel"| Fuel
    Broadcaster -->|"GET /sse/spotter"| Spotter
    Broadcaster -->|"GET /sse/traffic"| Traffic
```

---

## Layers

### Router

Thin Hono route handlers. Each route (`/sse/h2h`, `/sse/weather`, `/sse/car`, `/sse/fuel`, `/sse/spotter`, `/sse/traffic`) opens an SSE stream and registers the client
with the broadcaster.

### Broadcaster

Manages the set of connected SSE clients. On each tick (~33 ms), it calls every dashboard and writes the results to every subscribed client. The loop only runs while at
least one client is connected.

### Dashboard (service orchestrator)

Aggregates repository + service output into a typed payload per overlay. One dashboard per overlay type: `head2head`, `weather`, `car-telemetry`, `fuel`, `spotter`,
`traffic`.

### Service

Pure business logic. Computes standings from track position, calculates time/lap gaps between cars using a reference lap, derives delta times, works out how much a
neighbouring car overlaps the player's car, and picks out the faster-class cars closing from behind.

### Repository

Wraps the iRacing SDK. Reads raw telemetry values from shared memory (speed, lap times, positions, weather, car settings). Also supports a mock mode for development
without the simulator running.

### Desktop app (macOS development)

The Tauri launcher starts a separate instance of the same Node server and hosts its Car Dashboard and H2H pages in native windows. The manager controls which overlays are
shown and when they can be moved; the native app owns their saved layout and the server's lifetime.

---

## Data Flow

1. **Broadcaster** refreshes telemetry and session state, then checks whether the connection is usable.
2. **Subscribed dashboards** compute the latest normal payloads.
3. **Payloads** are serialized as `{ data: T }` JSON and written to the corresponding SSE clients.
4. **React overlays** receive the event, parse the JSON, and re-render.

---
