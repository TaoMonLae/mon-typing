const { execFileSync } = require("node:child_process");
const { readFileSync, readdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const root = join(__dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const [dictionary] = process.argv.slice(2);
if (!dictionary) {
  console.error("Usage: node tools/pick-dictionary-words.cjs <MonDictDB folder>");
  process.exit(1);
}

const { tidy, typableGlyphs, MARKS_OUT_OF_ORDER } = runInNewContext(
  `${read("keymaps.js")}\n${read("mon-text.js")}\n({ tidy, typableGlyphs, MARKS_OUT_OF_ORDER })`,
  { window: {} },
);

const HEADWORD = /^INSERT INTO `Word` .*? VALUES \(\d+, (?:NULL|\d+), '([^']*)'/gmu;
const MON_WORD = /^[က-အၐ-ၝဣ-ဪ][က-ဪါ-ှၐ-ၠ]*$/u;
const MON_RUN = /[က-ဪါ-ှၐ-ၠ]+/gu;
const SYLLABLE =
  /[က-ဪၐ-ၝ](?:္[က-အၐ-ၝ])*[ါ-း်-ှၞ-ၠ]*(?:[က-အၐ-ၝ](?:္[က-အၐ-ၝ])*[ျ-ှၞ-ၠ]*်[း]?)*/gu;
const NOT_FOR_LESSONS = new Set(
  "တကေတ် အိက် အိက်စိၚ် အိက်ထောံ သိုၚ်အိက် သံဝါသ ဗြဴစရာဲဍုၚ် မေထုန် မဆု မကြိုက် ဂရိုအ် ကၞံ တဏှာ ရာဂ လိၚ်".split(
    " ",
  ),
);
const LONGEST_WORD = 8;
const FEWEST_TEXTS = 3;
const FEWEST_PER_LETTER = 18;
const KEYS = [3, 11];

const headwords = new Set(
  [...readFileSync(join(dictionary, "sql/Word.sql"), "utf8").matchAll(HEADWORD)]
    .map(([, word]) => tidy(word))
    .filter(
      (word) =>
        MON_WORD.test(word) &&
        !MARKS_OUT_OF_ORDER.test(word) &&
        [...word].every((glyph) => typableGlyphs.has(glyph)),
    ),
);

function wordsIn(text) {
  const found = new Set();
  for (const [run] of text.matchAll(MON_RUN)) {
    const syllables = run.match(SYLLABLE) ?? [];
    let from = 0;
    while (from < syllables.length) {
      let to = Math.min(syllables.length, from + LONGEST_WORD);
      const word = () => syllables.slice(from, to).join("");
      while (to > from + 1 && !headwords.has(word())) to--;
      if (headwords.has(word())) found.add(word());
      from = to;
    }
  }
  return found;
}

const articles = readdirSync(join(root, "corpus/articles"), { recursive: true })
  .filter((file) => file.endsWith(".txt"))
  .map((file) => read(join("corpus/articles", file)));
const proverbs = JSON.parse(read("corpus/proverbs.json")).proverbs.map(
  ({ text }) => text,
);
const texts = new Map();
for (const text of [...articles, ...proverbs])
  for (const word of wordsIn(tidy(text)))
    texts.set(word, (texts.get(word) ?? 0) + 1);

const byUse = ([a, m], [b, n]) => n - m || a.length - b.length || (a < b ? -1 : 1);
const byLetter = Object.groupBy(
  [...texts]
    .filter(([word]) => !NOT_FOR_LESSONS.has(word))
    .filter(([word]) => word.length >= KEYS[0] && word.length <= KEYS[1])
    .sort(byUse),
  ([word]) => word[0],
);
const letters = Object.fromEntries(
  Object.keys(byLetter)
    .sort()
    .map((letter) => [
      letter,
      byLetter[letter]
        .filter(([, count], i) => count >= FEWEST_TEXTS || i < FEWEST_PER_LETTER)
        .reduce((all, [word, count]) => ({ ...all, [word]: count }), {}),
    ]),
);

const version = execFileSync("git", ["-C", dictionary, "rev-parse", "HEAD"])
  .toString()
  .trim();
writeFileSync(
  join(root, "corpus/compiled/words-mondict.json"),
  JSON.stringify(
    {
      source: "https://github.com/Barnista/MonDictDB",
      version,
      licence: "MIT",
      headwords: headwords.size,
      letters,
    },
    null,
    1,
  ) + "\n",
);
console.log(
  headwords.size + " headwords,",
  Object.values(letters).flatMap(Object.keys).length + " picked",
);
