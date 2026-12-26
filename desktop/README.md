# Mon Typing for Windows, Mac and Linux

The desktop app. It uses `keymaps.js` and `lessons.js` from the folder above, so a change to a lesson reaches the web tutor and the app.

## Run it

You need Node and Rust. On a Mac, also install the Xcode command line tools (`xcode-select --install`). On Windows, install the Visual Studio C++ Build Tools.

```sh
cd desktop
npm install
npm run dev
```

`npm run preview` opens the same screens in a browser without Rust. `npm test` checks the typing rules, every lesson on both keyboards, and the language files.

## Interface languages

Labels are in `ui/languages/en.js` and `ui/languages/mnw.js`. A label without a Mon entry shows in English. `npm run untranslated` lists the labels that still need Mon wording.

## Fonts

- Z11 MyanSans Regular, by [ZinBo](https://www.facebook.com/zinbo.design), with Mon fixes. Used for all text. Bold and Thin are not used, because only Regular has the corrected ၛ.
- Noto Sans Myanmar, used only for letters MyanSans does not have, such as ၑ.

ZinBo allows this app to use MyanSans. The font is still all rights reserved, so ask him before using it elsewhere. Both files are in `ui/fonts`. MyanSans is version 1.003.

## Build for Linux

On Ubuntu, use Node.js 22 or 24 with npm and Rust 1.94 or newer with Cargo. Install the native build dependencies, then run the build from the repository root.

```sh
sudo apt install build-essential pkg-config libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev
cd desktop
npm ci
npm run build:linux
```

The build runs the desktop tests, embeds the course and creates a Debian package for the build machine’s architecture. Run `./src-tauri/target/release/mon-typing` to try it directly. To install it, run the following from `desktop` with just the desired package in the output folder.

```sh
sudo apt install ./src-tauri/target/release/bundle/deb/*.deb
```

Open Mon Typing from the applications menu or run `mon-typing`. Progress is saved in `$XDG_DATA_HOME/com.taomonlae.montyping/progress.json`, normally under `~/.local/share`.

## Build for Windows

Run this on Windows:

```sh
npm install
npm run build:windows
```

The installer is in `src-tauri/target/release/bundle/nsis`. It is not signed, so Windows warns people before they open it. Settings that apply only to Windows are in `src-tauri/tauri.windows.conf.json`, and the installer pictures are in `src-tauri/installer`.

## Microsoft Store

The Microsoft Store signs MSIX packages for free, so people who install from the Store see no warning. The signature covers only the Store copy, not the installer above.

1. Open an individual developer account at [storedeveloper.microsoft.com](https://storedeveloper.microsoft.com). It is free.
2. In Partner Center, create an MSIX app and reserve the name Mon Typing.
3. Open Product management, View app identity details, and copy the three values into `src-tauri/store/identity.json`.
4. Build the package on Windows with the Windows SDK installed:

```sh
npm run build:store
```

The package is `src-tauri/target/release/Mon-Typing-1.0.0.msix`. Upload it to Partner Center without signing it. Raise `version` in `src-tauri/tauri.windows.conf.json` for every update. The first number can't be 0. The Store listing icon is `src-tauri/store/images/logo-300.png`.

If `makeappx` is not on your path, set `MSIX_PACKER` to its full path.

## Build for Mac

1. In Xcode, open Settings, Accounts, Manage Certificates and add a **Developer ID Application** certificate.
2. In App Store Connect, open Users and Access, Integrations and create an API key. Download the `.p8` file once and keep it outside this repository.
3. Find the name of your certificate:

```sh
security find-identity -v -p codesigning
```

4. Build. Tauri signs the app and sends it to Apple for notarization:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
export APPLE_SIGNING_IDENTITY="Developer ID Application: YOUR NAME (TEAMID)"
export APPLE_API_ISSUER="..."
export APPLE_API_KEY="..."
export APPLE_API_KEY_PATH="/path/to/AuthKey.p8"
npm run build:mac
```

The `.dmg` is in `src-tauri/target/universal-apple-darwin/release/bundle/dmg`. It runs on Apple silicon and Intel Macs with macOS 12 or later.

## Where things are

- `ui/typist.js`: key order, mistakes, speed
- `ui/course.js`: stages, goals, practice lessons
- `ui/store.js`: settings and progress
- `ui/views/`: one file for each screen
- `ui/platform.js` and `ui/platform.css`: differences between Mac and Windows
- `src-tauri/src/`: the menu and the saved progress file

Settings can save progress to a file and open one, in the same format as the website. `src-tauri/src/files.rs` shows the file windows.

Progress is saved in `~/Library/Application Support/com.taomonlae.montyping/progress.json` on a Mac and `%APPDATA%\com.taomonlae.montyping\progress.json` on Windows. If that file is ever damaged, the app keeps it beside the new one as `progress-damaged-….json`.
