# Architecture Overview

A local Node.js server reads iRacing telemetry and streams dashboard updates. The existing overlay pages are still hosted by Node, but cannot receive live updates until
the client migrates to the new stream.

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

    Broadcaster -->|"GET /sse · named dashboard events"| Client["SSE client"]
```

---

## Layers

### Router

The `GET /sse` route validates a client's dashboard selection and opens one stream for the selected dashboards.

### Broadcaster

Computes each requested dashboard once per poll and sends the update only to clients subscribed to it. Polling stops when no clients remain.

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
3. **Clients** receive each payload as `{ data: T }` JSON in an SSE event named after its dashboard.

---
