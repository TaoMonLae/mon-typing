use serde::Deserialize;
use tauri::{
    menu::{Menu, MenuBuilder, MenuEvent, MenuItemBuilder, SubmenuBuilder},
    AppHandle, Emitter, Wry,
};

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

    let main = SubmenuBuilder::new(app, &labels.app)
        .about_with_text(&labels.about, None)
        .separator()
        .item(&settings)
        .separator()
        .hide_with_text(&labels.hide)
        .quit_with_text(&labels.quit)
        .build()?;
    let go = SubmenuBuilder::new(app, &labels.go)
        .items(&[&course, &my_keys, &timed_test])
        .build()?;
    let window = SubmenuBuilder::new(app, &labels.window)
        .minimize_with_text(&labels.minimise)
        .fullscreen_with_text(&labels.full_screen)
        .build()?;

    MenuBuilder::new(app).items(&[&main, &go, &window]).build()
}

#[tauri::command]
pub fn set_menu(app: AppHandle, labels: Labels) -> Result<(), String> {
    let menu = build(&app, &labels).map_err(|error| error.to_string())?;
    app.set_menu(menu).map_err(|error| error.to_string())?;
    Ok(())
}

pub fn forward(app: &AppHandle, event: MenuEvent) {
    let _ = app.emit("menu", event.id().as_ref());
}
