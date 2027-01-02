---
name: Mon Typing Tutor
description: Guided Mon keyboard practice in English or Mon.
colors:
  amber: "#f5a81c"
  amber-pale: "#ffe3ab"
  accent: "#875000"
  cue: "#1e1a16"
  on-cue: "#ffc24a"
  ink: "#1e1a16"
  muted: "#5b5145"
  line: "#e2d8c5"
  paper: "#ffffff"
  wash: "#faf6ee"
  stone: "#f1ebde"
  error: "#a73336"
  little: "#fce0e2"
  ring: "#ffedcb"
  middle: "#daf2df"
  left-index: "#d8ebff"
  right-index: "#e6e1ff"
typography:
  display:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "clamp(27px, min(4.4vw, 7.2vh), 64px)"
    fontWeight: 400
    lineHeight: 1.95
  headline:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "clamp(34px, 3.6vw, 52px)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "16px"
    fontWeight: 400
  label:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "13px"
    fontWeight: 400
rounded:
  key: "9px"
  control: "12px"
  sheet: "18px"
spacing:
  sm: "4px"
  md: "8px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "4px 24px 0"
  button-secondary:
    backgroundColor: "{colors.stone}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "4px 24px 0"
  stage-selected:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "10px"
  active-key:
    backgroundColor: "{colors.cue}"
    textColor: "{colors.on-cue}"
    rounded: "{rounded.key}"
---

# Design System: Mon Typing Tutor

## Overview

**Creative North Star: "Ink on amber"**

The colours come from the logo: a black ink engraving of the ဟံသာ on flat amber. White paper and a warm background frame the Mon text. Pastel keys show where each finger belongs.

A shared ink-black cue connects the current letter, its key and the finger to use. Web and Tauri show one language at a time. The native Mac app pairs Mon and English on navigation and practice controls by default. Its games and finished lessons follow the website's stages and artwork, under the window's own toolbar.

**Key Characteristics:**
- Generous space for stacked Mon glyphs
- Synchronized key and finger cues
- Mon digits in Mon mode. In the native bilingual mode, place Mon above English on the sidebar and finger hint, with one set of numbers for both languages.

## Colors

### Primary
Amber marks the primary action and progress. Ink black with an amber letter marks the next key and the active finger, because an amber key would be lost beside the ring-finger keys. Completed text is dark amber. Errors pair red text with a pale red highlight.

### Secondary
Rose, amber and green identify little, ring and middle fingers. Blue and lavender distinguish the left and right index fingers.

### Neutral
Ink carries primary text. Muted brown-gray supports labels. Pale stone holds the keyboard, and a lighter wash holds quiet panels.

**The shared cue rule.** Update the active key and finger together without a color fade.

### Dark

Dark uses the same colours as the Mac app. The amber surfaces turn near-black, the side panel turns dark brown, and the ဟံသာ turns amber. The next key and finger swap to amber with an ink letter, and the finger colours deepen. All colours are tokens at the top of `styles.css`, once for light and once for dark, so never write a colour that must change straight into a rule.

Follow the device until the visitor presses the switch, then remember the choice. Name the next key as "highlighted", not "black".

### Games

Each game has its own stage. Stack is crimson, with a red check longyi cloth behind the pile. Balloons is a morning sky over a Mon landscape, and night in dark mode. Build the word is a carved stone in a monastery garden, also with a night picture. Balloons use stronger finger colours than the keys, the same in both themes. Text to type always sits on a plain key or balloon, never straight on artwork. The word on the stone sits on its plain dark middle. The gold and rose ဟံသာ belong to the games and to a finished lesson, and the black engraving to the rest of the site.

### New Year card

`new-year.html` is one Mon river valley in the games' gold and rose artwork. The greeting drives the time of day: each right key lowers the ၂၀၂၆ sun and sends up lanterns, and the last key brings the ၂၀၂၇ sunrise. The scene is drawn on a canvas, and the picture people save is the same drawing at 1080 x 1350. The sun has no rays. The landing page links to it until 15 January 2027.

### Certificates

Each stage has one A4 certificate, drawn on a canvas by `certificate-sheet.js`. The screen, the printed page and the saved picture are the same drawing. Its frame is made of what the stage teaches, taken from the lessons. The ဟံသာ grows from stage to stage, from hatching to wearing gold. Amber frames are for beginner stages, crimson for intermediate and ink for advanced. The black and white version has no filled band and uses line drawings, so it copies well.

Mon comes first and the English is small beside or under it, in both interface languages.

Finishing every lesson earns the certificate, at any speed. Meeting the goal in every lesson adds a gold star. Nothing on the certificate says that a goal was missed.

## Motion

**Games move, because the movement is the game.** Balloons rise and sway, the ဟံသာ flies to each popped balloon, new words land on the pile, and the parts of a word move from the row into their real places on the stone. Nothing moves until the first key. With reduced motion, balloons climb in small steps and nothing sways, bursts or bounces.

**Scrolling types.** On the landing page, the Mon lines type themselves as the visitor scrolls, with the same highlight the tutor uses. "The consonant comes first" stays in place while its five keys go down one by one, so ေ is seen moving to the front. Everything follows the scroll position both ways, and nothing runs by itself.

The bird sinks behind the page, the Mac window rises, and the last က lights up. The tutor and the text pages don't animate on scroll. The new theme spreads out from the switch.

On the Download page, "Put it on your Mac" stays in place while the visitor scrolls through the three steps: the file opens, the icon goes into Applications, then the app opens and U goes down for က. The number of the current step uses the cue colours. On small windows the picture follows the scroll without staying in place. Visitors on Windows see "Install it on Windows" instead, with a still picture of the two choices in the Windows warning, marked in the cue colours. Visitors on Linux see "Install it on Linux", with the command and a button that copies it. Other devices see no install steps until they press a Download button. The app window rises once when the page opens, and the arrow on a Download button drops when it is pressed.

With reduced motion, show the installer window as a still picture, show every line finished and change the theme at once. If the pinned section doesn't fit the window, show it finished too.

## Typography

MyanSans Regular handles all English and Mon text, in one weight. Size and colour show what is important. Bold and Thin are not used, because only Regular has the corrected ၛ. Noto Sans Myanmar fills in letters MyanSans lacks, such as ၑ.

The practice line takes the largest type with double line height. The line shrinks with the window and when the text is long. Mon lines wrap only at spaces. Use tabular numerals for live statistics.

## Layout

The tutor fills the window. An amber side panel holds the language switch, the seven stages and the ဟံသာ. Beside it, the practice line has the top and the keyboard sits on a stone tray at the bottom, with a hand on each side. It fits 1280 x 720 without scrolling.

At 760px and below, the side panel becomes a top bar, the stages move into the lesson list, and the hands, Shift letters and Tab, Caps and Return keys go away. Narrow the gaps between keys before reducing their height. The keyboard stays docked at the bottom of the screen while the text scrolls behind it, so no key is ever out of reach.

The other pages open on amber. Text pages put section headings on the left and text on the right, and stack them on a phone.

## Elevation & Depth

Surfaces are flat and separated by colour. Only keys have a lower edge, and only the settings panel casts a shadow.

## Shapes

Rounded controls sit inside larger rounded sheets. On small screens the key corners tighten to 6px. Hand outlines and toolbar icons use rounded strokes.

## Components

- **Actions.** Use amber with ink text for advancing, pale stone for retrying and transparent buttons for tools. Keyboard focus uses a dark amber outline with a 3px gap.
- **Course stages.** Seven stages in learning order, each with its count of finished lessons. The current one is white on the amber panel. Choosing a stage opens its lesson list.
- **Lesson list.** Number the lessons beside their Mon letter when a stage is arranged by letter, otherwise show titles with line counts. Done lessons use pale amber, started lessons have an amber outline, the current lesson is solid ink.
- **Reading.** Paragraphs and articles show up to seven lines as a page, with the keyboard hidden until asked for. With the keyboard, show three lines. On touch screens the keyboard starts open, because it is the only way to type.
- **Text credit.** Name the source under the exercise for proverbs and Mon Wikipedia text.
- **Line track.** Each segment is a button that opens its line. Finished lines are dark amber, the current one is taller and ink black.
- **Key sequence.** Show every key of the current syllable in typing order. Highlight the current key and dim the typed ones. Keep the row one fixed height on phones.
- **Wrong key.** Turn the pressed key red while the right key stays black. Say what was typed and which key to press.
- **Layout switch.** Mon Anonta and Mon A1 sit side by side above the keyboard.
- **Keyboard.** Pair the physical letter with the Mon glyph. The active key moves down slightly. Reduced motion removes transitions.
- **Keyboard on phones and tablets.** Keys type as soon as a finger lands, so two thumbs can overlap. The hands leave below 1100px, or 1200px on touch screens, to keep the keys wide. Up to 900px the keyboard is docked at the bottom, and the page moves by itself to keep the current letter above it. On a phone held sideways, a lesson puts the switches beside the keyboard, and a game puts its stage beside it.
- **Phone keyboard.** Touch screens under 600px wide, or 500px high, get the rows people type on in a real phone app: 11, 11 and 8 letters, then ၁၂၃, ၊, Space, ရ (Mon Anonta) or ာ (Mon A1). Keys are white with the Shift letter in the corner, because thumbs have no finger colours. One key is lit at a time: first ၁၂၃ or Shift if it is needed, then the letter. The letter shows large above the finger. "Phone keyboard" in Settings brings back the computer rows.
- **Finished lesson.** Praise first, numbers second. The young ဟံသာ floats down over the Balloons sky with the lesson's letters, then dances. Pressing it makes it hop. One star is for finishing, one for the accuracy goal and one for the speed goal. A star not earned yet says how to get it. "Next lesson" is always the main button. Buttons work before the animation ends, and with reduced motion nothing moves.
- **Letters round.** After an Alphabet, Vowels or Words lesson, 30 seconds of Balloons with up to 12 of the lesson's shortest items. Balloons that fly away come back. The round is not a best score and is not in History.
- **Results.** Under a finished lesson, and alone after a drill or a timed test. Speed is the largest number, then accuracy. Show the lesson text beside them with the missed syllables marked.
- **Games page.** One wide band for each game: name, what it trains, best score and Play, on the game's own background.
- **Games.** The game has the top of the window and the keyboard stays at the bottom. The keys to press and the finger hint sit in the bar above the keyboard, between the layout switch and the buttons. "Hide keyboard" leaves only that bar and gives the game the whole window.
- **Game over.** Score, record and Play again on the left. On the right, a sheet lists what was typed with the mistakes marked, and the ဟံသာ pair sits on top of it.
- **History.** Badges, one chart for speed and one for accuracy, then the last 50 results.
- **Download count.** Show the total as keys, one for each digit, in the colour of the finger that types it and with the Mon digit in the corner. The keys go down one by one when they come into view, and the last one goes down again after a download. Never show a made-up number.

## Do's and Don'ts

- Do keep the full Mon cluster together when highlighting a keystroke.
- Do pair each hand diagram with a written finger hint.
- Don't rely on color alone to identify a key.
- Don't animate the change between stage selections.
