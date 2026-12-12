// Starts the native desktop app.
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

fn main() {
    h2h_iracing_app::run();
}
