use bof3_ipc::{Query, Reply};
use std::path::Path;

#[tauri::command]
fn read_catalog(window: tauri::WebviewWindow, request: Query) -> Result<Reply, &'static str> {
    if window.label() != "main" {
        return Err("forbidden");
    }
    let reply = bof3_ipc::query(Path::new("/data"), request)?;
    #[cfg(feature = "smoke")]
    eprintln!("Tauri read_catalog succeeded");
    Ok(reply)
}

#[cfg(feature = "smoke")]
#[tauri::command]
fn verified(app: tauri::AppHandle, targets: usize, functions: usize) {
    eprintln!("Vue verified {targets} targets and {functions} functions");
    app.exit(if targets > 0 && functions > 0 { 0 } else { 1 });
}

fn main() {
    let app = tauri::Builder::default();
    #[cfg(feature = "smoke")]
    let app = app.invoke_handler(tauri::generate_handler![read_catalog, verified]);
    #[cfg(not(feature = "smoke"))]
    let app = app.invoke_handler(tauri::generate_handler![read_catalog]);
    app.run(tauri::generate_context!())
        .expect("BOF3 desktop runtime failed");
}
