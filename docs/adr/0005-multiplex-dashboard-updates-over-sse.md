---
type: ADR
id: 'ADR-005'
title: 'Multiplex dashboard updates over SSE'
status: active
---

## Context

The desktop manager needs updates for several overlays on one connection. [ADR-002](0002-push-sse-updates-with-demand-driven-polling.md) used a separate route for each
overlay.

## Decision

- Replace the per-dashboard routes with one SSE endpoint. Clients select the dashboards they want, and each update is a named event with the existing JSON payload.
- Keep demand-driven polling: compute each requested dashboard once per cycle, and stop when no clients remain. Unusable telemetry closes all streams and clears tracking
  history.
- Supersede [ADR-002](0002-push-sse-updates-with-demand-driven-polling.md) without a compatibility bridge.

[ADR-009](0009-distinguish-telemetry-availability-from-simulator-connection.md) replaces only the rule for handling unavailable telemetry.

## Consequences

- The desktop manager shares one stream across enabled overlays and forwards each update to the matching window. Edit Layout uses fixed previews instead.
- Under [ADR-007](0007-support-desktop-and-standalone-browser-overlays.md), each standalone browser page subscribes directly to the same endpoint for its own dashboard.
