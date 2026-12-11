# Desktop overlay visibility and Edit Layout previews: design

## Decisions

- Keep one Node process. Do not switch its data mode when entering or leaving Edit Layout. Normal dashboard streams continue to use iRacing on Windows or the configured development dump on macOS.
- Generate a fixed JSON payload for each dashboard in advance using the existing development dump path. Keep the six JSON files with the dashboard assets and ship them in the desktop package; do not ship the binary dump for this feature.
- Use `?mock=1` on the dashboard page to select the preview. React loads the corresponding static JSON once, without SSE, IRSDK access or runtime computation in the services. Node serves the file through its existing static file handling. Fuel preview values do not require a complete consumption history.
- Tauri owns the editor mode and desktop window visibility; React selects the data source. Normal desktop visibility depends on usable data from the dashboard's stream, not the server's `DATA_MODE`. See [normal mode](spec.md#normal-mode) and [Edit Layout](spec.md#edit-layout).
- Use the same SSE retry delay in all dashboard hosts, with no host-specific branch. Preview pages do not open an SSE stream. See [REQ4](spec.md#req4-the-six-dashboards-must-retry-disconnected-sse-streams-after-five-seconds).
