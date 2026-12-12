# Tech Stack

H2H runs on Windows. The desktop app and browser overlays share the same React dashboards and local telemetry server. OBS and SimHub are optional.

## Desktop application

| Technology                   | Role                                                                    |
| ---------------------------- | ----------------------------------------------------------------------- |
| Tauri v2                     | Hosts the overlay manager and transparent overlay windows.              |
| Rust                         | Manages native windows, saved layouts and the telemetry server process. |
| Microsoft Edge WebView2      | Renders the desktop interface on Windows.                               |
| Tauri global shortcut plugin | Lets the driver hide or show overlays while iRacing has focus.          |

## Frontend

| Technology           | Role                                                                              |
| -------------------- | --------------------------------------------------------------------------------- |
| TypeScript and React | Power the overlay manager and all six dashboards.                                 |
| Tailwind CSS         | Styles the manager and dashboards.                                                |
| Lucide React         | Provides interface icons.                                                         |
| Vite                 | Serves the interface during development and builds the desktop and browser pages. |

## Telemetry backend

| Technology                   | Role                                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| Node.js and TypeScript       | Run the local server that processes telemetry and calculates dashboard values.                       |
| `@emiliosp/node-iracing-sdk` | Reads live iRacing data on Windows or recorded telemetry for development without the simulator.      |
| Hono and `@hono/node-server` | Serve browser overlays and stream telemetry over local HTTP.                                         |
| Zod                          | Defines dashboard data schemas and validates configuration, subscription requests and test fixtures. |

## Communication

| Technology               | Role                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| Server-Sent Events (SSE) | Stream live updates to the desktop manager and standalone browser overlays.                             |
| Tauri IPC commands       | Let the React manager request changes to native windows and layouts.                                    |
| Tauri events             | Notify the manager of reader status and shortcuts, and deliver telemetry to individual desktop windows. |
| Local HTTP               | Makes overlay pages available to browsers, OBS and SimHub on the same PC.                               |

## Testing and code quality

| Technology              | Role                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| Vitest and V8 coverage  | Test telemetry calculations and server behavior against recorded scenarios and enforce coverage thresholds. |
| Playwright and Chromium | Exercise the manager, overlay pages and website in a browser.                                               |
| Rust test framework     | Tests native desktop logic, including layout persistence.                                                   |
| TypeScript compiler     | Checks application types in strict mode.                                                                    |
| Oxfmt and Oxlint        | Format code and check for errors and convention violations.                                                 |

## Build and distribution

| Technology               | Role                                                       |
| ------------------------ | ---------------------------------------------------------- |
| npm and Cargo            | Manage JavaScript and Rust dependencies and build tasks.   |
| Tauri CLI                | Builds the desktop app with the bundled interface.         |
| cargo-xwin, LLVM and LLD | Cross-compile the Windows x64 executable on macOS.         |
| GitHub Actions           | Runs pull request checks on macOS and deploys the website. |

The Windows ZIP includes the desktop executable, Node.js runtime, telemetry server and browser overlays. Drivers do not need to install Node.js separately.

## Project website

Eleventy builds the static site, Tailwind CSS styles it and GitHub Pages hosts it.
