# Plan: serve overlays to external hosts (SimHub, OBS)

Status: not started. No code or docs changed yet.

## Objective

Overlay dashboards are again reachable from a browser, OBS and SimHub with live telemetry, served by the Node server, without changing the behavior of the desktop app. The
manager shows each dashboard's external URL so users can copy it.

## Design

- Node serves the static files of `dist/desktop` (the same build Tauri bundles) at `http://localhost:<port>/<dash>-dashboard/`, always, mock and dev included.
- Tauri is unchanged: overlay windows load their page from the bundle, the manager opens immediately, and nothing waits for Node.
- The page picks its data source at runtime: `?mock=1` → preview, `isTauri()` → Tauri events, otherwise → relative `EventSource` on `/sse?dashboard=<id>`, with a 5s retry
  and `data = null` when the stream closes.
- Outside Tauri, when `data` is null the page shows the restored welcome page.
- In the manager, the external URL of the selected dashboard appears below its preview.

## Changes

| File                                                     | Change                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `src/server/app.ts`                                      | Static route on `./dist/desktop` next to `GET /sse`                                   |
| `src/common/useDashboardData.ts`                         | Browser branch with `EventSource` plus `showWelcome: !desktop && !preview`            |
| `src/common/utils/subscribe-dashboard-stream.ts`         | Restore the SSE utility (~35 lines, from history)                                     |
| `src/common/WelcomePage800x480.tsx`                      | Restore                                                                               |
| `src/common/WelcomePage800x200.tsx`                      | Restore                                                                               |
| `src/common/WelcomePage500x200.tsx`                      | Restore                                                                               |
| 6 `App.tsx` files                                        | `if (!data) return showWelcome ? <WelcomePage... /> : null`                           |
| `src/overlay-manager/src/OverlayManager.tsx`             | Derive `url` from the reader port and the selected dashboard                          |
| `src/overlay-manager/src/layouts/OverlayPreviewLayout.tsx` | New `url` prop, forwarded                                                            |
| `src/overlay-manager/src/components/OverlayPreview.tsx`  | Render the URL below the image                                                        |
| `scripts/package.ts`                                     | `cpSync` of `dist/desktop` into `DIST_DIR`, plus an `existsSync` check that fails     |
| `src/server/app.test.ts`                                 | Static route test                                                                     |
| Browser branch test                                      | Unit test on `subscribe-dashboard-stream`                                             |
| `tests/e2e/`                                             | HTTP-served page receives data in mock; aborted `/sse` shows the welcome; manager URL |

Welcome page sizes: Car Dashboard, H2H, Weather and Fuel use 800x480, Spotter uses 800x200, Traffic uses 500x200.

## Interface

`http://localhost:<port>/<dash>-dashboard/` for all six dashboards. The path matches the `base` of each `vite.*.config.ts`, so page assets resolve.

Dashboard IDs and build folders: `weather`, `fuel`, `car`, `h2h`, `spotter`, `traffic` → `<id>-dashboard`.

## Manager details

- URL = `http://localhost:${port}/${selected.id}-dashboard/`, built from the real reader port reported by `watchTelemetryReader`, never a hardcoded 3000.
- With `port === null` the URL line is hidden. The "Telemetry reader stopped" status line already explains that state.
- The URL is selectable text with `select-all`, not a link: inside the Tauri webview an `<a href>` would navigate the manager window out of the app.
- The URL is shown regardless of the Enabled switch, because the external page exists either way.

## Decisions

- The static root is cwd-relative (`./dist/desktop`), as in the old code. `scripts/package.ts` guarantees the folder is present in the distribution.
- The welcome page appears before the first payload and again after the stream drops. It never appears inside Tauri, where the native windows hide themselves, and never in
  preview mode.
- `scripts/package.ts` copies `dist/desktop` during assembly, after `desktop:build:windows`, because the packager deletes `dist` at the start and the Tauri build recreates
  it through `beforeBuildCommand`.
- No new dependency, no Rust change.
- The welcome page Tailwind classes resolve against each dashboard theme (`--color-bg`, `--color-dim`, `--color-green`, `--color-red`, `--color-border-player` all
  exist), so the restored components render as before.

## Out of scope

- The old `.simhubdash` files are not restored.
- Documentation, ADRs and roadmap entries are a separate task at the end.
- ADR-005 (the manager's single connection) does not change. External hosts use their own connection; the broadcaster computes each dashboard once per tick.
- `GET /` serves the manager page, which cannot call `invoke()` in a browser. Accepted.

## Verification

- `npm run check` passes.
- Manual in mock: `curl -i http://localhost:3000/weather-dashboard/` returns 200 and HTML, and the page in a browser shows live data.
- Welcome: open the page in a browser with `/sse` unavailable, the welcome page is visible.
- Packaging: `unzip -l build/h2h-iracing-*.zip | grep dist/desktop/weather-dashboard/index.html`.

## Expected outcome

1. A browser, OBS or SimHub opens `http://localhost:<port>/weather-dashboard/` and shows live telemetry.
2. When telemetry is missing, the page shows the welcome page instead of staying empty, and retries every 5 seconds.
3. The manager shows the selected dashboard's URL, ready to copy, without disturbing the layout editor.
4. The desktop app behaves exactly as today: manager without Node, Edit Layout offline with previews, one connection for the app overlays.
5. The Windows ZIP contains `dist/desktop`, so a user who only wants OBS or SimHub can run the Node server alone without the Tauri app.
