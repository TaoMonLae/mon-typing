use std::fs;
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder};

const LARGEST_FILE: u64 = 5_000_000;

fn progress_dialog(app: &AppHandle) -> FileDialogBuilder<tauri::Wry> {
    app.dialog().file().add_filter("Mon Typing", &["json"])
}

#[tauri::command]
pub async fn save_progress_file(
    app: AppHandle,
    name: String,
    contents: String,
) -> Result<bool, String> {
    let Some(chosen) = progress_dialog(&app)
        .set_file_name(name)
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = chosen.into_path().map_err(|error| error.to_string())?;
    fs::write(path, contents).map_err(|error| error.to_string())?;
    Ok(true)
}

#[tauri::command]
pub async fn open_progress_file(app: AppHandle) -> Result<Option<String>, String> {
    let Some(chosen) = progress_dialog(&app).blocking_pick_file() else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(|error| error.to_string())?;
    let size = fs::metadata(&path)
        .map_err(|error| error.to_string())?
        .len();
    if size > LARGEST_FILE {
        return Err("The file is too large".into());
    }
    fs::read_to_string(path)
        .map(Some)
        .map_err(|error| error.to_string())
}
