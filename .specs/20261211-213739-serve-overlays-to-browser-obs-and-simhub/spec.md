# 20261211-213739-serve-overlays-to-browser-obs-and-simhub: Serve overlays to browser, OBS and SimHub

## Requirements

### REQ1: The Node server MUST serve all six dashboards over local HTTP

Delta: added

Each dashboard is available at `http://localhost:<port>/<id>-dashboard/`. Its built assets and preview data resolve from the same origin. Static serving is available in both live and mock mode, including local development. It does not depend on iRacing being connected or on the desktop app running.

The static root also serves the manager document at `GET /`. The manager itself is not supported in a browser.

Verified by: [AC1](#ac1-dashboard-pages-load), [AC2](#ac2-dashboard-assets-load), [AC3](#ac3-root-returns-the-manager-document).

#### AC1: Dashboard pages load

- GIVEN Node is running with the built pages and iRacing is not connected
- WHEN a client requests a dashboard URL
- THEN Node returns HTTP 200 with that dashboard's HTML

| Node mode and port | Requested URL | Response |
| --- | --- | --- |
| Live on 3210, simulator disconnected | `http://localhost:3210/car-dashboard/` | 200, Car Dashboard HTML |
| Live on 3210, simulator disconnected | `http://localhost:3210/h2h-dashboard/` | 200, H2H HTML |
| Local mock on 3210, no simulator running | `http://localhost:3210/weather-dashboard/` | 200, Weather HTML |
| Local mock on 3210, no simulator running | `http://localhost:3210/fuel-dashboard/` | 200, Fuel HTML |
| Live on 3210, simulator disconnected | `http://localhost:3210/spotter-dashboard/` | 200, Spotter HTML |
| Live on 3210, simulator disconnected | `http://localhost:3210/traffic-dashboard/` | 200, Traffic HTML |

#### AC2: Dashboard assets load

- GIVEN Node is serving the built dashboards
- WHEN a client requests an asset used by a dashboard
- THEN Node returns that asset, not the manager or dashboard HTML

| Dashboard served by Node | Asset requested | Response |
| --- | --- | --- |
| Weather on port 3210 | The built JavaScript URL under `/weather-dashboard/assets/` referenced in Weather HTML | 200 with the JavaScript asset |
| Weather on port 3210 | `http://localhost:3210/weather-dashboard/preview.json` | 200 with Weather preview JSON |

#### AC3: Root returns the manager document

- GIVEN Node is running with the built frontend
- WHEN a client requests the server root
- THEN Node returns the manager HTML with HTTP 200

| Node mode and port | Requested URL | Response |
| --- | --- | --- |
| Mock on 3210 | `http://localhost:3210/` | 200, manager HTML |

### REQ2: A standalone overlay MUST render telemetry for its own dashboard

Delta: added

Outside Tauri and fixed preview mode, each open page subscribes only to its own dashboard on the same origin.

Verified by: [AC4](#ac4-a-standalone-overlay-renders-telemetry).

#### AC4: A standalone overlay renders telemetry

- GIVEN a dashboard is available over HTTP with valid telemetry and no desktop app running
- WHEN a browser, OBS or SimHub opens its URL without preview mode
- THEN the page renders the data from that dashboard's stream

| Reader and telemetry | URL opened as a browser source | Visible value |
| --- | --- | --- |
| Mock reader on 3210, Weather air temperature 24.5°C, Tauri closed | `http://localhost:3210/weather-dashboard/` | Weather displays `24.5°C` |

### REQ3: A standalone overlay MUST show the welcome screen while telemetry is unavailable

Delta: added

This applies before the first payload and after the stream fails or closes. The welcome screen replaces stale values. It is not shown in Tauri or in fixed preview mode.

Verified by: [AC5](#ac5-welcome-screen-before-first-data), [AC6](#ac6-welcome-screen-replaces-stale-values), [AC13](#ac13-http-preview-uses-fixed-data-and-no-stream), [desktop-dashboard-data.test.ts](../../tests/e2e/desktop-dashboard-data.test.ts), "given Weather has only preview data when returning to live mode then it reports no usable data and shows no welcome page", and [desktop-live-telemetry.test.ts](../../tests/e2e/desktop-live-telemetry.test.ts), "given Weather shows 24.5°C and Fuel shows 12.5 L when Node ends the stream then both overlays hide and clear their values".

#### AC5: Welcome screen before first data

- GIVEN a dashboard page is served by Node but has no telemetry to display
- WHEN a client opens it outside Tauri without preview mode
- THEN it shows its restored "Waiting for session" screen

| Available dashboard, no first payload | Standalone page opened | Welcome variant shown |
| --- | --- | --- |
| Car Dashboard | `/car-dashboard/` | `Waiting for session`, 800×480 |
| H2H | `/h2h-dashboard/` | `Waiting for session`, 800×480 |
| Weather | `/weather-dashboard/` | `Waiting for session`, 800×480 |
| Fuel | `/fuel-dashboard/` | `Waiting for session`, 800×480 |
| Spotter | `/spotter-dashboard/` | `Waiting for session`, 800×200 |
| Traffic | `/traffic-dashboard/` | `Waiting for session`, 500×200 |

#### AC6: Welcome screen replaces stale values

- GIVEN a standalone overlay displays telemetry
- WHEN its stream closes or fails
- THEN the welcome screen replaces the last values

| Standalone page and displayed value | Stream event | Visible content |
| --- | --- | --- |
| Weather, `24.5°C` | Node ends the stream after simulator disconnect | `Waiting for session` instead of `24.5°C` |

### REQ4: A standalone overlay MUST resume telemetry automatically after stream failure

Delta: added

While the page remains open in normal mode, it makes one retry five seconds after each failure, including when its first connection fails. The next valid payload replaces the welcome screen.

Verified by: [AC7](#ac7-one-retry-per-failure), [AC8](#ac8-a-reconnected-overlay-shows-fresh-data).

#### AC7: One retry per failure

- GIVEN a standalone overlay has attempted to connect
- WHEN its stream fails
- THEN it opens exactly one replacement stream after five seconds, with no earlier request

| Standalone page and starting state | Failure observed | Next request |
| --- | --- | --- |
| Weather on port 3210, no values received | First request fails at 0 s | One request to `/sse?dashboard=weather` at 5 s; none before |
| Weather on port 3210, one retry already opened | Retry also fails at 5 s | One request to `/sse?dashboard=weather` at 10 s; none between 5 s and 10 s |

#### AC8: A reconnected overlay shows fresh data

- GIVEN a standalone overlay is showing the welcome screen after losing telemetry
- WHEN its replacement stream sends a valid update
- THEN it displays the new value without a page reload

| Standalone page before retry | Incoming data after reconnect | Visible content |
| --- | --- | --- |
| Weather, `Waiting for session` after losing `24.5°C` | Weather air temperature 26°C | `26.0°C` instead of the welcome screen |

### REQ5: The desktop manager MUST show the selected overlay's copyable local URL while the reader reports a port

Delta: added

The URL is selectable text below the preview, not a navigation link. It uses the reported port even when the selected overlay is disabled. No URL is shown while the reported port is null.

Verified by: [AC9](#ac9-the-url-matches-the-selection-and-reported-port), [AC10](#ac10-no-url-without-a-reader-port).

#### AC9: The URL matches the selection and reported port

- GIVEN the manager has a reported reader port
- WHEN the user selects an overlay
- THEN the preview displays that overlay's URL beneath the image as selectable, non-link text

| Reported port | Overlay selected | Copyable text below the preview |
| --- | --- | --- |
| 3210 | Weather, enabled | `http://localhost:3210/weather-dashboard/` |
| 49152 | Fuel, disabled | `http://localhost:49152/fuel-dashboard/` |

#### AC10: No URL without a reader port

- GIVEN an overlay is selected in the desktop manager
- WHEN the manager has no reported reader port
- THEN no URL appears below the selected preview

| Selected overlay and reader state | Reader status observed by manager | URL below preview |
| --- | --- | --- |
| Weather, reader has never started | Initial port is null | None |
| Weather, reader was on port 3210 | Port changes to null | None |

### REQ6: The Windows distribution MUST allow the local server to serve every overlay without launching Tauri

Delta: added

The ZIP includes the built `dist/desktop` tree alongside the existing Node files. Packaging fails if that frontend output directory is missing rather than producing a ZIP without it.

Verified by: [AC11](#ac11-the-extracted-windows-zip-serves-the-overlays), [AC12](#ac12-packaging-rejects-missing-frontend-output).

#### AC11: The extracted Windows ZIP serves the overlays

- GIVEN a Windows ZIP has been extracted and the desktop app is closed
- WHEN the user starts the included Node server from the extracted directory and requests an overlay
- THEN the server returns the packaged overlay page

Windows acceptance is manual and owner-run. Agents do not have access to Windows, so running this scenario on Windows is outside their scope. Packaging checks on other platforms do not replace this test.

- Example: Extract the Windows ZIP into `h2h-iracing/`. The archive contains `dist/desktop/<id>-dashboard/index.html` and the matching assets for `car`, `h2h`, `weather`, `fuel`, `spotter` and `traffic`. With Tauri closed, run `node.exe --env-file=.env src/server/server.ts` from `h2h-iracing/` with port `3210`. Each of the six URLs in [AC1](#ac1-dashboard-pages-load) returns HTTP 200 with its packaged HTML.

#### AC12: Packaging rejects missing frontend output

- GIVEN the Windows assembly step has no `dist/desktop` directory to copy
- WHEN packaging attempts to assemble the archive
- THEN packaging exits with an error identifying the missing frontend output

| Build output at assembly time | Action | Result |
| --- | --- | --- |
| No `dist/desktop` | Assemble the Windows ZIP | Packaging fails for missing `dist/desktop`; no new ZIP is produced |

## Regression checks

### AC13: HTTP preview uses fixed data and no stream

- GIVEN Node is serving the built Weather page and its fixed preview
- WHEN a browser opens Weather with `?mock=1`
- THEN the page renders the fixed preview rather than using live telemetry

| Node URL opened | Visible temperature and telemetry requests |
| --- | --- |
| `http://localhost:3210/weather-dashboard/?mock=1` | Fixed `34.4°C`, no request to `/sse`, no welcome screen |

## Assumptions

- "External" means another program on the same computer. The server stays on loopback.
- For development, the built frontend is present before starting Node; mock server mode and the page's `?mock=1` fixed preview are separate.
