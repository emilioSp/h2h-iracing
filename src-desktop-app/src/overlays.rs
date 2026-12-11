// Opens, locks and positions only the native windows for the existing dashboards.
use crate::layout::{Layout, Overlay, Position};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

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
    let transparent = matches!(overlay, Overlay::Spotter | Overlay::Traffic);
    let mut builder = WebviewWindowBuilder::new(app, overlay.label(), WebviewUrl::External(url))
        .title(overlay.title())
        .inner_size(width, height)
        .decorations(false)
        .transparent(transparent)
        .shadow(!transparent)
        .resizable(false)
        .maximizable(false)
        .closable(false)
        .always_on_top(true)
        .focused(false)
        .accept_first_mouse(true)
        .visible(false)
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
    window.set_focusable(false)?;
    window.eval("document.documentElement?.removeAttribute('data-h2h-edit-layout')")
}

pub(crate) fn unlock_visible(app: &AppHandle) -> tauri::Result<()> {
    for overlay in Overlay::ALL {
        if let Some(window) = app.get_webview_window(overlay.label()) {
            window.set_focusable(true)?;
            window.set_ignore_cursor_events(false)?;
            window.eval("document.documentElement?.setAttribute('data-h2h-edit-layout', '')")?;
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
