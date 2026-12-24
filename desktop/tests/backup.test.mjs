import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

globalThis.window = {};
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { state } = await import("../ui/store.js");
const { packProgress, unpackProgress } = await import("../ui/backup.js");
const { lessons } = await import("../ui/course.js");

const reset = () => Object.assign(state, { lastLesson: null, sessions: {}, best: {}, history: [], keys: {}, tests: {} });
const result = (lesson, day) => ({ lesson, wpm: 20, accuracy: 95, at: `2026-12-${day}T10:00:00.000Z` });
const website = (parts) => JSON.stringify({ app: "mon-typing-progress", version: 1, ...parts });

beforeEach(reset);

test("a progress file brings everything back to a new computer", () => {
  const order = lessons["proverbs-3"].lines.map((_, index) => index);
  const learner = {
    lastLesson: "proverbs-3",
    best: { "alphabet-1": { wpm: 20, accuracy: 95 } },
    history: [result("alphabet-1", 20)],
    sessions: { "proverbs-3": { order, line: 1, finished: [0], keys: 30, misses: 2, time: 9000, missed: { က: { count: 2, word: "ကာ" } }, lineStats: [{ keys: 30, time: 9000 }] } },
    keys: { anonta: { က: { hits: 9, misses: 1, recent: "1110", typed: { ခ: 1 } } } },
    tests: { 1: { wpm: 22, accuracy: 96 } },
  };
  Object.assign(state, structuredClone(learner));
  const file = packProgress();
  reset();
  assert.deepEqual(unpackProgress(file), { lessons: 1, results: 1, scores: true });
  for (const [name, value] of Object.entries(learner)) assert.deepEqual(state[name], value, name);
  assert.deepEqual(unpackProgress(file), { lessons: 0, results: 0, scores: false });
});

test("a file from the website opens in the app", () => {
  const file = website({
    lesson: "words-1",
    settings: { layout: "a1", language: "mnw", sounds: false },
    finished: { "alphabet-1": { wpm: 14, accuracy: 92 } },
    results: [result("alphabet-1", 20)],
    websiteSessions: { "words-1": { order: [0], index: 0 } },
  });
  assert.deepEqual(unpackProgress(file), { lessons: 1, results: 1, scores: false });
  assert.deepEqual([state.lastLesson, state.settings.layout, state.settings.language, state.settings.sounds], ["words-1", "a1", "mnw", false]);
  assert.deepEqual(state.sessions, {});
});

test("damaged parts of a file are left out", () => {
  unpackProgress(website({
    appSessions: { "alphabet-1": { order: [1, 1], line: 0 }, "alphabet-2": 4 },
    keys: { anonta: { က: { hits: -1, misses: 0 }, x: { hits: 1, misses: 0 } }, gone: { က: { hits: 1, misses: 0 } } },
    tests: { 1: { wpm: "fast", accuracy: 9 }, 9: { wpm: 90, accuracy: 9 } },
  }));
  assert.deepEqual([state.sessions, state.keys, state.tests], [{}, {}, {}]);
  assert.throws(() => unpackProgress("{}"));
});
