---
name: new-dashboard
description:
  Use when a driver asks for a new iRacing overlay, gauge or on-screen readout, even without saying "dashboard". Establish feasibility and agree on the design before
  building for desktop and browser.
---

# Add an H2H overlay

Follow `AGENTS.md` and the applicable frontend and backend skills. Use `docs/architecture.md` and the active ADRs to understand the delivery paths. Trace a similar
overlay through the current checkout rather than copying an old file list.

## 1. Understand the driver's question

Before coding, establish what the driver needs to know at a glance and when it matters. If an existing overlay could answer the question, clarify whether to extend it or
create a separate one. Do not assume a roadmap entry authorizes implementation.

## 2. Verify the data

- Inspect the SDK declarations for units and semantics, then check how existing repositories read those values.
- With a suitable recording configured in `DUMP_FILE_PATH`, run `npm run inspect-memory-dump` and inspect `examples/dump-report.html`. Check actual values across the
  relevant session states. A declared channel may be missing, constant or unusable for the intended calculation.
- If evidence is missing, explain what is unknown and request a representative recording or agree on an alternative. Never force values into dump playback to make the
  feature appear to work.

## 3. Agree on the design

Resolve open questions with the user. Summarize the proposed behavior with a concrete input and expected display. Get approval before implementation.

- Define raw inputs, units, calculations, assumptions, thresholds and rounding. Identify which cars, classes and sessions qualify.
- Distinguish unavailable telemetry, missing individual channels and a valid session with nothing to show. Consider pits, session changes and stale history where
  relevant.
- Agree on canvas size, transparency, visibility, default placement and whether the overlay starts enabled. Explain how existing saved layouts will gain the new overlay
  without losing settings.
- Confirm the payload and any changes to public contracts or persisted data. Record agreed decisions in the relevant spec if one exists.

## 4. Implement one overlay end to end

Follow a comparable dashboard from telemetry to display. Search for its ID and display name across TypeScript, Rust, tests and site templates. Change explicit
registrations, not shared mechanisms that already handle every ID.

### Telemetry

- Register a stable ID in `src/common/constants/dashboard-type.ts`. Define the payload in `src/schema/`. Keep server imports from `#schema` type-only: the Windows package
  does not ship that directory.
- Keep SDK access and session state in repositories, calculations in services and payload assembly in the dashboard. Register the computation in the shared broadcaster.
- Use `/sse?dashboard=<id>` with a named event and the existing response envelope. Preserve repeated dashboard parameters, demand-driven polling and disconnect behavior.
  Do not add a per-overlay router.

### React, manager and Tauri

- Follow the existing `src/<id>-dashboard/` page structure and import aliases. Reuse `OverlayEditFrame` and `useDashboardData` for desktop events, standalone SSE and
  previews. Do not add a separate connection or retry loop.
- Show the welcome page only when the hook requests it. Desktop windows hide without telemetry. Handle valid empty results separately from disconnection.
- Supply representative, non-private `{ "data": ... }` in `src/public/<id>-dashboard/preview.json`. Make conditional content visible in Edit Layout without a running
  reader.
- Register the overlay in the manager and `src-desktop-app/src/layout.rs`. Match the ID, label and canvas dimensions across layers. Check window creation, placement
  defaults, saved layout compatibility and the OBS / SimHub URL.
- The shared Vite build discovers dashboards by ID. Verify its output rather than adding per-overlay build scripts or SimHub exports.

## 5. Verify behavior

- Use `IRSDKMock` with `NODE_ENV=test` and descriptive fixtures. Cover the approved example, meaningful edge cases and named event delivery alongside another dashboard.
  Test complex calculations separately when useful.
- Add Rust coverage for layout changes, including opening a pre-existing layout. Extend Playwright coverage for both delivery paths and review new screenshot baselines.
- Run `npm run check` and review the diff for formatter or lint changes. Confirm the page and preview are present in `dist/desktop/`.
- **Browser:** open the manager's standalone URL. Verify the welcome state, live display, relevant empty states and reconnect. Confirm the page works independently of
  desktop enablement.
- **Desktop:** verify enable/disable, shared telemetry, hide/restore without unsubscribing and recovery after telemetry loss. Edit offline, move, scale and adjust
  opacity. Save, relaunch and confirm the layout persists and live windows are click-through.
- For distribution testing, follow the packaging precautions in `AGENTS.md`. Obtain explicit approval before `npm run package`. Inspect the extracted ZIP for the page,
  preview and server runtime imports. Distinguish archive inspection from a Windows run.

## 6. Document and hand over

- Update the driver-facing `README.md`, link a guide in `docs/` explaining calculations and limitations, and update the diagrams and responsibilities in
  `docs/architecture.md`.
- Follow `AGENTS.md` for applicable roadmap items, index entries and architectural decisions. Do not mark roadmap work complete before owner acceptance.
- Update the website overlay list and any counts or claims affected. Use an approved screenshot for the site and README. Request one if missing; do not substitute another
  overlay's image. Run `npm run site:build` and check the rendered page and image links.
- Summarize what changed, what passed and what remains unverified, especially Windows, live iRacing, packaging or missing assets. Leave commits to the user unless
  explicitly requested.
