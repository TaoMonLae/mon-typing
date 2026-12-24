import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

const KEY = "mon-typing-state";
const stored = new Map();
globalThis.window = {};
globalThis.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };

const { restore, saveNow, state } = await import("../ui/store.js");
const { currentLesson, lessons, meetsGoal, PRACTICE, practiceFromGlyphs } = await import("../ui/course.js");

beforeEach(() => stored.clear());

test("a damaged progress file is kept, not written over", async () => {
  const damaged = '{"best":{"alph';
  stored.set(KEY, damaged);
  assert.equal(await restore(), false);
  await saveNow();
  assert.equal(stored.get(`${KEY}-damaged`), damaged);
});

test("missing or misshapen parts of a progress file do not stop the app", async () => {
  stored.set(KEY, JSON.stringify({ settings: { layout: "unicode" }, keys: null, sessions: [], history: "x", lastLesson: "gone" }));
  assert.equal(await restore(), true);
  assert.deepEqual([state.keys, state.sessions, state.history, state.settings.layout], [{}, {}, [], "anonta"]);
  assert.equal(currentLesson(), "alphabet-1");
});

test("goals need both speed and accuracy", () => {
  assert.ok(meetsGoal("alphabet-1", { wpm: 12, accuracy: 90 }));
  assert.ok(!meetsGoal("alphabet-1", { wpm: 40, accuracy: 89 }));
});

test("weak digits can be practised although no word contains them", () => {
  practiceFromGlyphs(["၅", "က"]);
  assert.equal(lessons[PRACTICE].lines[0], "၅ ၅ ၅ ၅ ၅");
  assert.ok(lessons[PRACTICE].lines[1].includes("က"));
});
