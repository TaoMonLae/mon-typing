use serde::Deserialize;
use tauri::{
    menu::{AboutMetadataBuilder, Menu, MenuBuilder, MenuEvent, MenuItemBuilder, SubmenuBuilder},
    AppHandle, Emitter, Manager, Wry,
};

const QUIT: &str = "quit";
const FULL_SCREEN: &str = "full-screen";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Labels {
    app: String,
    about: String,
    settings: String,
    hide: String,
    quit: String,
    go: String,
    course: String,
    my_keys: String,
    timed_test: String,
    window: String,
    minimise: String,
    full_screen: String,
}

fn build(app: &AppHandle, labels: &Labels) -> tauri::Result<Menu<Wry>> {
    let settings = MenuItemBuilder::with_id("settings", &labels.settings)
        .accelerator("CmdOrCtrl+,")
        .build(app)?;
    let course = MenuItemBuilder::with_id("home", &labels.course)
        .accelerator("CmdOrCtrl+1")
        .build(app)?;
    let my_keys = MenuItemBuilder::with_id("keys", &labels.my_keys)
        .accelerator("CmdOrCtrl+2")
        .build(app)?;
    let timed_test = MenuItemBuilder::with_id("test", &labels.timed_test)
        .accelerator("CmdOrCtrl+3")
        .build(app)?;

    let main = if cfg!(target_os = "macos") {
        SubmenuBuilder::new(app, &labels.app)
            .about_with_text(&labels.about, None)
            .separator()
            .item(&settings)
            .separator()
            .hide_with_text(&labels.hide)
            .quit_with_text(&labels.quit)
            .build()?
    } else {
        let details = AboutMetadataBuilder::new()
            .name(Some(&labels.app))
            .version(Some(app.package_info().version.to_string()))
            .website(Some("https://montypingtutor.com"))
            .build();
        SubmenuBuilder::new(app, &labels.app)
            .about_with_text(&labels.about, Some(details))
            .separator()
            .item(&settings)
            .separator()
            .text(QUIT, &labels.quit)
            .build()?
    };
    let go = SubmenuBuilder::new(app, &labels.go)
        .items(&[&course, &my_keys, &timed_test])
        .build()?;
    let window = if cfg!(target_os = "macos") {
        SubmenuBuilder::new(app, &labels.window)
            .minimize_with_text(&labels.minimise)
            .fullscreen_with_text(&labels.full_screen)
            .build()?
    } else {
        let full_screen = MenuItemBuilder::with_id(FULL_SCREEN, &labels.full_screen)
            .accelerator("F11")
            .build(app)?;
        SubmenuBuilder::new(app, &labels.window)
            .item(&full_screen)
            .build()?
    };

    MenuBuilder::new(app).items(&[&main, &go, &window]).build()
}

#[tauri::command]
pub fn set_menu(app: AppHandle, labels: Labels) -> Result<(), String> {
    let menu = build(&app, &labels).map_err(|error| error.to_string())?;
    app.set_menu(menu).map_err(|error| error.to_string())?;
    Ok(())
}

fn close_window(app: &AppHandle) -> Result<(), String> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    window.close().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn toggle_full_screen(app: AppHandle) -> Result<(), String> {
    let Some(window) = app.get_webview_window("main") else {
        return Ok(());
    };
    window
        .is_fullscreen()
        .and_then(|full| window.set_fullscreen(!full))
        .map_err(|error| error.to_string())
}

pub fn forward(app: &AppHandle, event: MenuEvent) {
    let handled = match event.id().as_ref() {
        QUIT => close_window(app),
        FULL_SCREEN => toggle_full_screen(app.clone()),
        view => app.emit("menu", view).map_err(|error| error.to_string()),
    };
    if let Err(error) = handled {
        eprintln!("{error}");
    }
}
