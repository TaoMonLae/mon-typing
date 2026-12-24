mod files;
mod menu;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            files::open_progress_file,
            files::save_progress_file,
            storage::load_state,
            storage::save_state,
            storage::set_state_aside,
            menu::set_menu
        ])
        .on_menu_event(menu::forward)
        .run(tauri::generate_context!())
        .expect("Mon Typing could not start");
}
