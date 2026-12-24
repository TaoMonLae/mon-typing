# Mon Typing for Mac

The desktop app. It uses `keymaps.js` and `lessons.js` from the folder above, so a change to a lesson reaches the web tutor and the app.

## Run it

You need Node, Rust and the Xcode command line tools (`xcode-select --install`).

```sh
cd desktop
npm install
npm run dev
```

`npm run preview` opens the same screens in a browser without Rust. `npm test` checks the typing rules, every lesson on both keyboards, and the language files.

## Interface languages

Labels are in `ui/languages/en.js` and `ui/languages/mnw.js`. A label without a Mon entry shows in English. `npm run untranslated` lists the labels that still need Mon wording.

## Fonts

- Z11 MyanSans Regular and Bold, by ZinBo, with Mon fixes. Used for all text.
- Noto Sans Myanmar, used only for letters MyanSans does not have, such as ၑ.

ZinBo allows this app to use MyanSans. The font is still all rights reserved, and no font files are kept in git. Before building from a fresh clone, copy `MyanSans-Regular.woff2`, `MyanSans-Bold.woff2` and `NotoSansMyanmar.woff2` into `desktop/ui/fonts`. Both weights are version 1.003. Regular has the corrected ၛ. Bold does not yet.

## Build for other people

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
- `src-tauri/src/`: the Mac menu and the saved progress file

Progress is saved in `~/Library/Application Support/com.taomonlae.montyping/progress.json`.
