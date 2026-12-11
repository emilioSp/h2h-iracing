<p align="center">
  <img src="site/assets/h2h-logo-square.svg" alt="H2H logo" width="120" />
</p>

# h2h-iracing

A collection of dashboards / overlays for iRacing, built with Node.js and TypeScript.

The current source still serves the overlay pages, but they do not receive live telemetry until the client migrates to the new SSE endpoint. The SimHub and OBS
instructions below apply to releases that still use the old endpoints.

- Real-time head-to-head battle overlay for iRacing: Tracks your position relative to the cars immediately ahead and behind you, showing gaps, deltas, and driver info.
- Weather overlay: Displays current track weather conditions and wind direction/speed relative to the car direction.
- Car telemetry overlay: Shows key car telemetry data (ABS, TC, brake bias, pit limiter)
- Fuel dashboard: Tracks fuel consumption and calculates how much to add at the next pit stop
- Spotter overlay: Appears only when a car is alongside, showing how much it overlaps your car on that side
- Traffic overlay: Appears only when faster-class cars are closing from behind, so you can plan where to let them by

## Download & Installation

1. Go to [Release page](https://github.com/emilioSp/h2h-iracing/releases), download the latest version of H2H and unzip it.
2. Run the executable file (h2h-iracing.exe) to start the server. You should see a welcome page with instructions and a link to the dashboard.
3. SimHub dashboards are included in the release, but you can also find them in the `simhub_dashies` folder. Import them into SimHub.

## Troubleshooting

### The dashboards are not visible in SimHub

Switch SimHub to the HTML render engine. This is a SimHub setting, not an H2H one:

1. In SimHub, open the **Settings** tab at the top of the window.
2. Scroll to the **Performance** section.
3. Under **Default desktop renderer**, select **HTML render engine (WebView2)** instead of **WPF render engine**.

The overlays are web pages, so the WPF renderer cannot display them.

## Screenshots

<img src="docs/H2H_welcome_page.jpg" alt="Welcome page" width="800" />

<img src="docs/H2H_dashboard.jpg" alt="Head-to-Head overlay" width="800" />

<img src="docs/H2H_weather_dashboard.jpg" alt="Weather overlay" width="800" />

<img src="docs/H2H_car_telemetry_dashboard.jpg" alt="Car telemetry overlay" width="800" />

<img src="docs/H2H_fuel_dashboard.png" alt="Fuel dashboard" width="800" />

<img src="docs/H2H_multiclass_traffic_dashboard.png" alt="Multiclass traffic overlay" width="800" />

Overlays stack, because each one is a separate transparent browser source. Here the traffic overlay runs on top of the spotter:

<img src="docs/H2H_multiclass_traffic_spotter_combined_dashboard.png" alt="Traffic and spotter overlays running together" width="800" />

## Video demonstration

[![YT clip](https://img.youtube.com/vi/PTLM69iB8SU/0.jpg)](https://www.youtube.com/watch?v=PTLM69iB8SU)

## Prerequisites

- Node.js 24+ (for development)
- iRacing running on Windows (for live mode)
- [SimHub](https://www.simhubdash.com/) or an OBS browser for live streaming (e.g [OBS](https://obsproject.com/kb/browser-source))

## Local Development

Two modes of operation:

- **Server + UI** — HTTP server with SSE + React overlays
- **CLI** — terminal UI for local monitoring (manly for development/testing)

Create a `.env` file with the following variables:

| Variable           | Description                                | Required |
| ------------------ | ------------------------------------------ | -------- |
| `DATA_MODE`        | `live` (iRacing SDK) or `mock` (dump file) | yes      |
| `DUMP_FILE_PATH`   | Path to `.bin` dump file (mock mode only)  | yes      |
| `POLL_INTERVAL_MS` | Telemetry polling interval in milliseconds | yes      |
| `PORT`             | HTTP server port                           | yes      |
| `LOG_LEVEL`        | `debug` / `info`                           | yes      |

Start in mock mode (no iRacing required):

```bash
# Server + UI overlay
npm run server:start:dev

# Terminal UI
npm run cli:start:dev
```

Start in live mode (iRacing must be running):

```bash
# Server + UI overlay
npm run h2h:start

# Terminal UI
npm run cli:start
```

### macOS desktop development app

With local Node.js, Rust/Cargo and the Xcode Command Line Tools available, configure `.env` with a telemetry dump as above, then run:

```bash
npm run desktop:dev
```

Use a free `PORT`. The app starts its own server in mock mode and stops it when you close the manager. Enable Car Dashboard or H2H, choose **Edit Layout**, drag the
overlays, then choose **Save Layout** to lock them and let clicks pass through. The layout is saved to `overlay-layout.json` beside the development executable. If you
close the manager without saving, the previous positions are kept, but changes to which overlays are enabled are saved immediately. This launcher is for macOS
development. Edit Layout still uses bundled preview data while the live client migration is pending.

## Folder Structure

```
src/
├── h2h-dashboard/    # React overlay — head-to-head battle
├── weather-dashboard/# React overlay — weather conditions
├── car-dashboard/    # React overlay — car telemetry
├── fuel-dashboard/   # React overlay — fuel calculator
├── spotter-dashboard/# React overlay — cars alongside
├── traffic-dashboard/# React overlay — faster cars closing from behind
├── overlay-manager/  # React manager for the desktop app
├── common/           # Shared React components and constants
├── schema/           # Zod schemas shared across layers
└── server/
    ├── tick.ts       # Main loop: polls iRacing SDK, refreshes data
    ├── broadcaster.ts# SSE broadcaster for pushing updates to clients
    ├── router/       # Route handlers, request/response validation
    ├── dashboard/    # Entry points and orchestration for dashboards
    ├── service/      # Business logic (gap/delta calculations, lap times, standings...)
    ├── repository/   # Data layer — iRacing SDK integration and in-memory storage
    └── utils/        # Pure helpers with no layer

src-desktop-app/      # Native macOS development launcher
```

## API

### `GET /sse`

Repeat the lowercase `dashboard` query parameter to select multiple dashboards:

```bash
curl -N 'http://127.0.0.1:3000/sse?dashboard=weather&dashboard=fuel'
```

Each poll sends a separate named Server-Sent Event for each distinct requested dashboard. The event name is the ID and its JSON payload uses the `{ "data": ... }`
envelope shown below. Event order is not guaranteed. Missing or invalid selections return HTTP 400 with a JSON `error` object containing `code` and `message`. The stream
ends if iRacing disconnects or there is no valid player car. The old `/sse/<dashboard>` routes are no longer available.

#### `h2h` event

Head-to-head state relative to the cars immediately ahead and behind.

```json
{
  "data": {
    "sessionTime": 1234.5,
    "player": {
      "position": 3,
      "driver": { "carIdx": 7, "name": "...", "carNumber": "07", "car": "...", "iRating": 3000, "license": "A 4.99", "classEstLapTime": 84.1 },
      "lastLapTime": 85.123,
      "bestLapTime": 84.567,
      "lap": 12
    },
    "ahead": { "..." },
    "behind": { "..." },
    "gapAhead": { "value": 1.234, "unit": "seconds" },
    "gapBehind": { "value": 2.567, "unit": "seconds" },
    "deltaAhead": -0.456,
    "deltaBehind": 0.789
  }
}
```

`ahead` and `behind` are `null` when there is no car in that position. `gapAhead` and `gapBehind` are `null` accordingly. The `unit` field can be `"seconds"` or `"laps"`.

#### `weather` event

Current track weather conditions.

```json
{
  "data": {
    "airTemperatureC": 24.5,
    "trackTemperatureC": 31.2,
    "relativeHumidityPct": 58.0,
    "precipitationPct": 0.0,
    "trackWetness": "Dry",
    "windDirectionRad": 1.57,
    "windDirectionDeg": 90.0,
    "windRelativeDirectionRad": 0.42,
    "windRelativeDirectionDeg": 24.0,
    "windVelocityMs": 3.5,
    "yawNorthDirectionRad": 1.15,
    "yawNorthDirectionDeg": 65.9,
    "sessionSecondsAfterMidnight": 43200
  }
}
```

#### `car` event

Key car telemetry data. Each field is `null` when iRacing does not expose that channel. The overlay displays `N/A` for unavailable settings. The ABS intervention signal
is independent of the ABS setting.

```json
{
  "data": {
    "abs": 4,
    "tc": 3,
    "isAbsActive": false,
    "brakeBias": 54.2,
    "isPitSpeedLimiterActive": false
  }
}
```

#### `fuel` event

Fuel consumption and pit stop refill amounts.

```json
{
  "data": {
    "fuelLevel": 12.5,
    "medianFuelPerLap": 1.83,
    "fuelLastLap": 1.79,
    "lapsRemaining": 6.4,
    "estimatedTimeRemaining": 540.2,
    "timeRemaining": 498.1,
    "lastLapNumber": 14,
    "fuelRefillNoMarginLap": 1.2,
    "fuelRefillForHalfMarginLap": 2.1,
    "fuelRefillFor1MarginLap": 3.0
  }
}
```

All `fuelRefill*` fields are `null` in practice/qualifying sessions or before enough laps have been completed to compute a median. `lapsRemaining` is fractional — it
represents the exact lap-distance still to cover.

#### `spotter` event

Cars alongside, and how much they overlap your car.

```json
{
  "data": {
    "left": null,
    "right": { "overlapStartPct": 42, "overlapEndPct": 100 },
    "isThreeWide": false
  }
}
```

`left` and `right` are `null` when no car is on that side. `overlapStartPct` and `overlapEndPct` are percentages of your own car length, `0` at the rear and `100` at the
nose. `isThreeWide` is `true` when iRacing reports cars on both sides, two cars on the left, or two cars on the right. Both sides are then `null`, because iRacing does
not identify the car indexes. The overlay fills both bars full height and blinks red/yellow instead. The overlay shows the welcome page until a session starts, then
renders nothing while both sides are `null` and `isThreeWide` is `false`. See [How the spotter overlap is computed](docs/spotter-overlap.md).

#### `traffic` event

Faster-class cars closing from behind, nearest first.

```json
{
  "data": {
    "cars": [
      {
        "carIdx": 10,
        "carNumber": "6",
        "driverName": "Aussie Greg Hill",
        "className": "LMP2",
        "license": "A 3.51",
        "iRating": 4200,
        "gapSeconds": 0.14
      }
    ]
  }
}
```

`cars` is empty whenever there is nothing to warn about: no faster car within 2 seconds behind, or the player is on pit road. Cars in the pits are always excluded. The
overlay shows the welcome page until a session starts, then renders nothing while the list is empty. `className` is derived from the car model name, because iRacing
leaves `CarClassShortName` empty in many sessions. `gapSeconds` is the time for that car to reach your position, between `0` and `2`. See
[How traffic is detected](docs/traffic-detection.md).

## Testing

Run the fixture-backed Vitest suite:

```bash
npm test
```

### Browser end-to-end tests

Install Playwright's Chromium browser once, then run the dashboard tests:

```bash
npx playwright install chromium
npm run test:e2e
```

## Documentation

- [Architecture](docs/architecture.md)
- [Desktop overlays](docs/r-05-desktop-overlays.md)
- [How the gap is calculated](docs/gap-calculation.md)
- [How fuel is computed](docs/fuel-computation.md)
- [How the spotter overlap is computed](docs/spotter-overlap.md)
- [How traffic is detected](docs/traffic-detection.md)

## Project constitution

- [Mission](docs/MISSION.md): project purpose and scope.
- [Tech stack](docs/TECH_STACK.md): application technologies and development tools.
- [Roadmap](docs/roadmap/README.md): planned and completed outcomes.
- [Changelog](CHANGELOG.md): meaningful changes by version.
- [Architecture decision records](docs/adr/README.md): significant architectural choices and their consequences.
