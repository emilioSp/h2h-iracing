# Multiplex dashboard updates over SSE

## Decisions

- Keep the existing Node telemetry pipeline and multiplex dashboard updates on the HTTP connection, not in the telemetry or dashboard calculations. Named SSE events let a client route updates to individual overlays without changing the dashboard payloads. See [REQ1](spec.md#req1-node-must-stream-the-requested-dashboards-over-one-sse-connection).
- Remove the old SSE routes now rather than maintain two contracts. This intentionally leaves the existing live overlay clients disconnected until their migration. See [REQ3](spec.md#req3-node-must-no-longer-serve-per-dashboard-sse-routes).
