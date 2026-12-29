const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const root = join(__dirname, "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const json = (path) => JSON.parse(read(path));

const { tidy, typableGlyphs, wrap, MARKS_OUT_OF_ORDER } = runInNewContext(
  `${read("keymaps.js")}\n${read("mon-text.js")}\n({ tidy, typableGlyphs, wrap, MARKS_OUT_OF_ORDER })`,
  { window: {} },
);
const canType = (text) => [...text].every((glyph) => typableGlyphs.has(glyph));

const LETTERS = [..."ကခဂဃၚစဆဇၛညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠၜအၝ"];
const CLUSTER = /[က-ဪဿၐ-ၝ](?:္[က-အၐ-ၝ])*[ါ-း်-ှၞ-ၠ]*/gu;
const MEDIALS = "ျ-ှၞ-ၠ";
const CRUDE = /(?<![က-အၐ-ၝ])လိၚ်|ပထောၚ်သအိက်|မေထုန်/u;

const usable = (text) =>
  canType(text) && !MARKS_OUT_OF_ORDER.test(text) && !CRUDE.test(text);
const chunk = (items, size, least = 1) => {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  if (out.length > 1 && out.at(-1).length < least) {
    const rest = out.pop();
    out.at(-1).push(...rest);
  }
  return out;
};
const byLetter = (a, b) =>
  LETTERS.indexOf(a) - LETTERS.indexOf(b) || (a < b ? -1 : 1);

const book = json("corpus/proverbs.json");
const proverbs = book.proverbs
  .map((p) => ({ n: p.n, text: tidy(p.text) }))
  .filter((p) => usable(p.text) && !p.text.includes("("));
const words = Object.values(json("corpus/compiled/words-by-letter.json").letters)
  .flat()
  .map((w) => tidy(w.word))
  .filter((w) => usable(w) && !w.includes(" "));
const syllables = proverbs.flatMap((p) => p.text.match(CLUSTER) || []);

const stages = [
  ["alphabet", "Alphabet", "ဗျည်", "beginner"],
  ["vowels", "Vowels", "သွဵု", "beginner"],
  ["words", "Words", "ဝေါဟာရ", "beginner"],
  ["proverbs", "Proverbs", "ဂလာန်မန်", "intermediate"],
  ["sentences", "Sentences", "ဝါကျ", "intermediate"],
  ["paragraphs", "Paragraphs", "ပိုဒ်", "advanced"],
  ["articles", "Articles", "လိက်ပရေၚ်", "advanced"],
].map(([id, name, mon, level]) => ({ id, name, mon, level, groups: [] }));
const lessons = {};
const pages = {};
function add(stage, group, title, texts, extra = {}) {
  const lines = texts.map(tidy).filter(Boolean);
  const target = stages.find((s) => s.id === stage);
  let entry = target.groups.find((g) => g.name === group);
  if (!entry) target.groups.push((entry = { name: group, lessons: [] }));
  const number = target.groups.reduce((n, g) => n + g.lessons.length, 0) + 1;
  const id = stage + "-" + number;
  for (const line of lines)
    if (!canType(line)) throw new Error("Cannot type " + id + ": " + line);
  lessons[id] = { stage, title, lines, ...extra };
  entry.lessons.push(id);
}
const spread = (items, step) =>
  items.map((_, i) => items[(i * step) % items.length]);
const row = (items) => items.join(" ");

const rows = chunk(LETTERS, 5);
rows.forEach((letters, i) => {
  const [a, b, c, d, e] = letters;
  const lines = [
    row(letters),
    row(letters.flatMap((x) => [x, x])),
    row([a, b, a, b, c, d, c, d, e, a, e]),
    row([...letters].reverse()),
    row([...spread(letters, 2), ...spread(letters, 3)]),
  ];
  if (i) lines.push(row(spread([...rows[i - 1], ...letters], 3)));
  add("alphabet", "", row(letters), lines);
});
add("alphabet", "", "က – ၝ", [
  ...chunk(LETTERS, 10).map(row),
  ...chunk(spread(LETTERS, 8), 12).map(row),
]);

const signs = [..."ျြွှၞၟၠ"];
const carriers = (sign) => {
  const seen = {};
  for (const s of syllables)
    if (s[1] === sign) seen[s.slice(0, 2)] = (seen[s.slice(0, 2)] || 0) + 1;
  return Object.keys(seen)
    .filter((s) => seen[s] > 1)
    .sort(byLetterOf);
};
function byLetterOf(a, b) {
  return byLetter(a[0], b[0]) || (a < b ? -1 : 1);
}
const wordsWith = (test, count) =>
  [...new Set(words.filter(test))]
    .sort((a, b) => a.length - b.length || byLetterOf(a, b))
    .slice(0, count);
for (const pair of [signs.slice(0, 2), signs.slice(2, 4), signs.slice(4)]) {
  const lines = pair.flatMap((sign) => [
    row(carriers(sign).slice(0, 12)),
    row(wordsWith((w) => w[1] === sign && w.length <= 6, 8)),
  ]);
  add("alphabet", "", row(pair.map((s) => "က" + s)), lines);
}
const stacks = {};
for (const s of syllables) {
  const m = s.match(/^.္./u);
  if (m) stacks[m[0]] = (stacks[m[0]] || 0) + 1;
}
const common = Object.keys(stacks)
  .sort((a, b) => stacks[b] - stacks[a])
  .slice(0, 30)
  .sort(byLetterOf);
add("alphabet", "", row(common.slice(0, 5)), [
  ...chunk(common, 10).map(row),
  ...chunk(wordsWith((w) => w[1] === "္" && w.length <= 7, 14), 7).map(row),
]);
const finals = [..."ကၚစညတနပမဝဟအ"].map((c) => c + "်");
add("alphabet", "", row(finals.slice(0, 5)), [
  row(finals),
  ...chunk(finals, 3, 2).map((pair) =>
    row(
      pair.flatMap((f) =>
        wordsWith((w) => w.length === 3 && w.endsWith(f), 4),
      ),
    ),
  ),
]);
add("alphabet", "", "၁ – ၁၀", [
  "၁ ၂ ၃ ၄ ၅ ၆ ၇ ၈ ၉ ၁၀",
  "၁ ၁ ၂ ၂ ၃ ၃ ၄ ၄ ၅ ၅",
  "၆ ၆ ၇ ၇ ၈ ၈ ၉ ၉ ၀ ၀",
  "၁၀ ၂၅ ၃၆ ၄၇ ၅၈ ၆၉ ၇၀",
]);

const twelve = "အ အာ ဣ ဣဳ ဥ ဥူ ဨ အဲ ဩ အဴ အံ အး".split(" ");
add("vowels", "", "သွဵုမန် ၁၂", [
  row(twelve),
  row([...twelve].reverse()),
  row(spread(twelve, 5)),
]);
add("vowels", "", "က ကာ ကိ", [
  "က ကာ ကိ ကဳ ကု ကူ ကေ ကဲ ကော ကဴ ကံ ကး",
  "ခ ခါ ခိ ခဳ ခု ခူ ခေ ခဲ ခေါ ခဴ ခံ ခး",
  "ဂ ဂါ ဂိ ဂဳ ဂု ဂူ ဂေ ဂဲ ဂေါ ဂဴ ဂံ ဂး",
  "စ စာ စိ စဳ စု စူ စေ စဲ စော စဴ စံ စး",
]);
const plain = (s) =>
  s.replace(new RegExp("^.(?:္.)*[" + MEDIALS + "]*", "u"), "");
const hasVowel = (shapes) => (text) =>
  (text.match(CLUSTER) || []).some((s) => shapes.includes(plain(s)));
const sayingsWith = (shapes) =>
  proverbs
    .map((p) => p.text)
    .filter((text) => hasVowel(shapes)(text) && text.length < 30)
    .sort((a, b) => a.length - b.length)
    .slice(0, 2);
for (const shapes of [
  ["ာ", "ါ"],
  ["ိ"],
  ["ဳ", "ီ"],
  ["ု"],
  ["ူ"],
  ["ေ"],
  ["ဲ"],
  ["ော", "ေါ"],
  ["ဴ"],
  ["ံ"],
  ["း"],
  ["ဵု"],
  ["ို"],
  ["ီု"],
  ["ာဲ", "ုဲ"],
  ["ေံ", "ောံ"],
]) {
  const drills = [
    ...new Set(
      syllables.filter(
        (s) =>
          LETTERS.includes(s[0]) &&
          shapes.includes(plain(s)) &&
          !new RegExp("[္" + MEDIALS + "]", "u").test(s),
      ),
    ),
  ].sort(byLetterOf);
  const has = hasVowel(shapes);
  const examples = wordsWith((w) => has(w) && w.length > 2 && w.length < 8, 12);
  add("vowels", "", row(shapes.map((s) => (s === "ါ" ? "ဂါ" : s === "ေါ" ? "ခေါ" : "က" + s))), [
    ...chunk(drills.slice(0, 20), 10, 4).map(row),
    ...chunk(examples, 6, 3).map(row),
    ...sayingsWith(shapes),
  ]);
}
for (const [title, shape, lines] of [
  ["ကာံ", "ာံ", [
    "ကာံ စာံ ဍာံ တာံ နာံ မာံ ယာံ ရာံ လာံ သာံ",
    "ကျာံ ဂြာံ ဂွာံ စၞာံ ဒ္စာံ သၞာံ",
    "ဂတာံ စၞာံ ဗတာံ သၞာံ အနာံ အယာံ",
  ]],
  ["ကုံ", "ုံ", [
    "ကုံ ဂုံ စုံ တုံ ထုံ ဒုံ ပုံ ဘုံ လုံ အုံ",
    "ဂြုံ ဇြုံ တြုံ မၞုံ ရုံ သ္တုံ",
    "ဂအုံ ဇြုံ တြုံ ဒတုံ မၞုံ အလုံ",
  ]],
  ["ကောဲ", "ောဲ", [
    "ကောဲ စောဲ တောဲ ရောဲ လောဲ သောဲ",
    "ချောဲ ဂၠောဲ တ္ၜောဲ ပြောဲ မ္ၚောဲ သ္ၚောဲ",
    "စောဲ ဇမ္ၚောဲ တောဲလောဲ လောဲလောဲ လောဲသွာ သ္ၚောဲ",
  ]],
  ["ခေါဲ", "ေါဲ", [
    "ပေါ ပေါဲ ပေါ ပေါဲ ပေါ ပေါဲ",
    "ခပေါဲ ဂပေါဲ ပေါဲ လပေါဲ",
    "ဒက်ခပေါဲ ပေါဲကျာ် ပေါဲဇာတ် ပေါဲသဘၚ်",
  ]],
  ["ကိုဲ", "ိုဲ", [
    "ပို ပိုဲ ပို ပိုဲ ပို ပိုဲ",
    "ပိုဲ ယှိုဲ ဟိုဲ ၝိုဲ",
    "ဂကူပိုဲ ပိုဲဏအ် ပိုဲတအ် မန်ပိုဲ",
  ]],
  ["ကေုာံ", "ေုာံ", [
    "ကော ကောံ ကေုာံ ကော ကောံ ကေုာံ",
    "ကုံ ကာံ ကေုာံ ကုံ ကာံ ကေုာံ",
    "ဍုၚ် ကေုာံ ကွာန်",
    "မန် ကေုာံ ဗၟာ",
    "ဝၚ် ကေုာံ လိက်ပတ်",
    "သိပ္ပံ ကေုာံ သဘာဝ",
    "ဟိုတ် ကေုာံ ဖဵု",
    "အခိၚ် ကေုာံ ဒၞာဲ",
  ]],
])
  add("vowels", "", title, [...lines, ...sayingsWith([shape])]);
add("vowels", "", "ဣ ဥ ဨ ဩ", [
  "ဣ ဥ ဨ ဩ ဣ ဥ ဨ ဩ",
  ...["ဣ", "ဥ", "ဨ", "ဩ"].map((v) =>
    row(wordsWith((w) => w[0] === v, 5)),
  ),
]);
const sameVowels = "အ အာ အိ အဳ အု အူ အေ အဲ အော အဴ အံ အး"
  .split(" ")
  .flatMap((vowel, i) => [vowel, twelve[i]])
  .filter((vowel, i, all) => all.indexOf(vowel) === all.lastIndexOf(vowel));
add("vowels", "", "အ အာ ဣ ဣဳ", [
  row(twelve),
  ...chunk(twelve, 4).map((four) => row([...four, ...four])),
  row([...twelve].reverse()),
  row(spread(twelve, 5)),
  row(sameVowels),
  "အာဟာရ ဣစဳ ဂဥုဲ ဥူမတ် ဨကန် ဩဇာ အံက်",
]);

add("words", "တမ်", "တမ် 1", [
  "ကၠဵု ကၠိက် ကာလ ကမၠောန် ခေတ် ခန္ဓကာယ",
  "ဂကူ ဂကောံ ဂၠဴ ဂၠးတိ ၚေက် ၚုဟ်မး",
  "စၞစ စိုတ် စေတနာ ဆု ဇကု ဇၞော်မောဝ်",
  "ညးတအ် ဍာ် ဍုၚ် တၞံ တ္ၚဲ တိရစ္ဆာန်",
  "ထံက်ပၚ် ထ္ၜး ဒေသ ဒြပ် ဒြဟတ် ဓဝ် နဲကဲ",
  "ပညာ ပူဂိုလ် ပြကိုဟ် ဗၟာ ဗိသ္တာ ဘာ ဘာသာ",
  "မန် မၞိဟ် မုက်လိက် ယၟု ယေန်သၞာၚ် ရာဇဝၚ်",
  "လိက် လမျီု ဝဳကဳပဳဒဳယာ သတ် သၞာံ သာသနာ",
  "ဟီု ဟံသာဝတဳ ၜိုတ် အခိၚ် အရေဝ် အာဟာရ",
], { credit: "wiki" });
for (const letter of LETTERS) {
  const found = [...new Set(words.filter((w) => w[0] === letter))]
    .filter((w) => w.length > 2 && w.length < 12)
    .sort((a, b) => a.length - b.length || byLetterOf(a, b));
  if (found.length < 6) continue;
  chunk(chunk(found.slice(0, 96), found.length < 12 ? 3 : 6, 3).map(row), 6, 3).forEach((lines, i) =>
    add("words", letter, letter + " " + (i + 1), lines, {
      credit: "dictionary",
    }),
  );
}

const VOWEL_LETTERS = [..."ဣဥဨဩ"];
const WORDS_IN_LESSON = 36;
const known = new Set(
  Object.values(lessons)
    .filter(({ stage }) => stage === "words")
    .flatMap(({ lines }) => lines.join(" ").split(" ")),
);
const everyday = json("corpus/compiled/words-mondict.json").letters;
const wordStage = stages.find(({ id }) => id === "words");
for (const letters of [...LETTERS.map((letter) => [letter]), VOWEL_LETTERS]) {
  const found = letters
    .flatMap((letter) => Object.entries(everyday[letter] ?? {}))
    .sort(([, a], [, b]) => b - a)
    .map(([word]) => word)
    .filter((word) => usable(word) && !known.has(word));
  if (found.length < 6) continue;
  const name = row(letters);
  const before =
    wordStage.groups.find((group) => group.name === name)?.lessons.length ?? 0;
  chunk(found, WORDS_IN_LESSON, WORDS_IN_LESSON / 2).forEach((set, i) =>
    add(
      "words",
      name,
      name + " " + (before + i + 1),
      chunk(
        set.sort((a, b) => a.length - b.length || byLetterOf(a, b)),
        found.length < 12 ? 3 : 6,
        3,
      ).map(row),
      { credit: "mondict" },
    ),
  );
}
const groupOrder = ["တမ်", ...LETTERS, row(VOWEL_LETTERS)];
wordStage.groups.sort(
  (a, b) => groupOrder.indexOf(a.name) - groupOrder.indexOf(b.name),
);

for (const letter of book.letters) {
  const texts = [
    ...new Set(proverbs.filter((p) => p.n === letter.n).map((p) => p.text)),
  ];
  chunk(texts, 10, 4).forEach((lines, i) =>
    add("proverbs", letter.letter, letter.letter + " " + (i + 1), lines, {
      credit: "book",
    }),
  );
}

const index = json("corpus/articles/index.json");
const article = new Map(index.map((a) => [a.url, a]));
const page = (url) => {
  const a = article.get(url);
  pages[a.id] = a.title;
  return a.id;
};
const original = {
  intermediate: [
    "မ္ၚဵုရအဴ မသကလောကောဒေံတအ် ပ္ဍဲကဵုတ္ၚဲဏအ်",
    "ဂကောံမန်ပိုဲ ဂွံလုပ်သီု ရေၚ်သကအ် ပံၚ်ကောံ",
    "ပ္ဍဲကဵု လိက်ပတ်မန် နွံကဵု ဂလာန်ဇမၠိၚ်",
    "ပညာ ဒှ်အလုံ ညံၚ်ရဴ ဍာ်ဂၠိုၚ် သွက်ဂွံစသုၚ်",
    "မေတ္တာ ကေုာံ ကရုဏာ ဒှ်တမ် အဓိကပ္ဍဲကဵု ဘဝမၞိဟ်",
  ],
  advanced: [
    "ဘဝမၞိဟ်ဂှ် ဒှ်ဍာ်ဇမၠေအ် မွဲကရေက် တုဲ ပ္ဍဲကဵုလမျီုဂှ်",
    "နွံကဵု သဘၚ်ကမၠောန် ဗွဲမဂၠိုၚ် ယေန်သၞာၚ်မန်မဂွံဆက်ကၠောန်",
    "ကၠုၚ် နူကဵု အကြာဲဂမၠိုၚ်ဂှ် ဂလာန်ဇမၠိၚ် ကေုာံ ရုပ်ရဴ မဗဵုလဂူ",
    "နဲကဲ သိပ္ပံပရေၚ် မတိုန်ဗဂေတ် အာကၠုၚ်ဂှ် ကမၠောန်မွဲမွဲ ညံၚ်ရဴ",
    "ဂွံပြံၚ်လှာဲ ဗွဲမအရေဝ်ဂေါဝ် မဒက်ပ်တန် လဝ်လၟိုန်ကာလဂှ်",
    "ပ္ဍဲဂၠးတိပိုဲဝွံ ဍာ်နွံမံၚ် ၜိုတ် ၇၁% တုဲ ဗွဲမဂၠိုၚ်",
    "စၞစဗွဲမဂၠိုၚ်ဂှ် ကၠုၚ်နူကဵု တၞံသဘာဝ၊ တိရစ္ဆာန် ကေုာံ စၟမိုဟ်",
  ],
};
add("sentences", "တမ်", "တမ် 1", original.intermediate);
add("sentences", "တမ်", "တမ် 2", original.advanced);

const topics = ["animals", "plants", "culture", "geography", "kings", "education"];
const sentences = ["beginner", "intermediate"].flatMap(
  (level) => json("corpus/compiled/sentences-" + level + ".json").items,
);
for (const letter of LETTERS) {
  const pool = sentences.filter(
    (s) =>
      s.letter === letter &&
      topics.includes(s.topic) &&
      s.text.length <= 80 &&
      !/[("၀-၉:'-]/.test(s.text) &&
      usable(s.text),
  );
  const pick = (least, most) => {
    const seen = new Set();
    return pool
      .filter((s) => s.length >= least && s.length <= most)
      .filter((s) => !seen.has(s.url) && seen.add(s.url))
      .slice(0, 6);
  };
  [pick(18, 45), pick(46, 80)]
    .filter((set) => set.length > 2)
    .forEach((set, i) =>
      add("sentences", letter, letter + " " + (i + 1), set.map((s) => s.text), {
        credit: "wiki",
        pages: set.map((s) => page(s.url)),
      }),
    );
}

const ARTICLES = json("tools/articles.json");
const natural = new Set(
  ["beginner", "intermediate", "advanced"].flatMap((level) =>
    json("corpus/compiled/sentences-" + level + ".json").items.map((s) => s.text),
  ),
);
const topicNames = {
  animals: "Animals · တိရစ္ဆာန်",
  plants: "Plants · ရုက္ခဗေဒ",
  culture: "Culture · ယေန်သၞာၚ်မန်",
  geography: "Geography · ပထဝဳ",
  kings: "Mon kings · ဨကရာဇ်မန်",
  education: "Education · ပရေၚ်ပညာ",
};
const titleOrder = (a, b) => byLetterOf(a.title, b.title);
for (const topic of topics) {
  const seen = new Set();
  json("corpus/compiled/passages.json")
    .items.filter(
      (p) =>
        p.topic === topic &&
        p.length <= 600 &&
        !/[("]/.test(p.text) &&
        usable(p.text) &&
        !ARTICLES.includes(article.get(p.url).id) &&
        !seen.has(p.url) &&
        seen.add(p.url),
    )
    .slice(0, 12)
    .sort(titleOrder)
    .forEach((p) =>
      add(
        "paragraphs",
        topicNames[topic],
        p.title,
        p.text.split(/(?<=။) /u).flatMap((s) => wrap(s)),
        { credit: "wiki", pages: [page(p.url)] },
      ),
    );
}
for (const topic of topics) {
  index
    .filter((a) => ARTICLES.includes(a.id) && a.topics[0] === topic)
    .sort(titleOrder)
    .forEach((a) => {
      const text = read("corpus/articles/" + a.file).split("\n\n").slice(1).join("\n");
      const lines = text
        .split("\n")
        .filter((line) => !line.startsWith("="))
        .flatMap((line) => line.match(/[^။]+။/gu) || [])
        .map((s) => s.replace(/\s+/g, " ").trim())
        .filter((s) => natural.has(s) && usable(s))
        .flatMap((s) => wrap(s));
      add("articles", topicNames[topic], a.title, lines, {
        credit: "wiki",
        pages: [page(a.url)],
      });
    });
}

const entries = (object) =>
  Object.entries(object)
    .map(([key, value]) => "  " + JSON.stringify(key) + ": " + JSON.stringify(value))
    .join(",\n");
writeFileSync(
  join(root, "lessons.js"),
  "const stages = " +
    JSON.stringify(stages, null, 1) +
    ";\n\nconst pages = {\n" +
    entries(pages) +
    "\n};\n\nconst lessons = {\n" +
    entries(lessons) +
    "\n};\n",
);
for (const s of stages) {
  const ids = s.groups.flatMap((g) => g.lessons);
  console.log(
    s.name,
    ids.length + " lessons",
    ids.reduce((n, id) => n + lessons[id].lines.length, 0) + " lines",
    s.groups.length + " groups",
  );
}
