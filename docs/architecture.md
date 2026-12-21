# H2H architecture

H2H runs on one PC. The desktop app and browser overlays share the same six React dashboards and local telemetry server.

## Live telemetry

```mermaid
flowchart TD
    subgraph Server["Telemetry server · Node.js"]
        Engine["Dashboard calculations"] -->|Read telemetry| SDK["IRSDK"]
        Stream["SSE broadcaster"] -->|Request updates| Engine
        Pages["Hono · dashboard pages"]
    end

    SDK -->|Read shared memory| Sim["iRacing · Windows"]
    SDK -.->|Read recording| Dump["Telemetry dump · development"]

    subgraph Desktop["Tauri desktop app"]
        Manager["Overlay Manager (React)"] -->|Targeted Tauri events| Windows["Overlay windows (React)"]
    end

    subgraph External["Browser · OBS · SimHub"]
        Web["Standalone overlay page (React)"]
    end

    Stream ==>|One shared stream for enabled overlays| Manager
    Stream ==>|One stream per page| Web
    Web -->|Load page over HTTP| Pages
```

## Desktop controls

Tauri bundles the interface and sample data. The layout editor works even when the telemetry server or iRacing is offline.

```mermaid
flowchart TD
    Keys["Global shortcut plugin"] -->|Ctrl + Space| Host
    Reader["Node.js server"] -->|Listening port| Host
    Host -->|Start and stop| Reader

    subgraph App["Tauri"]
        Host["Rust host"] -->|Reader status, layout and shortcut events| Manager["Overlay Manager (React)"]
        Manager -->|Enable, hide, edit or save| Host
        Host -->|Position, scale, opacity and visibility| Window["Overlay window (React)"]
        Window -->|Data available or lost| Host
        Manager ==>|Targeted Tauri events| Window
        Preview["Bundled sample data"] -.->|Edit Layout| Window
    end

    Host -->|Save enabled state immediately and geometry on Save Layout| Layout[("overlay-layout.json")]
    Layout -->|Restore on launch| Host
```

| Desktop mode  | Manager subscription  | Overlay windows                                      |
| ------------- | --------------------- | ---------------------------------------------------- |
| Live          | Enabled overlays only | Click-through; hidden without data                   |
| Hide overlays | Unchanged             | Hidden until toggled back on                         |
| Edit Layout   | Paused                | Draggable previews; Save Layout returns to live mode |

## Inside the telemetry server

```mermaid
flowchart TD
    Client["Overlay Manager or standalone page"]

    subgraph Server["Telemetry server · Node.js"]
        Router["SSE router (Hono)"]
        Broadcaster["Broadcaster"]
        Tick["Telemetry tick"]

        subgraph Dashboards["Dashboards"]
            H2H["H2H"]
            Car["Car"]
            Weather["Weather"]
            Fuel["Fuel"]
            Spotter["Spotter"]
            Traffic["Traffic"]
        end

        Services["Services<br/>Standings, gaps, fuel, overlap and traffic"]

        subgraph Repositories["Repositories"]
            State["Session, drivers, laps,<br/>fuel and reference laps"]
            SDKRepo["IRSDK repository"]
            State -->|Read telemetry| SDKRepo
        end

        Router -->|Register subscriptions| Broadcaster
        Broadcaster -->|Schedule polling| Tick
        Broadcaster -->|Request subscribed dashboards| Dashboards
        Tick -->|Report telemetry availability| Broadcaster
        Tick -->|Refresh telemetry| SDKRepo
        Tick -->|Refresh session state| State
        Tick -->|Update reference laps| Services
        Dashboards -->|Request calculations| Services
        Dashboards -->|Read data| Repositories
        Services -->|Read and update data| Repositories
    end

    Client -->|Subscribe via GET /sse| Router
    Broadcaster ==>|Named SSE events| Client
    SDKRepo -->|Read telemetry| SDK["IRSDK<br/>@emiliosp/node-iracing-sdk"]
    SDK -->|Read shared memory| Sim["iRacing · Windows"]
    SDK -.->|Read recording| Dump["Telemetry dump · development"]
```

Polling stops when the last subscriber disconnects. The development CLIs run their own polling and dashboard calculations without HTTP or SSE.
