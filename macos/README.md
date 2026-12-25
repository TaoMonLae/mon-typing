# Mon Typing for macOS

Open Mon Typing and press U for က. The default layout is Mon Anonta. Choose Mon A1 in Settings to use K for က. On both layouts, type ေ after its consonant. Physical keys and the on-screen keyboard follow the same rules.

The Hongsa key appears for 760 milliseconds when you launch the app. Start typing right away to continue your lesson, or click or press Escape to dismiss the animation. Reopening a window or switching back to the app skips the animation. With Reduce Motion enabled, the lesson appears immediately.

The app runs offline. Navigation, course controls and finger hints show Mon and English together by default. Choose either language on its own in Settings. Use the level menu beside the lesson title to switch between the seven stages. Timed tests run for one, three or five minutes. My keys shows your recent results and builds drills from your mistakes.

## My keys

Press ⌘4 to see the keyboard for your current layout. Each letter needs five attempts before it gets an error rate. A dashed key has no measured letters yet. Orange keys show the letter with the higher error rate, with a Shift symbol when needed. Hover over a key to compare both letters.

Choose **Practise these keys** or press Return to work on up to five letters. The mistake table shows what you usually typed in their place. The lesson list shows the latest five results and can expand to 25. The 35-letter tracker counts a letter as learned after at least 19 correct attempts in the last 20.

## Shortcuts

| Shortcut | Action |
| --- | --- |
| ⌘1, ⌘2, ⌘3, ⌘4 | Practice, Course, Timed test, My keys |
| ⌘, | Open Settings |
| ⌘R | Restart the current line |
| ⌘[ | Go back |
| ⌃⌘S | Toggle the sidebar |
| Esc | Pause a lesson, stop a timed test or go back |

## Build and run

Use a Mac with Xcode, Node.js and Rust installed. The app targets macOS 12 and later. The XCTest target requires macOS 14 or later. A first build may need network access to download the Rust dependencies. The Xcode project is included.

Open `MonTyping.xcodeproj`, select MonTyping and press ⌘R. The build phase calls `Scripts/prepare.sh` to compile the static Rust library and bundle course data. Node is only used at build time. If you change the project file list or `project.yml`, run `node Scripts/course.mjs` and `xcodegen generate` in this directory.

Run these commands from `macos` to check the engine and the app.

```sh
cargo test --manifest-path ../core/Cargo.toml --locked --release
xcodebuild -project MonTyping.xcodeproj -scheme MonTyping -destination 'platform=macOS' -derivedDataPath build/Derived test
```

To build a local universal disk image, install both Rust targets and run the packaging script.

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
/bin/bash Scripts/package.sh
```

The app is in `build/Derived/Build/Products/Release/Mon Typing.app`. The disk image is `build/Mon-Typing-Native-Universal.dmg`. Both are local builds. The script verifies the ad hoc signature and disk image.

## Release

Other people need a build signed with a Developer ID and notarized by Apple. Set this up once per Mac.

1. In Xcode, open Settings, Accounts, Manage Certificates and add a **Developer ID Application** certificate. Only the account holder can create it.
2. Create an app-specific password at [account.apple.com](https://account.apple.com), then save your login in the keychain. The command asks for your Apple ID, the password and your Team ID. Leave the API key path empty.

```sh
xcrun notarytool store-credentials mon-typing
```

Then build each release from `macos`.

```sh
/bin/bash Scripts/release.sh
```

The script signs the app and disk image, sends both to Apple, attaches the notarization tickets and checks them with Gatekeeper. If Apple rejects a build, it prints the log. Set `SIGN_IDENTITY` or `NOTARY_PROFILE` to use another certificate or saved login.

## Progress

The native app stores settings, lesson checkpoints, key statistics, timed test records and history in `~/Library/Application Support/com.taomonlae.montyping.native/progress.json`. It preserves unreadable data as a separate file and tells you when that happens. The Tauri version keeps its own data.

To transfer progress, export the JSON file in the Tauri app's Settings or the web tutor's History, then use **Settings → Open a file** here. The native app merges compatible results and desktop checkpoints. Web-only custom lessons, badges and unfinished web sessions stay in the browser.

## Implementation

SwiftUI renders the screens. The AppKit event monitor handles keys in the active practice window. The Rust library in `../core` validates key sequences and tracks Unicode scalar positions, Mon clusters, timing and mistakes. Swift calls it through `../core/include/MonCore.h`. The web and Tauri apps continue using JavaScript.

Edit course material through the repository's course generator. The Mac build consumes the root lessons, keyboard layouts, goals and test configuration alongside the existing English and Mon dictionaries. It bundles MyanSans Regular by ZinBo and the Noto Sans Myanmar fallback. See [text sources](../corpus/SOURCES.md) and [Anonta keyboard licence](../LICENSE-Anonta.txt).
