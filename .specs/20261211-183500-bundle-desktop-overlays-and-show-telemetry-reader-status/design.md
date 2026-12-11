# Desktop overlays and telemetry reader status: design

## Decisions

- Tauri bundles the manager and the six existing overlay builds, including styles and preview data. Each overlay opens its own local page with permissions scoped to the corresponding window. Node does not serve frontend files. See [REQ2](spec.md#req2-tauri-must-load-each-overlay-from-its-own-bundled-page) and [REQ3](spec.md#req3-node-must-not-serve-frontend-assets).
- Rust owns the Node child process and reports readiness and exit to the manager without blocking the UI. Readiness belongs to the child Tauri launched, not merely to any listener on the port. See [REQ1](spec.md#req1-tauri-must-open-the-manager-without-waiting-for-the-telemetry-reader) and [REQ4](spec.md#req4-the-manager-must-show-the-telemetry-reader-status-reported-by-rust).
- The manager still owns the single EventSource and relays telemetry to the overlay windows. Rust does not use SSE to infer whether Node is running. See [REQ5](spec.md#req5-the-manager-must-subscribe-to-live-telemetry-only-while-the-reader-is-ready).
