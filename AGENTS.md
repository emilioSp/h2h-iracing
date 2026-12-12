# AGENTS.md

## Project overview

H2H is a Windows desktop app for iRacing with six live overlays. Tauri hosts the manager and overlay windows. A local Node.js process reads telemetry through
`@emiliosp/node-iracing-sdk`. Browsers, OBS and SimHub can also load individual overlays from that process. macOS is for development with recorded telemetry.

## Project constitution

- At session start, read `CHANGELOG.md`, `docs/roadmap/README.md` and `docs/adr/README.md`. Read individual records when relevant.
- See `docs/MISSION.md` for scope, `docs/TECH_STACK.md` for technologies and `docs/architecture.md` for component interactions.
- When work covers an existing roadmap item, update the item and its index. Keep IDs stable, link the relevant spec when available, and record completion only after owner
  acceptance. Roadmap items are not permission to implement.
- Record significant architectural decisions in `docs/adr/` and keep the index in sync. Keep one decision per file and link superseded records to their replacements.
- Roadmap items use only `Objective` and `Completed When`. ADRs use only `Context`, `Decision`, optional `Alternatives considered` and `Consequences`. Keep status in
  front matter.
- Use bullet points in ADRs where they improve readability.

## Architecture

- Tauri owns the Node child process, native windows, global shortcut and layout persistence. The manager and layout editor must work without the reader or iRacing.
- The React manager shares one SSE connection across enabled desktop overlays and forwards updates through targeted Tauri events. Hiding windows keeps subscriptions
  active. Editing the layout replaces live data with bundled previews.
- Keep layout previews separate from the saved layout in `overlay-layout.json` beside the executable.
- Browser overlays use their own telemetry connections. Verify both delivery paths when changing shared overlay behavior.

## Repository structure

- `src-desktop-app/src/`: Rust host, window management, layout and telemetry reader lifecycle.
- `src/overlay-manager/`: React manager, layout controls and desktop telemetry subscriptions.
- `src/*-dashboard/`: Car, H2H, Weather, Fuel, Spotter and Traffic pages.
- `src/common/` and `src/schema/`: shared components, hooks, constants, utilities and telemetry schemas.
- `src/server/`: Hono app, polling loop and broadcaster. Routers validate requests, dashboards coordinate updates, services compute values and repositories own SDK access
  and session state.
- `examples/`: monitoring CLIs and memory dump inspection.
- `tests/fixtures/` and `tests/e2e/`: SDK scenarios and Playwright browser tests.
- `scripts/package.ts`: Windows distribution. `site/`: Eleventy website.

## Development

### Prerequisites

Use the Node.js version in `.nvmrc` and npm. Desktop development on macOS also needs Rust/Cargo and Xcode Command Line Tools. Browser tests need Playwright Chromium. Ask
before installing dependencies or tools. With approval, use `npm ci` and `npx playwright install chromium` for initial setup.

### Environment

The server and monitoring CLIs validate all five settings in the root `.env`. Example for a local recording:

```dotenv
DATA_MODE=mock
DUMP_FILE_PATH=/absolute/path/to/recording.bin
POLL_INTERVAL_MS=100
PORT=3000
LOG_LEVEL=info
```

- `DATA_MODE`: `mock` reads the specified dump; `live` requires iRacing on Windows. Keep `DUMP_FILE_PATH=` present even in live mode.
- `POLL_INTERVAL_MS` and `PORT` must be positive integers. Choose an unused port.
- `LOG_LEVEL`: `debug` or `info`.

### Local commands

- `npm run desktop:dev` starts Vite, Tauri and the managed reader. On macOS the reader forces mock mode. Do not start a second server on the same port.
- `npm run server:start:dev` runs the standalone reader in mock mode with watch enabled. `npm run server:start` uses the configured mode.
- `npm run desktop:frontend:build` builds the pages in `dist/desktop/` for standalone browser testing. Rebuild after UI changes.
- `npm run cli:start:dev` and `npm run cli:fuel:dev` monitor a dump in the terminal. Omit `:dev` to use the configured mode.

### Windows build

- `npm run desktop:build:windows` cross-compiles the x64 executable on macOS using cargo-xwin and Homebrew LLVM and LLD.
- `npm run package` builds the Windows ZIP. It reinstalls dependencies, may download Node, replaces build output and previous release ZIPs, and copies the root `.env`
  into the archive. Get approval first and check the file for private settings before packaging.

## Coding conventions

- Preserve the existing SSE success and HTTP error envelopes.
- Use console logging with the configured log level.

## Testing

- Prefer integration tests for feature flows. Reserve unit tests for complex pure functions and algorithms.
- Tests select `IRSDKMock` with `NODE_ENV=test`.
  - Never use `DATA_MODE` to select test scenarios.
  - Disconnected fixtures must never connect to live iRacing or a dump.
- Reuse existing telemetry fixtures when they contain the required data.
- Do not hide different scenarios in telemetry frame indexes.
- When removing tests, compare coverage before and after removal. Remove fixtures that are no longer used.

### Verification

Run `npm run check` when finishing a coding task. It runs type checking, formatting, linting and all test suites. Formatting and linting can modify files; review the diff
afterwards.

- `npm run typecheck` and `npm run lint`: TypeScript and Oxlint.
- `npm test`: full Vitest suite with coverage. A single test file can pass while global coverage fails.
- `npm run test:e2e`: Playwright browser regressions.
- `npm run test:desktop-app`: build the frontend and run Rust tests. This does not exercise live iRacing on Windows.

## Documentation workflow

Before committing a feature, check which documents need updates:

- `README.md` is for drivers. Update it for changes to installation, overlay features, controls, integrations or troubleshooting.
- Keep development setup, environment variables, repository structure, build commands and test instructions in `AGENTS.md`, not the README.
- Update the diagram and responsibilities in `docs/architecture.md` when components or their interactions change.
- For new dashboards or calculations, create a human-readable feature guide in `docs/`. Update the existing guide when behavior changes. Link user-facing guides from the
  README.
- Write the README and documents under `docs/` for humans. Explain what happens and why, not implementation details or agent instructions.
