---
name: Mon Typing Tutor
description: Guided Mon keyboard practice with bilingual controls.
colors:
  amber: "#f5a81c"
  amber-pale: "#ffe3ab"
  accent: "#875000"
  cue: "#1e1a16"
  on-cue: "#ffc24a"
  ink: "#1e1a16"
  muted: "#655b4e"
  line: "#e8e0d0"
  paper: "#ffffff"
  wash: "#faf6ee"
  little: "#fce0e2"
  ring: "#ffedcb"
  middle: "#daf2df"
  left-index: "#d8ebff"
  right-index: "#e6e1ff"
typography:
  display:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "clamp(32px, 3.7vw, 48px)"
    fontWeight: 400
    lineHeight: 2
  headline:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "30px"
    fontWeight: 400
    lineHeight: 1.35
  body:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  label:
    fontFamily: "MyanSans, MonFallback, sans-serif"
    fontSize: "13px"
    fontWeight: 400
rounded:
  control: "9px"
  sheet: "19px"
  dialog: "20px"
spacing:
  sm: "4px"
  md: "8px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.amber}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px"
  button-secondary:
    backgroundColor: "#f1ebde"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px"
  level-selected:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.accent}"
    rounded: "{rounded.control}"
  exercise:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.sheet}"
    padding: "18px 26px 12px"
  layout-select:
    padding: "8px 24px 8px 0"
    textColor: "{colors.ink}"
  active-key:
    backgroundColor: "{colors.cue}"
    textColor: "{colors.on-cue}"
    rounded: "{rounded.control}"
---

# Design System: Mon Typing Tutor

## Overview

**Creative North Star: "Ink on amber"**

The colours come from the logo: a black ink engraving of the ဟံသာ on flat amber. White paper and a warm background frame the Mon text. Pastel keys show where each finger belongs.

A shared ink-black cue connects the current letter, its key and the finger to use. Bilingual labels keep the instructions close to the controls.

**Key Characteristics:**
- Generous space for stacked Mon glyphs
- Synchronized key and finger cues
- Compact bilingual controls

## Colors

### Primary
Amber marks the primary action and progress. Ink black with an amber letter marks the next key and the active finger, because an amber key would be lost beside the ring-finger keys. Completed text is dark amber. Errors pair red text with a pale red highlight.

### Secondary
Rose, amber and green identify little, ring and middle fingers. Blue and lavender distinguish the left and right index fingers.

### Neutral
Ink carries primary text. Muted brown-gray supports labels. Fine lines separate white sheets from the background wash.

**The shared cue rule.** Update the active key and finger together without a color fade.

## Typography

MyanSans Regular handles all English and Mon text, in one weight. Size and colour show what is important. Bold and Thin are not used, because only Regular has the corrected ၛ. Noto Sans Myanmar fills in letters MyanSans lacks, such as ၑ.

The practice line takes the largest type with double line height. Shorter desktop windows use a smaller prompt (38px or 34px). Longer passages use tighter word spacing. Use tabular numerals for live statistics.

## Layout

Center the workspace at up to 1000px. In shorter desktop windows reduce its cap to 920px or 860px. At 760px and below, use 95% width, stack the stages four across under the heading and move progress to a separate row. Narrow the gaps between keys before reducing their height.

## Elevation & Depth

Fine borders define the sheet. A subtle shadow distinguishes the selected level. Dialogs use a soft shadow and dim backdrop.

## Shapes

Rounded controls sit inside larger rounded sheets. On small screens the key corners tighten to 5px. Hand outlines and toolbar icons use rounded strokes.

## Components

- **Actions.** Use amber with ink text for advancing, pale stone for retrying and transparent buttons for tools. Keyboard focus uses a dark amber outline with a 3px gap.
- **Course stages.** Seven stages in learning order. Stack the Mon label below the English name. Set the selected option on white. Selecting the current stage opens its lesson list.
- **Lesson list.** Number the lessons beside their Mon letter when a stage is arranged by letter, otherwise show titles with line counts. Done lessons use pale amber and a check, started lessons have an amber outline, the current lesson is solid ink.
- **Reading ahead.** Paragraphs and articles show the next line in muted type below the current one.
- **Text credit.** Name the source under the exercise for proverbs and Mon Wikipedia text.
- **Line track.** Each segment is a button that opens its line. Finished lines are dark amber, the current one is taller and ink black.
- **Key sequence.** Show every key of the current syllable in typing order. Highlight the current key and dim the typed ones. Keep the row one fixed height on phones.
- **Wrong key.** Turn the pressed key red while the right key stays black.
- **Layout selector.** Keep the current layout visible alongside a centered chevron.
- **Keyboard.** Pair the physical letter with the Mon glyph. The active key moves down slightly. Reduced motion removes transitions.
- **Results.** Group speed, accuracy, time and errors in a two-column grid.

## Do's and Don'ts

- Do keep the full Mon cluster together when highlighting a keystroke.
- Do pair each hand diagram with a written finger hint.
- Don't rely on color alone to identify a key.
- Don't animate the change between stage selections.
