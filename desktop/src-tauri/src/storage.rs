use std::{
    fs,
    io::{self, Write},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

fn state_file(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app.path().app_data_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    Ok(folder.join("progress.json"))
}

fn write_durably(file: &Path, contents: &str) -> io::Result<()> {
    let draft = file.with_extension("json.tmp");
    let mut output = fs::File::create(&draft)?;
    output.write_all(contents.as_bytes())?;
    output.sync_all()?;
    fs::rename(draft, file)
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
    write_durably(&state_file(&app)?, &contents).map_err(|error| error.to_string())
}

#[tauri::command]
pub fn set_state_aside(app: AppHandle) -> Result<(), String> {
    let file = state_file(&app)?;
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_secs());
    let kept = file.with_file_name(format!("progress-damaged-{seconds}.json"));
    fs::rename(file, kept).map_err(|error| error.to_string())
}
