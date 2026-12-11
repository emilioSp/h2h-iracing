# 20261211-213739-serve-overlays-to-browser-obs-and-simhub: Serve overlays to browser, OBS and SimHub

## Problem

The Node server no longer serves overlay pages, so users cannot use the six dashboards as browser sources in OBS or SimHub.

## Goal and scope

Restore local access to all six overlays with live telemetry for browsers, OBS and SimHub. Show the address of the selected overlay in the desktop manager and make standalone Node use possible from the Windows ZIP. Keep the desktop app independent of Node for opening the manager and editing layouts.

## Out of scope

- Restoring legacy `.simhubdash` files or retired `/sse/<dashboard>` routes.
- Serving overlays over the network or supporting the manager in a browser.
- Running tests on Windows is outside the agents' scope: they do not have access to Windows. The owner will run the Windows acceptance test.
- Updating the README, architecture docs, ADRs or roadmap. Those are follow-up work.

## Required behavior

See [spec.md](spec.md) and [design.md](design.md).
