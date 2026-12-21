---
type: ADR
id: 'ADR-009'
title: 'Distinguish telemetry availability from simulator connection'
status: active
---

## Context

During session changes, iRacing can stay connected while the player index is temporarily unavailable. Closing all SSE streams in that case forced clients to reconnect.
Even with a valid index, driver details can arrive later. Sending an incomplete player record could crash H2H while other overlays continued to work.

## Decision

Replace only the telemetry availability rule in [ADR-005](0005-multiplex-dashboard-updates-over-sse.md). Keep multiplexed SSE and demand-driven polling.

- When iRacing disconnects, clear tracking history and close all streams.
- When the player index is missing or negative, clear tracking history and send `{ "data": null }` for each subscribed dashboard without closing the streams.
- With a valid player index, a dashboard can send null independently if required data is missing. For example, H2H sends null if the player's driver record or name is
  missing, while Fuel can continue to report the fuel level.

## Consequences

- SSE clients must accept null updates and keep listening. Desktop overlays hide on null and reappear on the next usable update without user intervention.
- After player loss, calculations that depend on recorded laps or fuel samples need fresh samples before they can report estimates.
