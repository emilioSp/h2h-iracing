// Restricts the layout commands to the manager capability.
fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "get_manager",
            "get_telemetry_reader_port",
            "set_overlay_enabled",
            "edit_layout",
            "preview_overlay_scale",
            "save_layout",
            "set_overlays_hidden",
            "set_overlay_visibility",
        ]),
    ))
    .expect("build Tauri app metadata");
}
