# Architecture decision records

These records explain the main architectural decisions behind H2H and their consequences.

See the [architecture overview](../architecture.md) for the system diagram and the [roadmap](../roadmap/README.md) for planned work.

| ID      | Decision                                                                                                                             | Status     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| ADR-001 | [Use a local backend with browser overlays](0001-use-a-local-backend-with-browser-overlays.md)                                       | Superseded |
| ADR-002 | [Push SSE updates with demand-driven polling](0002-push-sse-updates-with-demand-driven-polling.md)                                   | Superseded |
| ADR-003 | [Separate backend responsibilities by layer](0003-separate-backend-responsibilities-by-layer.md)                                     | Active     |
| ADR-004 | [Host desktop overlays with Tauri](0004-host-desktop-overlays-with-tauri.md)                                                         | Active     |
| ADR-005 | [Multiplex dashboard updates over SSE](0005-multiplex-dashboard-updates-over-sse.md)                                                 | Active     |
| ADR-006 | [Bundle overlays with the desktop app](0006-bundle-overlays-with-the-desktop-app.md)                                                 | Superseded |
| ADR-007 | [Support desktop and standalone browser overlays](0007-support-desktop-and-standalone-browser-overlays.md)                           | Active     |
| ADR-008 | [Store reference lap samples in two Float64Arrays](0008-store-reference-lap-samples-in-typed-arrays.md)                              | Active     |
| ADR-009 | [Distinguish telemetry availability from simulator connection](0009-distinguish-telemetry-availability-from-simulator-connection.md) | Active     |

When a decision is replaced, keep its record, mark it as superseded, and link both records.
