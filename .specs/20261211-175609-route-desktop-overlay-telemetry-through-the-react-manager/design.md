# 20261211-175609-route-desktop-overlay-telemetry-through-the-react-manager: Route desktop overlay telemetry through the React manager

## Decisions

- The React manager owns the shared `EventSource`. The native host supplies the actual Node loopback port once listening is confirmed; Rust does not consume SSE. See [REQ1](spec.md#req1-the-react-manager-must-maintain-at-most-one-live-sse-connection-for-exactly-the-enabled-overlays).
- The manager unwraps the existing `{ data }` SSE envelope and forwards the payload through Tauri to the window with the matching dashboard label. It sends null to report telemetry loss. The overlays keep their existing preview and visibility logic. See [REQ2](spec.md#req2-desktop-overlays-must-receive-live-telemetry-only-through-targeted-tauri-events-from-the-manager) and [REQ3](spec.md#req3-the-manager-must-notify-the-subscribed-overlays-when-the-live-stream-fails).

## Contracts and limits

- Keep the existing [named-event SSE contract](../../tauri_architecture.md#sse-payload-example). Allow the desktop manager's development and packaged origins to read `/sse` via CORS without granting arbitrary origins cross-origin access.
- Grant Tauri event sending to the manager and listening and cleanup to the overlay windows. Events are not replayed; a window that misses its first update receives the next one.
- Overlay pages and previews remain Node-hosted for this task. No changes to native Node startup or restart policy are included.
