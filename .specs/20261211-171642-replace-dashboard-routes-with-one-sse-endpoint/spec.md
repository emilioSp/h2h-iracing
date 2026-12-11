# Replace dashboard routes with one SSE endpoint

## Requirements

### REQ1: Node MUST stream the requested dashboards over one SSE connection

Delta: added

`GET /sse` accepts one or more repeated `dashboard` query parameters. The supported IDs are `h2h`, `weather`, `car`, `fuel`, `spotter`, and `traffic`. Each update is a separate SSE event: its name is the dashboard ID and its data is the existing full dashboard payload in the `{ "data": ... }` envelope. A repeated ID selects the dashboard once. Each connection receives only the dashboards it requested; event order is not guaranteed.

Verified by: [AC1](#ac1-one-stream-carries-the-requested-events); existing [broadcaster integration test](../../src/server/broadcaster.integration.test.ts), "given a usable player with one fuel sample and no neighbouring cars when all dashboards are subscribed then every stream sends its normal computed payload" (unchanged JSON payloads).

#### AC1: One stream carries the requested events

- GIVEN Node has usable telemetry
- WHEN a client requests dashboards and reads the events from a poll cycle
- THEN its HTTP 200 SSE response contains exactly one event per distinct requested dashboard

| Telemetry state | Request | Events on that one response per poll cycle |
| --- | --- | --- |
| Valid player in a race | `GET /sse?dashboard=weather&dashboard=fuel` | One `weather` and one `fuel` event |
| Valid player in a race | `GET /sse?dashboard=car&dashboard=car` | One `car` event |
| Valid player in a race | `GET /sse?dashboard=h2h&dashboard=spotter&dashboard=traffic` | One `h2h`, one `spotter`, and one `traffic` event |

### REQ2: Node MUST reject invalid dashboard selections before opening a stream

Delta: added

A request is invalid if it supplies no dashboard IDs or if any supplied ID is not a supported lowercase ID. Do not accept the valid part of a mixed selection. Return HTTP 400 with a JSON `{ "error": { "code": "...", "message": "..." } }` response explaining the validation failure.

Verified by: [AC2](#ac2-invalid-selections-return-http-400)

#### AC2: Invalid selections return HTTP 400

- GIVEN Node is running
- WHEN a client requests the SSE endpoint with an invalid dashboard selection
- THEN Node returns a JSON validation error with HTTP 400 instead of a stream

| Request with Node running | HTTP response |
| --- | --- |
| `GET /sse` | 400 JSON error indicating a dashboard is required |
| `GET /sse?dashboard=` | 400 JSON error indicating the dashboard ID is invalid |
| `GET /sse?dashboard=weather&dashboard=unknown` | 400 JSON error indicating the dashboard ID is invalid |
| `GET /sse?dashboard=FUEL` | 400 JSON error indicating the dashboard ID is invalid |

### REQ3: Node MUST no longer serve per-dashboard SSE routes

Delta: removed

Before: Node exposed a separate SSE route for each of the six dashboards.

Verified by: [AC3](#ac3-legacy-routes-return-http-404)

#### AC3: Legacy routes return HTTP 404

- GIVEN Node is running with usable telemetry
- WHEN a client requests any removed SSE route
- THEN Node returns HTTP 404

| Legacy requests with usable telemetry, sent separately | HTTP status for each |
| --- | --- |
| `GET /sse/h2h`, `GET /sse/weather`, `GET /sse/car`, `GET /sse/fuel`, `GET /sse/spotter`, `GET /sse/traffic` | 404 |

## Regression checks

### AC4: Shared subscriptions compute each requested dashboard once

- GIVEN live clients subscribe to overlapping dashboard selections
- WHEN one polling cycle runs with usable telemetry
- THEN Node computes exactly the union of requested dashboards, once each

| Active dashboard selections | Computations in one poll cycle |
| --- | --- |
| Connection A: `weather` and `fuel`; connection B: `weather` | One Weather computation, one Fuel computation, zero other dashboard computations |

### AC5: Polling stops when the last connection closes

- GIVEN a single client is receiving updates for multiple dashboards
- WHEN that client disconnects
- THEN Node starts no further telemetry polling cycles until a new subscription arrives

| Active connection | Client action | Polling after any current cycle ends |
| --- | --- | --- |
| One connection for `weather` and `fuel` | Close that connection | Zero new poll cycles while no clients are subscribed |

### AC6: Telemetry loss closes multiplexed streams

- GIVEN clients are receiving dashboard updates
- WHEN Node detects that iRacing is disconnected or no valid player car is available
- THEN all open SSE responses end without publishing further dashboard updates

| Active connections | Next telemetry state | Stream result |
| --- | --- | --- |
| A receives `weather` and `fuel`; B receives `car` | iRacing disconnects | Both streams end with no further dashboard events |
| One connection receives `weather` and `fuel` | iRacing is connected but reports player index `-1` | The stream ends with no further dashboard events |

### AC7: Telemetry loss clears tracking history

- GIVEN a multiplexed subscription is active and Node has recorded fuel, lap-time, and reference-lap history
- WHEN telemetry becomes unusable
- THEN Node clears all three histories

| Recorded history and active subscription | Next telemetry state | History after detection |
| --- | --- | --- |
| Fuel samples of 50 L and 48 L, player lap times of 90 s and 92 s, one reference lap; `weather` and `fuel` subscribed | iRacing reports player index `-1` | Zero fuel samples, no lap-time median, no reference lap |
