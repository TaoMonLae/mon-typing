<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-on-dark.webp">
    <img src="docs/logo.webp" width="480" alt="Mon Typing, ဗ္တောန်တက်လိက်မန်စိုအ်">
  </picture>
</p>

<p align="center">Learn to type Mon, from the first letter to full articles.</p>

Mon Typing is a typing tutor for the Mon language (ဘာသာမန်). It shows which key to press, which finger to use, and which letters you still get wrong. All text is Unicode, and you don't need to install a Mon keyboard to practise.

There are four versions, and they all use the same lessons:

- **Web:** opens in a browser, with an English or Mon interface, in light or dark.
- **Mac** runs offline on Apple silicon and Intel Macs with macOS 12 or later. [Download Mon Typing for Mac](https://montypingtutor.com/download.html) or read the [native build guide](macos/README.md).
- **Windows** is in beta, for 64-bit Windows 10 and 11. [Download the beta](https://montypingtutor.com/download.html) or read the [Windows build guide](desktop/README.md#build-for-windows). It is not signed yet.
- **Linux** is in beta, for 64-bit Ubuntu 24.04 and later on Intel and AMD. [Download the beta](https://montypingtutor.com/download.html). Other distributions are not tested yet.

The native app opens in practice with Mon Anonta selected and guidance in Mon and English.

![A proverb lesson in the native Mac app, with the next key and finger marked](images/mac-app.webp)

## The course

513 lessons in seven stages. Within a stage, lessons follow Mon alphabetical order where the text allows it.

| Stage | Mon | Lessons |
|---|---|---:|
| Alphabet | ဗျည် | 14 |
| Vowels | သွဵု | 26 |
| Words | ဝေါဟာရ | 135 |
| Proverbs | ဂလာန်မန် | 216 |
| Sentences | ဝါကျ | 55 |
| Paragraphs | ပိုဒ် | 43 |
| Articles | လိက်ပရေၚ် | 24 |

## Keyboards

- **Mon Anonta:** the default. က is on U.
- **Mon A1:** letters follow English sounds, so က is on K.

On both, you type in Unicode order: the consonant first, then ေ. For တၟေၚ်, type တ ၟ ေ ၚ ်. The Mon Anonta keyboard for Keyman is different and needs ေ first.

On phones, the tutor shows phone rows in place of the computer keyboard. The Mon Anonta rows come from the phone layout of Mon Anonta for Keyman by Anonta Mon (MIT). The Mon A1 rows are the ones Tao Mon Lae made for MBoard. Both are in `phone-keys.js`.

## Run the web version

Open `index.html` in a browser. There is nothing to install. **Start typing** opens `practice.html`, the tutor.

To link to one stage or lesson, add its id: `practice.html#words` or `practice.html#proverbs-3`.

The website's address is [montypingtutor.com](https://montypingtutor.com/). The pages name it in their link preview tags, so change them if it ever moves.

The website is hosted on Hostinger, which publishes the `main` branch from GitHub. A change is online soon after it is merged into `main`. `.htaccess` keeps the folders that are not part of the website, such as `desktop` and `corpus`, off the internet, and sends `www` to the main address. The host needs PHP 8.1 or later for the download count. Everything else works without it.

### Search engines

`robots.txt` lets search engines read the website and points them to `sitemap.xml`, which lists every page. When you add a page, add its address to `sitemap.xml`. The checks fail if one is missing.

### Goals, weak keys and timed tests

The website and the Mac app follow the same rules, kept in three shared files. `goals.js` holds the speed and accuracy goal for each stage. `key-stats.js` counts right and wrong keys, finds the weak ones and builds a drill for them. `timed-test.js` holds the lengths and texts of the timed test. The Mac app also takes its game words, letters rounds and stone shapes from `games.js` and `word-parts.js` when it is built. On the website, `practice.html#keys` opens My keys and `practice.html#test` opens the timed test.

### Games

`practice.html#games` opens the Games page. `practice.html#balloons`, `practice.html#stack` and `practice.html#build` open a game.

- **Balloons:** type the letter, vowel or word on a balloon before it flies away. Five that get away end the game.
- **Stack:** type words before the pile gets too high.
- **Build the word:** put the parts of a word in typing order. Ten words, no timer.

`games.js` holds the rules and takes its letters and words from the lessons. `games-page.js` and `games.css` hold the screens. Only the best score for each level is saved, in the browser and in progress files. Learners can hide the keyboard in every game.

`word-parts.js` holds the words of Build the word and the shape of each part, taken from the lessons and from Myan Sans. After a change to the Words lessons or the font, run `pip install uharfbuzz fonttools brotli` once, then `python3 tools/build-word-parts.py`. `stone.js` draws the word on its stone.

### Certificates

`practice.html#certificates` opens the Certificates page. Finishing the last lesson of a stage offers its certificate, which people can print or save as a picture. The name they type is kept only until they leave the page. It is not saved or sent.

`certificates.js` holds the frame text and the rules, `certificate-sheet.js` draws the sheet, and `certificate-page.js` and `certificate.css` hold the screens. The date is the day the last lesson was finished, if it is still in the history. `dates.js` holds the Mon month names.

### Lessons from pasted text

On the website, `practice.html#own` opens My lessons, where people paste Mon text and type it as a lesson. `mon-text.js` cleans the text with the same rules the course is built with, and `own-lessons.js` saves lessons and makes the links that share them. The text travels inside the link, after the `#`, so it is never sent to the host. The Mac app does not have this yet.

### Progress files

Learners can save their progress to a file and open it in another browser, or in the Mac, Windows or Linux app. On the website this is on the History page, and in the app it is in Settings. Opening a file only adds to what is there and keeps the better score. `progress-file.js` defines the format both versions share.

### Download page

The [download page](https://montypingtutor.com/download.html) links to a versioned [GitHub release](https://github.com/TaoMonLae/mon-typing/releases). Hostinger can redeploy the site without removing the installer.

1. Follow the [Mac release instructions](macos/README.md#release) to sign, notarize and staple the app and disk image.
2. Name the final disk image `Mon-Typing-X.Y.Z-Universal.dmg` and generate `SHA256SUMS` from that file after stapling.
3. Publish both files on the GitHub release tagged `vX.Y.Z` at the matching source commit. Download the public asset and verify its checksum.
4. Set the release asset URL, version and file size in `release.js`. `MAC_RELEASE` is for Mac, `WINDOWS_RELEASE` for Windows and `LINUX_RELEASE` for Linux. Run `node tools/build-offline.cjs` and `node --test tests/*.cjs`, then publish the website changes on `main`.

`download-count.php` adds one to the day's number each time someone presses Download on this website. While the count is on screen, the page asks for the number again every ten seconds. It keeps `mon-typing-downloads.json` one folder above the website, so publishing the website again never resets the count and nobody can open the file. The file holds dates and numbers only. `mon-typing-download-details.json`, in the same place, holds each day's totals for country, kind of computer, version and source. `visit-source.js` remembers which website brought the visitor, until the tab is closed. If the count can't be reached, the page hides the number and the download still works.

### Download statistics

`stats/` is a private page with these totals and a `.csv` file for Excel. To set it up, use the host's file manager to make `mon-typing-stats-password.txt` one folder above the website, with a password of at least 12 characters in it. Open `/stats/`, type any user name and that password. The first time, the website replaces the password in the file with a hash. To change the password, write a new one in the file.

To try the website on your computer, run `php -S localhost:8000`.

### Working without internet

After the first visit, `sw.js` keeps a copy of the website in the browser. It checks for a new version on every visit, saves all of it, then uses it from the next page on.

After you change any file of the website, run this before you upload it. If you skip it, returning visitors keep the old version. The checks fail when it is out of date.

```sh
node tools/build-offline.cjs
```

This needs `https`. It stays off when you open the files yourself or use `localhost`, so you always see your latest changes.

## Run the native Mac app

Open `macos/MonTyping.xcodeproj` in Xcode and run the MonTyping scheme. Node generates the bundled course and Rust builds the typing engine. See the [native build guide](macos/README.md) for prerequisites, tests and local packaging.

## Run the Tauri app

You need Node, Rust and the Xcode command line tools (`xcode-select --install`).

```sh
cd desktop
npm install
npm run dev
```

`npm run preview` opens the same screens in a browser, without Rust. [desktop/README.md](desktop/README.md) explains how to build, sign and notarize the app.

## Fonts

The web and native Mac apps use the Mon fonts in `fonts`. The Tauri app uses `desktop/ui/fonts`.

- `MyanSans-Regular.woff2`: all text
- `NotoSansMyanmar.woff2`: only the letters MyanSans does not have, such as ၑ

## Change a lesson

1. Edit the text in `corpus`, or the drills in `tools/build-lessons.cjs`.
2. Run `node tools/build-lessons.cjs`. This rebuilds `lessons.js`, so don't edit that file by hand.
3. Run `node tools/build-offline.cjs`.
4. Run the checks.

The everyday words are picked from [MonDictDB](https://github.com/Barnista/MonDictDB): only words that appear in at least three of the texts in `corpus`, most used first. To pick them again, for example after the dictionary grows, clone it and run `node tools/pick-dictionary-words.cjs <MonDictDB folder>` before step 2. When apps with new lessons are released, raise `LESSONS_IN_RELEASES` in `release.js` and the count on the home and download pages. New lessons are numbered after the older ones, so learners keep their progress.

Always use Mon ၚ, never Burmese nga, and write ၛ as one letter, never ဇျ, except under a stacked letter as in မဇ္ဇျိမ. The builder corrects both. The checks fail if a lesson contains Burmese nga or misspells ၛ, or if a line can't be typed on both keyboards.

## Run the checks

```sh
node --test tests/*.cjs
cd desktop && npm test
```

## Help with the Mon wording

The Mon interface is not finished. Labels without Mon wording show in English.

For the website, the labels are in `text.js`: add the missing ones under `mnw`. The landing page, About, Terms and Privacy are in English only.

For the Mac app, list the missing labels with:

```sh
cd desktop && npm run untranslated
```

They are in `desktop/ui/languages/mnw.js`.

## What's in the repository

| Path | What it holds |
|---|---|
| `index.html`, `about.html`, `terms.html`, `privacy.html` | The website pages, styled by `site.css` |
| `download.html`, `download.css`, `download-page.js` | The download page |
| `install-motion.js` | The three install steps that play as the download page scrolls |
| `release.js`, `download-count.php` | Which versions of the Mac, Windows and Linux apps are out, and the download count |
| `computer.js` | Whether the download page shows Mac, Windows or Linux first |
| `practice.html`, `practice.css` | The online tutor |
| `app.js`, `board.js`, `course.js`, `text.js` | The tutor: screens, keyboard, saved progress and labels |
| `scroll.js` | The scrolling animations on the landing page |
| `dom.js`, `store.js`, `keyboard.js`, `theme.js`, `styles.css` | What the tutor and the other pages share, including the light and dark colours |
| `macos` | Native Mac app and Xcode project |
| `core` | Rust typing engine and course tests |
| `desktop` | Tauri 2 desktop app |
| `robots.txt`, `sitemap.xml`, `.htaccess` | What search engines read, and the settings for the web host |
| `offline.js`, `sw.js`, `app.webmanifest` | Working without internet, and the home screen icon |
| `keys-page.js`, `own-page.js` | The My keys and My lessons pages |
| `games.js`, `games-page.js`, `games.css` | Balloons, Stack, Build the word and the Games page |
| `word-parts.js`, `stone.js` | The words and letter shapes of Build the word, and the stone they are built on |
| `celebration.js`, `celebration.css` | What a learner sees after a lesson: the young ဟံသာ, the stars and the letters round |
| `mon-text.js`, `own-lessons.js` | Cleaning pasted Mon text, and saving and sharing lessons made from it |
| `backup.js` | Saving and opening progress files on the website |
| `lessons.js`, `keymaps.js`, `goals.js`, `key-stats.js`, `timed-test.js`, `progress-file.js` | The lessons, keyboard layouts, rules and progress file format both versions share |
| `corpus` | The Mon texts the lessons are built from |
| `tools`, `tests` | The lesson builder, the offline builder and the checks |
| `brand` | Logo files. The one in use is in `brand/engraving` |
| `DESIGN.md` | Colours, type and layout rules |

## Credits

- **Proverbs:** the book ဗီုဂလာန်မန်, compiled by ရာမညသဳရိန္ဓရ (ဘဒ္ဒန္တဝေဒဂူ), collected earlier in the Mon Proverb app by Mon Thit Sa.
- **Sentences, paragraphs, articles and about 1,200 words:** Mon Wikipedia and Mon Wiktionary contributors, adapted. See [corpus/SOURCES.md](corpus/SOURCES.md).
- **Everyday words:** [MonDictDB](https://github.com/Barnista/MonDictDB) by Barnista, which gathers the Mon-Burmese dictionary of Nai Sac Lun and the Mon-Thai dictionary of Mahajaroon's Committee.
- **Mon Anonta keyboard:** © Anonta Mon.
- **MyanSans:** [ZinBo](https://www.facebook.com/zinbo.design), with Mon fixes. Used with his permission.
- **Made by:** [Tao Mon Lae](https://taomonlae.dev/).

## Licences

- **Code:** GNU General Public License v3. See [LICENSE](LICENSE).
- **Lesson texts from Mon Wikipedia and Mon Wiktionary:** CC BY-SA 4.0.
- **Words from MonDictDB:** MIT. See [LICENSE-MonDictDB.txt](LICENSE-MonDictDB.txt).
- **Mon Anonta layout:** MIT. See [LICENSE-Anonta.txt](LICENSE-Anonta.txt).
- **MyanSans:** © ZinBo, all rights reserved. It is not covered by the GPL, so ask him before using it elsewhere.
- **Noto Sans Myanmar:** SIL Open Font License 1.1. See [fonts/notosansmyanmar.txt](fonts/notosansmyanmar.txt).
