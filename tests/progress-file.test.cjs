const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const FILES = ["store.js", "keymaps.js", "lessons.js", "text.js", "progress-file.js", "goals.js", "key-stats.js", "timed-test.js", "word-parts.js", "games.js", "mon-text.js", "own-lessons.js", "course.js", "backup.js"];
const scripts = FILES.map((name) =>
  readFileSync(join(__dirname, "..", name), "utf8"),
);
const exported = "({ packProgress, unpackProgress, newSession, course, lessons, makeOwnLesson, registerOwnLessons })";
const { packProgress, unpackProgress, newSession, course, lessons, makeOwnLesson, registerOwnLessons } =
  runInNewContext(
    [
      'const THEME_KEY = "theme"; const BADGES = { first_complete: "", wpm_30: "" };',
      ...scripts,
      exported,
    ].join("\n"),
    { window: {}, localStorage: { getItem: () => null }, Date },
  );
const plain = (value) => JSON.parse(JSON.stringify(value));
const prefs = {
  layout: "anonta",
  language: "en",
  shuffle: false,
  audio: true,
  guide: true,
  upper: true,
  lesson: course[0],
};
const empty = () => ({ prefs, progress: {}, saves: {}, rows: [], badges: {}, keys: {}, tests: {}, own: [], games: {} });
const row = (lesson, day, wpm = 20) => ({
  lesson,
  dt: `2026-12-${day}T10:00:00.000Z`,
  wpm,
  acc: 95,
});
const learner = () => ({
  prefs: { ...prefs, layout: "a1", language: "mnw", lesson: "proverbs-3" },
  progress: { "alphabet-1": { wpm: 20, acc: 95, met: true }, "vowels-2": { wpm: 9, acc: 88 } },
  saves: {
    "proverbs-3": { ...newSession("proverbs-3"), index: 2, finished: [0, 1], done: 40, ms: 9000, attempts: 44, errors: [{ line: 0, at: 2 }] },
  },
  rows: [row("alphabet-1", 20), row("vowels-2", 21, 9)],
  badges: { first_complete: true },
  keys: { a1: { က: { hits: 9, misses: 1, recent: "1110", typed: { ခ: 1 } } } },
  tests: { 1: { wpm: 22, accuracy: 96 } },
  own: [],
  games: { balloons: { alphabet: 31 }, stack: { short: 18 } },
});

test("a progress file brings everything back to an empty browser", () => {
  const { added, ...restored } = plain(unpackProgress(packProgress(learner()), empty()));
  assert.deepEqual(restored, plain(learner()));
  assert.deepEqual(added, { lessons: 2, results: 2, own: 0, scores: true });
});

test("opening a file keeps better scores and adds nothing twice", () => {
  const here = {
    ...empty(),
    progress: { "alphabet-1": { wpm: 12, acc: 99 }, "words-1": { wpm: 15, acc: 90 } },
    rows: [row("words-1", 22, 15)],
  };
  const file = packProgress(learner());
  const once = plain(unpackProgress(file, here));
  assert.deepEqual(once.progress["alphabet-1"], { wpm: 20, acc: 99, met: true });
  assert.deepEqual(once.progress["words-1"], { wpm: 15, acc: 90 });
  assert.deepEqual(once.rows.map(({ lesson }) => lesson), ["alphabet-1", "vowels-2", "words-1"]);
  assert.equal(once.prefs.layout, "anonta");
  const twice = plain(unpackProgress(file, once));
  assert.deepEqual(twice.added, { lessons: 0, results: 0, own: 0, scores: false });
  assert.deepEqual(twice.rows, once.rows);
});

test("a teacher's own lessons travel with their results", () => {
  const own = makeOwnLesson("ဍုၚ်မန်", "မန် ကေုာံ ဗၟာ\nဍုၚ် ကေုာံ ကွာန်");
  registerOwnLessons([own]);
  const session = { ...newSession(own.id), index: 1, finished: [0], attempts: 9 };
  const teacher = {
    ...empty(),
    prefs: { ...prefs, lesson: own.id },
    progress: { [own.id]: { wpm: 30, acc: 97 } },
    saves: { [own.id]: session },
    rows: [row(own.id, 23, 30)],
    own: [own],
  };
  const file = packProgress(teacher);
  registerOwnLessons([]);
  const { added, ...restored } = plain(unpackProgress(file, empty()));
  assert.deepEqual(restored, plain(teacher));
  assert.equal(added.own, 1);
});

test("other files are refused", () => {
  const later = JSON.stringify({ app: "mon-typing-progress", version: 2 });
  for (const contents of ["", "hello", "[]", "null", '{"app":"other","version":1}', later])
    assert.throws(() => unpackProgress(contents, empty()), contents);
});

test("damaged parts of a file are left out", () => {
  const file = JSON.stringify({
    app: "mon-typing-progress",
    version: 1,
    lesson: "gone",
    settings: { layout: "toString", language: 5, sounds: "yes" },
    finished: { "alphabet-1": { wpm: 1e9, accuracy: -4 }, gone: { wpm: 1, accuracy: 1 }, "vowels-1": "x" },
    results: [null, {}, { lesson: "alphabet-1", wpm: 5, accuracy: 90, at: "soon" }, { lesson: "gone", wpm: 5, accuracy: 90, at: "2026-12-01" }],
    keys: { anonta: { က: { hits: -1, misses: 0 }, x: { hits: 1, misses: 0 } }, gone: { က: { hits: 1, misses: 0 } } },
    tests: { 1: { wpm: "fast", accuracy: 9 }, 9: { wpm: 90, accuracy: 9 } },
    ownLessons: [null, { title: 5, lines: ["မန်"] }, { title: "x", lines: ["hello"] }, { title: "x", lines: "မန်" }],
    badges: ["__proto__", "wpm_30", 7],
    websiteSessions: {
      "alphabet-1": { order: [0, 0, 1], index: 9 },
      "alphabet-2": { ...newSession("alphabet-2"), errors: [{ line: 99, at: 0 }, null, { line: 0, at: 1 }], extra: "x" },
      "alphabet-3": { ...newSession("alphabet-3"), ms: -5 },
    },
  });
  const { prefs: kept, progress, rows, badges, saves, keys, tests, own } = plain(unpackProgress(file, empty()));
  assert.deepEqual(kept, prefs);
  assert.deepEqual(progress, { "alphabet-1": { wpm: 999, acc: 0 } });
  assert.deepEqual([rows, keys, tests, own], [[], {}, {}, []]);
  assert.deepEqual(badges, { wpm_30: true });
  assert.deepEqual(Object.keys(saves), ["alphabet-2"]);
  assert.deepEqual(saves["alphabet-2"].errors, [{ line: 0, at: 1 }]);
  assert.equal(saves["alphabet-2"].order.length, lessons["alphabet-2"].lines.length);
  assert.ok(!("extra" in saves["alphabet-2"]));
});
