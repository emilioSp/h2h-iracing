// Connects manager commands to the layout file and the native windows.
mod layout;
mod overlays;
mod server;

use crate::layout::{LayoutFile, Overlay};
use crate::server::Server;
use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, RunEvent, State, WindowEvent};

struct Desktop {
    server: Server,
    layout: LayoutFile,
    editing: bool,
}

#[derive(Serialize)]
struct ManagerView {
    car: bool,
    h2h: bool,
    editing: bool,
}

impl Desktop {
    fn view(&self) -> ManagerView {
        ManagerView {
            car: self.layout.saved.car.enabled,
            h2h: self.layout.saved.h2h.enabled,
            editing: self.editing,
        }
    }

    fn display_saved(&self, app: &AppHandle) -> tauri::Result<()> {
        crate::overlays::display(app, self.server.port, self.layout.saved)
    }
}

type DesktopState<'a> = State<'a, Mutex<Desktop>>;

#[tauri::command]
fn get_manager(state: DesktopState<'_>) -> ManagerView {
    state.lock().expect("desktop state").view()
}

#[tauri::command]
fn set_overlay_enabled(
    app: AppHandle,
    state: DesktopState<'_>,
    overlay: Overlay,
    enabled: bool,
) -> Result<ManagerView, String> {
    let mut desktop = state.lock().expect("desktop state");
    desktop
        .layout
        .set_enabled(overlay, enabled)
        .map_err(|error| error.to_string())?;
    if !desktop.editing {
        desktop
            .display_saved(&app)
            .map_err(|error| error.to_string())?;
    }
    Ok(desktop.view())
}

#[tauri::command]
fn edit_layout(app: AppHandle, state: DesktopState<'_>) -> Result<ManagerView, String> {
    let mut desktop = state.lock().expect("desktop state");
    if desktop.layout.saved.car.enabled || desktop.layout.saved.h2h.enabled {
        crate::overlays::unlock_visible(&app).map_err(|error| error.to_string())?;
        desktop.editing = true;
    }
    Ok(desktop.view())
}

#[tauri::command]
fn save_layout(app: AppHandle, state: DesktopState<'_>) -> Result<ManagerView, String> {
    let mut desktop = state.lock().expect("desktop state");
    if desktop.editing {
        let positions = crate::overlays::positions(&app).map_err(|error| error.to_string())?;
        desktop
            .layout
            .save_positions(positions)
            .map_err(|error| error.to_string())?;
        desktop
            .display_saved(&app)
            .map_err(|error| error.to_string())?;
        desktop.editing = false;
    }
    Ok(desktop.view())
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let layout = LayoutFile::beside_executable()?;
            let server = Server::start()?;
            let desktop = Desktop {
                server,
                layout,
                editing: false,
            };
            desktop.display_saved(app.handle())?;
            app.manage(Mutex::new(desktop));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_manager,
            set_overlay_enabled,
            edit_layout,
            save_layout
        ])
        .on_window_event(|window, event| {
            if window.label() == "manager" && matches!(event, WindowEvent::CloseRequested { .. }) {
                window.app_handle().exit(0);
            }
        })
        .build(tauri::generate_context!())
        .expect("start desktop app")
        .run(|app, event| {
            if matches!(event, RunEvent::Exit) {
                app.state::<Mutex<Desktop>>()
                    .lock()
                    .expect("desktop state")
                    .server
                    .stop();
            }
        });
}
