const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const FILES = ["keymaps.js", "lessons.js", "progress-file.js", "goals.js", "key-stats.js", "timed-test.js"];
const scripts = FILES.map((name) =>
  readFileSync(join(__dirname, "..", name), "utf8"),
);
const rules = runInNewContext(
  [
    ...scripts,
    "({ GOALS, reachesGoal, starsFor, stages, lessons, countKey, isKnownKey, weakestKeys, weakKeysHeading, heatOf, missRateOfKey, keyDrill, TEST_SOURCES, testLines, mergeTests })",
  ].join("\n"),
  { window: {} },
);
const plain = (value) => JSON.parse(JSON.stringify(value));
const type = (glyphs, wanted, typed, times) => {
  for (let i = 0; i < times; i++) rules.countKey(glyphs, wanted, typed);
};

test("every stage has a goal that needs both speed and accuracy", () => {
  assert.deepEqual(
    Object.keys(rules.GOALS),
    plain(rules.stages.map(({ id }) => id)),
  );
  const goal = plain(rules.GOALS.words);
  assert.ok(rules.reachesGoal(goal, goal));
  assert.ok(!rules.reachesGoal(goal, { ...goal, wpm: goal.wpm - 1 }));
  assert.ok(!rules.reachesGoal(goal, { ...goal, accuracy: goal.accuracy - 1 }));
});

test("weak keys come out worst first, with the usual mistake", () => {
  const glyphs = {};
  type(glyphs, "က", "က", 9);
  type(glyphs, "က", "ခ", 1);
  type(glyphs, "မ", "မ", 3);
  type(glyphs, "မ", "န", 3);
  type(glyphs, "တ", "ထ", 4);
  type(glyphs, " ", "က", 20);
  const weak = plain(rules.weakestKeys(glyphs));
  assert.deepEqual(weak, [
    { glyph: "မ", percent: 50, typed: "န" },
    { glyph: "က", percent: 10, typed: "ခ" },
  ]);
  assert.equal(rules.weakKeysHeading("anonta", weak), "weakKeys");
  assert.equal(rules.weakKeysHeading("anonta", []), "strongKeys");
  const shift = [{ glyph: "ဂ", percent: 9, typed: "၈" }];
  assert.equal(rules.weakKeysHeading("anonta", shift), "shiftMistakes");
});

test("a key is known after 19 right presses in the last 20", () => {
  const glyphs = {};
  type(glyphs, "က", "ခ", 5);
  type(glyphs, "က", "က", 18);
  assert.ok(!rules.isKnownKey(glyphs["က"]));
  type(glyphs, "က", "က", 1);
  assert.ok(rules.isKnownKey(glyphs["က"]));
  assert.ok(!rules.isKnownKey(undefined));
});

test("a key is coloured by its worse letter", () => {
  const glyphs = {};
  type(glyphs, "၈", "၈", 10);
  assert.equal(rules.heatOf(rules.missRateOfKey(glyphs, ["၈", "ဂ"])).name, "low");
  type(glyphs, "ဂ", "၈", 5);
  assert.equal(rules.heatOf(rules.missRateOfKey(glyphs, ["၈", "ဂ"])).name, "most");
  assert.equal(rules.heatOf(rules.missRateOfKey(glyphs, ["မ", "ၟ"])).name, "none");
});

test("each test has enough different lines for a fast typist", () => {
  for (const source of rules.TEST_SOURCES) {
    const ids = rules.stages.find(({ id }) => id === source).groups.flatMap((group) => group.lessons);
    const lines = rules.testLines(ids.map((id) => rules.lessons[id]), 5, (all) => all);
    const keys = lines.reduce((sum, { text }) => sum + text.length, 0);
    assert.ok(keys > 5 * 5 * 150, `${source} has ${keys} keys`);
  }
});

test("the best test is kept for each length", () => {
  const here = { 1: { wpm: 20, accuracy: 90 } };
  const added = { 1: { wpm: 18, accuracy: 99 }, 3: { wpm: 15, accuracy: 95 } };
  assert.deepEqual(plain(rules.mergeTests(here, added)), {
    1: { wpm: 20, accuracy: 90 },
    3: { wpm: 15, accuracy: 95 },
  });
});

test("finishing always earns a star, and each goal earns its own", () => {
  const earned = (wpm, accuracy) =>
    plain(rules.starsFor(rules.GOALS.alphabet, { wpm, accuracy })).filter((star) => star.earned).map(({ key }) => key);
  assert.deepEqual(earned(1, 10), ["finished"]);
  assert.deepEqual(earned(12, 89), ["finished", "speed"]);
  assert.deepEqual(earned(11, 90), ["finished", "accuracy"]);
  assert.deepEqual(earned(12, 90), ["finished", "accuracy", "speed"]);
});
