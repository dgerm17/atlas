//! Atlas desktop host.
//!
//! The Rust side stays thin on purpose: it owns the window, the plugin set,
//! and the IPC surface that the engineering crates are exposed through. All
//! vehicle-dynamics work lives in `atlas-core` / `atlas-elastic` /
//! `atlas-solve` so it can be tested and benchmarked without a webview.

mod commands;

use tauri::Manager;

/// Bring the existing window forward. Wired to `single-instance` so launching
/// Atlas a second time focuses the running copy instead of starting a rival
/// process that would fight over the same workspace files.
fn focus_main(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            focus_main(app);
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            commands::app_info,
            commands::sweep_preview,
            commands::ride_roll,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Atlas");
}
