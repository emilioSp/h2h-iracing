---
type: ADR
id: 'ADR-006'
title: 'Bundle overlays with the desktop app'
status: superseded
---

Superseded by [ADR-007](0007-support-desktop-and-standalone-browser-overlays.md).

## Context

The desktop manager waited for the Node server before opening, and the overlay windows needed that server to load their pages. A reader startup failure prevented users
from editing their layout.

## Decision

- Bundle the manager and all six overlay pages and previews with Tauri.
- Keep the Node server on loopback for telemetry only. Tauri owns the child process and reports whether it is listening. The manager subscribes to telemetry only while
  the managed reader is ready.

## Consequences

- Users can open the manager and edit layouts without Node or iRacing.
- The manager distinguishes a stopped reader from interrupted simulator telemetry.
- The local server no longer hosts pages for external browser overlays.

This supersedes [ADR-001](0001-use-a-local-backend-with-browser-overlays.md) and retains its separate Node telemetry backend.
