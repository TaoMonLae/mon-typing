use std::{fs, io, path::PathBuf};
use tauri::{AppHandle, Manager};

fn state_file(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app.path().app_data_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    Ok(folder.join("progress.json"))
}

#[tauri::command]
pub fn load_state(app: AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(state_file(&app)?) {
        Ok(contents) => Ok(Some(contents)),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
pub fn save_state(app: AppHandle, contents: String) -> Result<(), String> {
    let file = state_file(&app)?;
    let draft = file.with_extension("json.tmp");
    fs::write(&draft, contents).map_err(|error| error.to_string())?;
    fs::rename(draft, file).map_err(|error| error.to_string())
}
