---
type: ADR
id: 'ADR-007'
title: 'Support desktop and standalone browser overlays'
status: active
---

## Context

Drivers can use H2H directly over iRacing without SimHub. They also need to show dashboards on external monitors through SimHub or add individual overlays to an OBS scene
for streaming on platforms such as Twitch. Desktop windows alone do not provide the browser sources these workflows need.

## Decision

Use the same React dashboards in both modes. Keep the desktop interface bundled with Tauri and serve the overlay pages over local HTTP for browsers, OBS and SimHub.

|                | Desktop                                                | Browser, OBS and SimHub |
| -------------- | ------------------------------------------------------ | ----------------------- |
| Page source    | Bundled assets                                         | Local Node.js server    |
| Live telemetry | One shared SSE stream via the manager and Tauri events | One SSE stream per page |
| Layout         | H2H overlay manager                                    | External host           |

This supersedes [ADR-006](0006-bundle-overlays-with-the-desktop-app.md). The local server now provides both telemetry and browser pages.

## Consequences

- Drivers can choose different overlays for the game, a second monitor and the stream. Changes to a dashboard apply to both modes.
- Desktop layout editing still works offline. Browser sources need the local server running on the same PC, but do not require the corresponding desktop windows to be
  enabled.
