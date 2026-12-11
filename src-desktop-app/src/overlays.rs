// Opens, locks and positions only the native windows for the existing dashboards.
use crate::layout::{Layout, Overlay, Position};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

// The dashboard itself stays unchanged. A drag surface is reachable only
// when the native window is accepting mouse events in edit mode. Tauri's IPC
// can report only the loopback origin, so the drag capability also matches `/`.
const DRAG_SURFACE: &str = r#"
    document.addEventListener('DOMContentLoaded', () => {
        const surface = document.createElement('div');
        surface.setAttribute('data-tauri-drag-region', '');
        surface.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:move';
        document.body.append(surface);
    }, { once: true });
"#;

fn open(
    app: &AppHandle,
    port: u16,
    overlay: Overlay,
    position: Option<Position>,
) -> tauri::Result<()> {
    let url = format!("http://127.0.0.1:{port}/{}", overlay.page_path())
        .parse::<tauri::Url>()
        .expect("valid loopback dashboard URL");
    let dashboard_url = url.clone();
    let (width, height) = overlay.size();
    let mut builder = WebviewWindowBuilder::new(app, overlay.label(), WebviewUrl::External(url))
        .title(overlay.title())
        .inner_size(width, height)
        .decorations(false)
        .resizable(false)
        .maximizable(false)
        .closable(false)
        .always_on_top(true)
        .focused(false)
        .accept_first_mouse(true)
        .visible(false)
        .initialization_script(DRAG_SURFACE)
        .on_navigation(move |url| url == &dashboard_url);
    if let Some(Position { x, y }) = position {
        builder = builder.position(f64::from(x), f64::from(y));
    }

    let window = builder.build()?;
    if let Err(error) = lock(&window).and_then(|()| window.show()) {
        let _ = window.destroy();
        return Err(error);
    }
    Ok(())
}

pub(crate) fn display(app: &AppHandle, port: Option<u16>, layout: Layout) -> tauri::Result<()> {
    let Some(port) = port else { return Ok(()) };
    for overlay in Overlay::ALL {
        let placement = layout.placement(overlay);
        match (app.get_webview_window(overlay.label()), placement.enabled) {
            (Some(window), true) => lock(&window)?,
            (Some(window), false) => window.destroy()?,
            (None, true) => open(app, port, overlay, placement.position)?,
            (None, false) => {}
        }
    }
    Ok(())
}

fn lock(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_ignore_cursor_events(true)?;
    window.set_focusable(false)
}

pub(crate) fn unlock_visible(app: &AppHandle) -> tauri::Result<()> {
    for overlay in Overlay::ALL {
        if let Some(window) = app.get_webview_window(overlay.label()) {
            window.set_focusable(true)?;
            window.set_ignore_cursor_events(false)?;
        }
    }
    Ok(())
}

pub(crate) fn positions(app: &AppHandle) -> tauri::Result<Vec<(Overlay, Position)>> {
    Overlay::ALL
        .into_iter()
        .filter_map(|overlay| {
            app.get_webview_window(overlay.label())
                .map(|window| (overlay, window))
        })
        .map(|(overlay, window)| {
            let position = window
                .outer_position()?
                .to_logical::<i32>(window.scale_factor()?);
            Ok((
                overlay,
                Position {
                    x: position.x,
                    y: position.y,
                },
            ))
        })
        .collect()
}
