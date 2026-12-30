# Mon Typing on the Mac App Store

Everything App Store Connect asks for, checked against Apple's pages on 30 December 2026. Steps marked **Tao** need your Apple account or your decision.

## Order of work

1. **Tao:** in [App Store Connect](https://appstoreconnect.apple.com), under Business, accept any waiting agreement and answer the EU trader question. Apple asks it for every new app, even outside the EU. A trader's address, phone number and email are shown on the App Store page in the EU.
2. **Tao:** have written permission for everything in the app that someone else made.
3. **Tao:** in Xcode, open Settings, Accounts, and sign in.
4. **Tao:** under Apps, choose the plus button, New App, and fill in:
   - Platform: macOS
   - Name: Mon Typing
   - Primary language: English (U.K.)
   - Bundle ID: `com.taomonlae.montyping.native`. If it is not in the list, run step 6 first. Xcode registers it.
   - SKU: `mon-typing-mac`
5. Build the website's disk image with `/bin/bash Scripts/release.sh`, install it and check the first lesson, one game, Settings → Save to a file, Settings → Open a file, closing the window and opening the app again. It runs in the same sandbox as the App Store version. The App Store package itself does not open on a Mac until it has gone through Apple.
6. From the `macos` folder, run `/bin/bash Scripts/appstore.sh`. It builds and signs the package without sending it.
7. **Tao:** run `/bin/bash Scripts/appstore.sh upload`. When the build appears in App Store Connect, you can also try it through TestFlight.
8. **Tao:** fill in the page with the text below, add the pictures, choose the build and press Add for Review. Choose "Manually release this version" to publish on the day you want.

For the next upload, raise `CURRENT_PROJECT_VERSION` in `project.yml` and in the Xcode project. Every upload needs a new number.

## Page text

**Name** (30 characters at most)

Mon Typing

**Subtitle** (30 at most)

Learn to type in Mon

**Promotional text** (170 at most, can change without a new version)

Three games are here: Balloons, Stack and Build the word. The course now has 513 lessons, with the everyday words that Mon readers use most.

**Description** (4,000 at most)

Mon Typing teaches you to type the Mon language with ten fingers.

Start with five letters: က ခ ဂ ဃ ၚ. Each lesson shows the next key and the finger that presses it. You don't need to install a Mon keyboard. The app turns the keys of your Mac into Mon letters while you practise.

THE COURSE
513 lessons in seven stages: alphabet, vowels, words, proverbs, sentences, paragraphs and articles. The proverbs come from the book ဗီုဂလာန်မန်. The longer texts are adapted from Mon Wikipedia.

GAMES
• Balloons: type what is on a balloon before it flies away.
• Stack: type words before the pile gets too high.
• Build the word: put the parts of a Mon word in typing order.

MY KEYS
See which letters you miss and what you typed in their place. Then practise up to five of them together.

TIMED TEST
Type for one, three or five minutes and keep your best speed.

TWO KEYBOARDS
Choose Mon Anonta or Mon A1. All text is Unicode.

IN YOUR LANGUAGE
Show the app in Mon, in English, or in both together. It has light and dark looks and three text sizes.

PRIVATE
The app works without internet. It has no account and no advertising, and it sends nothing to anyone. You can save your progress to a file and open it on another Mac.

Made by Tao Mon Lae. The typeface is MyanSans by ZinBo, used with permission. The Mon Anonta keyboard is by Anonta Mon.

**Keywords** (100 bytes at most, English letters only so that they fit)

mnw,myanmar,burma,thailand,touch typing,tutor,keyboard,unicode,script,anonta,lessons,proverbs

**What's New**

Not shown for the first version on the App Store.

**Addresses**

| Field | Address |
| --- | --- |
| Support URL | https://montypingtutor.com/about.html#about-6 |
| Marketing URL | https://montypingtutor.com |
| Privacy Policy URL | https://montypingtutor.com/privacy.html#privacy-mac |

**Copyright**

2026 Tao Mon Lae

## Answers

| Question | Answer |
| --- | --- |
| Category | Education. Second category: none, or Reference |
| Price | Free |
| Countries | All |
| Encryption | None. `ITSAppUsesNonExemptEncryption` is already set to no, so Apple does not ask at each upload. |
| App privacy | Data Not Collected |
| Advertising identifier | No |
| Sign-in needed for review | No |
| Content rights | Yes, it contains third-party content, and you have the rights. Answer this only after step 2. |
| Made for Kids | No |

**Age rating:** answer No or None to every question. There is no web access, chat, user content, advertising, gambling or violence. Balloons is about popping balloons. Tao, please confirm that no Wikipedia lesson describes violence, drugs or alcohol. If one does, choose the mild or infrequent answer for it.

**Accessibility labels:** voluntary for now. Leave them empty until each feature has been tested.

**Notes for App Review**

> Mon Typing teaches people to type the Mon language, which is written in the Myanmar script and spoken in Myanmar and Thailand. No account or internet connection is needed.
>
> To try it, open the app and press the U key. The letter က appears. Follow the highlighted key on the on-screen keyboard. In Settings, Interface language can show the app in English only.
>
> Practice has 513 lessons under Course. Games has Balloons, Stack and Build the word. My keys shows which letters the learner misses. Timed test runs for one, three or five minutes.
>
> The app uses the App Sandbox. It has read and write access only to files the user picks, for saving and opening a progress file in Settings. If the person used an earlier copy from our website, container-migration.plist moves their progress into the sandbox.
>
> The MyanSans font is used with the designer's permission. The other sources are listed in Settings under Text and keyboard credits.

**Review contact (Tao):** your name, phone number with +60, and email.

## Pictures

Six pictures at 2880 × 1800 are in `screenshots`, numbered in order. Apple accepts one to ten. They show the real app with sample progress.

The icon comes from the app. Nothing separate is uploaded for it.
