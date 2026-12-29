# Mon text corpus for the typing tutor

Collected 24 December 2026. Source material only: no app code uses it yet.

## Folders
- `compiled/starter-pack.md` - start here: a small pick per letter, in alphabetical order, to proofread
- `compiled/words-by-letter.json` - 1,995 words under the 35 Mon letters, shortest first, with English where Wiktionary has it
- `compiled/words-mondict.json` - 3,797 everyday words from MonDictDB, most used first, each with the number of texts it appears in. `tools/pick-dictionary-words.cjs` makes it
- `compiled/sentences-beginner.json` (1,394, up to 45 characters), `sentences-intermediate.json` (5,438, 46-100), `sentences-advanced.json` (4,749, 101-260) - sorted by first letter
- `compiled/passages.json` - 407 paragraphs of 150-700 characters
- `articles/` - 775 cleaned articles by topic, plus the human rights declaration; `index.json` lists them all
- `mon-corpus.zip` - backup of everything, plus the untouched originals in `raw/`
- `SOURCES.md` - licences, and more sources that were not copied

Topics: science 130, literature 117, plants 98, education 96, culture 65, history 51, geography 50, grammar 38, letters 36, animals 35, people 29, jataka 16, kings 14

## Changes made to the text
1. Every Burmese င became ၚ, including င် to ၚ် and င်္ to ၚ်္. The untouched originals are only in the zip.
2. Invisible characters removed, spaces tidied, ၊၊ changed to ။, doubled marks merged.
3. Mark order made consistent. ်ေ is stored in that order (as in ရှ်ေ), the more common order in the source articles.

## Left out of the compiled lists (still in `articles/`)
- Lines with Burmese-language wording, Latin or other scripts, or characters missing from the Mon Anonta keys
- Articles that look machine-translated, with a space after nearly every word
- Pali word-by-word commentary, war and party-politics articles, and ten rude or bodily words

These filters are automatic, so some bad lines will remain. A Mon reader should proofread anything before it becomes a lesson.

## Good to know when building lessons
- `a1: true` marks items that can also be typed on the Mon A1 layout (10,155 of 11,581 sentences).
- No words start with ဃ, ဎ or ဠ, and there are very few for ၛ, ဋ, ဏ, ဌ and ၝ. `words_containing_sparse_letters` lists words with those letters inside, where any exist.
- For words like ရှ်ေ, the tutor expects ေ after ်. In other words it lets the learner type ေ first. Decide which it should be before using such lines.
- Words with ၚ္ၚ (from င္ၚ, as in ၚ္ၚုဟ်) follow the replacement rule but should be checked.
