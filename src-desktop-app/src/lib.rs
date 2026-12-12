// Connects manager commands to the layout file and the native windows.
mod layout;
mod overlays;
mod server;

use crate::layout::{Layout, LayoutFile, Opacity, Overlay, Scale};
use crate::server::Server;
use serde::Serialize;
use std::collections::BTreeMap;
use std::sync::Mutex;
use tauri::{
    AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

const MANAGER_WINDOW: &str = "manager";
const TELEMETRY_READER_PORT_EVENT: &str = "telemetry-reader-port";
// The manager asks to toggle the global hide switch when this arrives.
const TOGGLE_OVERLAYS_EVENT: &str = "toggle-overlays";

struct Desktop {
    port: Option<u16>,
    layout: LayoutFile,
    draft: Option<Layout>,
    hidden: bool,
}

#[derive(Serialize)]
struct OverlayView {
    enabled: bool,
    editable: bool,
    scale: Scale,
    opacity: Opacity,
}

#[derive(Serialize)]
struct ManagerView {
    overlays: BTreeMap<&'static str, OverlayView>,
    editing: bool,
    hidden: bool,
    scale_range: (u8, u8),
}

impl Desktop {
    fn view(&self) -> ManagerView {
        ManagerView {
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
                            opacity: draft.unwrap_or(saved).opacity,
                        },
                    )
                })
                .collect(),
            editing: self.draft.is_some(),
            hidden: self.hidden,
            scale_range: (Scale::MIN_PERCENT, Scale::MAX_PERCENT),
        }
    }

    fn display_overlay(&self, app: &AppHandle, overlay: Overlay) -> tauri::Result<()> {
        let layout = self.draft.as_ref().unwrap_or(&self.layout.saved);
        crate::overlays::display(
            app,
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
fn get_telemetry_reader_port(state: DesktopState<'_>) -> Option<u16> {
    state.lock().expect("desktop state").port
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
fn preview_overlay(
    app: AppHandle,
    state: DesktopState<'_>,
    overlay: Overlay,
    scale: Scale,
    opacity: Opacity,
) -> Result<(), String> {
    let mut desktop = state.lock().expect("desktop state");
    let draft = desktop.draft.as_mut().ok_or("Layout is not being edited")?;
    let window = app
        .get_webview_window(overlay.label())
        .filter(|_| draft.placement(overlay).enabled)
        .ok_or("Overlay is not visible in Edit Layout")?;
    let placement = draft.placement_mut(overlay);
    if scale != placement.scale {
        crate::overlays::resize(&window, overlay, scale).map_err(|error| error.to_string())?;
        placement.scale = scale;
    }
    if opacity != placement.opacity {
        crate::overlays::set_opacity(&window, opacity).map_err(|error| error.to_string())?;
        placement.opacity = opacity;
    }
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
fn set_overlays_hidden(
    app: AppHandle,
    state: DesktopState<'_>,
    hidden: bool,
) -> Result<ManagerView, String> {
    let mut desktop = state.lock().expect("desktop state");
    desktop.hidden = hidden;
    if hidden {
        for overlay in Overlay::ALL {
            if let Some(window) = app.get_webview_window(overlay.label()) {
                window.hide().map_err(|error| error.to_string())?;
            }
        }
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
    let visible =
        has_data && !desktop.hidden && (desktop.draft.is_some() || desktop.port.is_some());
    let result = if visible {
        window.show()
    } else {
        window.hide()
    };
    result.map_err(|error| error.to_string())
}

fn report_reader_port(app: &AppHandle, port: Option<u16>) {
    let mut desktop = app
        .state::<Mutex<Desktop>>()
        .inner()
        .lock()
        .expect("desktop state");
    desktop.port = port;
    if port.is_none() && desktop.draft.is_none() {
        for overlay in Overlay::ALL {
            if let Some(window) = app.get_webview_window(overlay.label())
                && let Err(error) = window.hide()
            {
                eprintln!("Could not hide {}: {error}", overlay.label());
            }
        }
    }
    if let Err(error) = app.emit_to(MANAGER_WINDOW, TELEMETRY_READER_PORT_EVENT, port) {
        eprintln!("Could not report telemetry reader status: {error}");
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let layout = LayoutFile::beside_executable()?;
            let desktop = Desktop {
                port: None,
                layout,
                draft: None,
                hidden: false,
            };
            app.manage(Mutex::new(desktop));
            app.manage(Mutex::new(Server::default()));

            // The manager requests state as soon as its page loads.
            let manager = app
                .config()
                .app
                .windows
                .iter()
                .find(|window| window.label == MANAGER_WINDOW)
                .expect("manager window config");
            WebviewWindowBuilder::from_config(app.handle(), manager)?.build()?;

            // A physical Ctrl works on both macOS and Windows; holding the keys must not repeat
            // the toggle, so only the press event is reported.
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL), Code::Space);
            if let Err(error) = app.global_shortcut().on_shortcut(shortcut, |app, _, event| {
                if event.state() == ShortcutState::Pressed
                    && let Err(error) = app.emit_to(MANAGER_WINDOW, TOGGLE_OVERLAYS_EVENT, ())
                {
                    eprintln!("Could not report the overlay shortcut: {error}");
                }
            }) {
                eprintln!("Could not register the overlay shortcut: {error}");
            }

            let reader_app = app.handle().clone();
            std::thread::spawn(move || {
                Server::monitor(&reader_app.state::<Mutex<Server>>(), |port| {
                    report_reader_port(&reader_app, port);
                });
            });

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
            get_telemetry_reader_port,
            set_overlay_enabled,
            edit_layout,
            preview_overlay,
            save_layout,
            set_overlays_hidden,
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
