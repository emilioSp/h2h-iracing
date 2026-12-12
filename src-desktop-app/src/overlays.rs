// Opens hidden dashboard windows and switches their content without losing their geometry.
use crate::layout::{Overlay, Placement, Position, Scale};
use tauri::{AppHandle, LogicalSize, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

fn open(
    app: &AppHandle,
    overlay: Overlay,
    placement: Placement,
    page: String,
    dashboard_url: tauri::Url,
) -> tauri::Result<WebviewWindow> {
    let (width, height) = overlay.scaled_size(placement.scale);
    let transparent = matches!(overlay, Overlay::Spotter | Overlay::Traffic);
    let mut builder = WebviewWindowBuilder::new(app, overlay.label(), WebviewUrl::App(page.into()))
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
        .on_navigation(move |url| {
            let mut page = url.clone();
            page.set_query(None);
            page == dashboard_url
        });
    if let Some(Position { x, y }) = placement.position {
        builder = builder.position(f64::from(x), f64::from(y));
    }

    let window = builder.build()?;
    window.set_zoom(placement.scale.factor())?;
    Ok(window)
}

pub(crate) fn display(
    app: &AppHandle,
    overlay: Overlay,
    placement: Placement,
    editing: bool,
) -> tauri::Result<()> {
    let window = app.get_webview_window(overlay.label());
    if !placement.enabled {
        return match window {
            Some(window) => window.destroy(),
            None => Ok(()),
        };
    }

    let path = format!("{}-dashboard/index.html", overlay.label());
    let origin = if tauri::is_dev() {
        app.config()
            .build
            .dev_url
            .as_ref()
            .expect("Vite dev URL")
            .as_str()
    } else if cfg!(windows) {
        "http://tauri.localhost/"
    } else {
        "tauri://localhost/"
    };
    let dashboard_url = format!("{origin}{path}")
        .parse::<tauri::Url>()
        .expect("dashboard URL");
    let query = editing.then_some("mock=1");

    let window = if let Some(window) = window {
        let mut url = dashboard_url;
        url.set_query(query);
        if window.url()? == url {
            return Ok(());
        }
        window.hide()?;
        window.navigate(url)?;
        window
    } else {
        let page = if editing {
            format!("{path}?mock=1")
        } else {
            path
        };
        open(app, overlay, placement, page, dashboard_url)?
    };
    window.set_focusable(editing)?;
    window.set_ignore_cursor_events(!editing)
}

pub(crate) fn resize(window: &WebviewWindow, overlay: Overlay, scale: Scale) -> tauri::Result<()> {
    let (width, height) = overlay.scaled_size(scale);
    window.set_size(LogicalSize::new(width, height))?;
    window.set_zoom(scale.factor())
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
