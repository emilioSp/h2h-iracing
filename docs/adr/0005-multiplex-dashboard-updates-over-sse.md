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

## Consequences

The desktop manager uses one stream for all enabled overlays and forwards each update only to the matching window. The Node-hosted pages do not open streams of their own,
so standalone pages do not display live telemetry. Edit Layout still works with fixed previews.
