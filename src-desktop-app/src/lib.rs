// Connects manager commands to the layout file and the native windows.
mod layout;
mod overlays;
mod server;

use crate::layout::{Layout, LayoutFile, Overlay, Scale};
use crate::server::Server;
use serde::Serialize;
use std::collections::BTreeMap;
use std::sync::Mutex;
use tauri::{
    AppHandle, Manager, RunEvent, State, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

const MANAGER_WINDOW: &str = "manager";

struct Desktop {
    port: Option<u16>,
    layout: LayoutFile,
    draft: Option<Layout>,
}

#[derive(Serialize)]
struct OverlayView {
    enabled: bool,
    editable: bool,
    scale: Scale,
}

#[derive(Serialize)]
struct ManagerView {
    port: Option<u16>,
    overlays: BTreeMap<&'static str, OverlayView>,
    editing: bool,
    scale_range: (u8, u8),
}

impl Desktop {
    fn view(&self) -> ManagerView {
        ManagerView {
            port: self.port,
            overlays: Overlay::ALL
                .into_iter()
                .map(|overlay| {
                    let saved = self.layout.saved.placement(overlay);
                    let draft = self.draft.as_ref().map(|layout| layout.placement(overlay));
                    (
                        overlay.label(),
                        OverlayView {
                            enabled: saved.enabled,
                            editable: draft.is_some_and(|placement| placement.enabled),
                            scale: draft.unwrap_or(saved).scale,
                        },
                    )
                })
                .collect(),
            editing: self.draft.is_some(),
            scale_range: (Scale::MIN_PERCENT, Scale::MAX_PERCENT),
        }
    }

    fn display_overlay(&self, app: &AppHandle, overlay: Overlay) -> tauri::Result<()> {
        let Some(port) = self.port else { return Ok(()) };
        let layout = self.draft.as_ref().unwrap_or(&self.layout.saved);
        crate::overlays::display(
            app,
            port,
            overlay,
            *layout.placement(overlay),
            self.draft.is_some(),
        )
    }

    fn display_overlays(&self, app: &AppHandle) -> tauri::Result<()> {
        for overlay in Overlay::ALL {
            self.display_overlay(app, overlay)?;
        }
        Ok(())
    }
}

type DesktopState<'a> = State<'a, Mutex<Desktop>>;

// Keep manager commands off the main thread: opening a window there can deadlock on Windows.
#[tauri::command(async)]
fn get_manager(state: DesktopState<'_>) -> ManagerView {
    state.lock().expect("desktop state").view()
}

#[tauri::command(async)]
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
    if desktop.draft.is_none() {
        desktop
            .display_overlay(&app, overlay)
            .map_err(|error| error.to_string())?;
    }
    Ok(desktop.view())
}

#[tauri::command(async)]
fn edit_layout(app: AppHandle, state: DesktopState<'_>) -> Result<ManagerView, String> {
    let mut desktop = state.lock().expect("desktop state");
    if desktop.draft.is_none() && desktop.layout.saved.has_enabled_overlays() {
        desktop.draft = Some(desktop.layout.saved);
        desktop
            .display_overlays(&app)
            .map_err(|error| error.to_string())?;
    }
    Ok(desktop.view())
}

#[tauri::command(async)]
fn preview_overlay_scale(
    app: AppHandle,
    state: DesktopState<'_>,
    overlay: Overlay,
    scale: Scale,
) -> Result<(), String> {
    let mut desktop = state.lock().expect("desktop state");
    let draft = desktop.draft.as_mut().ok_or("Layout is not being edited")?;
    let window = app
        .get_webview_window(overlay.label())
        .filter(|_| draft.placement(overlay).enabled)
        .ok_or("Overlay is not visible in Edit Layout")?;
    crate::overlays::resize(&window, overlay, scale).map_err(|error| error.to_string())?;
    draft.placement_mut(overlay).scale = scale;
    Ok(())
}

#[tauri::command(async)]
fn save_layout(app: AppHandle, state: DesktopState<'_>) -> Result<ManagerView, String> {
    let mut desktop = state.lock().expect("desktop state");
    if let Some(draft) = desktop.draft {
        let positions = crate::overlays::positions(&app).map_err(|error| error.to_string())?;
        desktop
            .layout
            .save_geometry(positions, draft)
            .map_err(|error| error.to_string())?;
        desktop.draft = None;
        desktop
            .display_overlays(&app)
            .map_err(|error| error.to_string())?;
    }
    Ok(desktop.view())
}

#[tauri::command(async)]
fn set_overlay_visibility(
    window: WebviewWindow,
    state: DesktopState<'_>,
    has_data: bool,
) -> Result<(), String> {
    let desktop = state.lock().expect("desktop state");
    let layout = desktop.draft.as_ref().unwrap_or(&desktop.layout.saved);
    let enabled = Overlay::ALL
        .into_iter()
        .any(|overlay| overlay.label() == window.label() && layout.placement(overlay).enabled);
    if !enabled {
        return Ok(());
    }
    let result = if has_data {
        window.show()
    } else {
        window.hide()
    };
    result.map_err(|error| error.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let layout = LayoutFile::beside_executable()?;
            let server = Server::start()?;
            let desktop = Desktop {
                port: server.port,
                layout,
                draft: None,
            };
            app.manage(Mutex::new(desktop));
            app.manage(Mutex::new(server));

            // The manager requests state as soon as its page loads.
            let manager = app
                .config()
                .app
                .windows
                .iter()
                .find(|window| window.label == MANAGER_WINDOW)
                .expect("manager window config");
            WebviewWindowBuilder::from_config(app.handle(), manager)?.build()?;

            let app = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let state = app.state::<Mutex<Desktop>>();
                let desktop = state.lock().expect("desktop state");
                if let Err(error) = desktop.display_overlays(&app) {
                    eprintln!("Could not open saved overlays: {error}");
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_manager,
            set_overlay_enabled,
            edit_layout,
            preview_overlay_scale,
            save_layout,
            set_overlay_visibility
        ])
        .on_window_event(|window, event| {
            if window.label() == MANAGER_WINDOW
                && matches!(event, WindowEvent::CloseRequested { .. })
            {
                window.app_handle().exit(0);
            }
        })
        .build(tauri::generate_context!())
        .expect("start desktop app")
        .run(|app, event| {
            if matches!(event, RunEvent::Exit) {
                app.state::<Mutex<Server>>()
                    .lock()
                    .expect("desktop server")
                    .stop();
            }
        });
}
