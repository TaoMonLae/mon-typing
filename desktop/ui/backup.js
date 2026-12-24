import { lessons, order, PRACTICE } from "./course.js";
import { countNew, isRecord, listOf, mergeFinished, mergeResults, mergeSessions, readProgressFile, recordOf, writeProgressFile } from "./data/progress-file.js";
import { LANGUAGES } from "./i18n.js";
import { HISTORY, state } from "./store.js";
import { layouts } from "./typist.js";

const SHARED_SETTINGS = ["layout", "language", "shuffle", "sounds", "hands", "shiftLetters"];
const isCount = (value) => Number.isFinite(value) && value >= 0;
const isLesson = (id) => id === PRACTICE || order.includes(id);

export function packProgress() {
  return writeProgressFile({
    lesson: state.lastLesson,
    settings: Object.fromEntries(SHARED_SETTINGS.map((name) => [name, state.settings[name]])),
    finished: state.best,
    results: state.history,
    appSessions: state.sessions,
    keys: state.keys,
    tests: state.tests,
  });
}

function knownSettings(settings) {
  const known = Object.fromEntries(SHARED_SETTINGS
    .filter((name) => name === "language" || typeof settings[name] === typeof state.settings[name])
    .map((name) => [name, settings[name]]));
  if (!Object.hasOwn(layouts, known.layout)) delete known.layout;
  if (!LANGUAGES.some(({ id }) => id === known.language)) delete known.language;
  return known;
}

function usableSession(saved, id) {
  const size = lessons[id].lines.length;
  const isLine = (value) => Number.isInteger(value) && value >= 0 && value < size;
  const fits =
    isRecord(saved) &&
    listOf(saved.order).length === size && new Set(saved.order).size === size && saved.order.every(isLine) &&
    isLine(saved.line) &&
    Array.isArray(saved.finished) && saved.finished.length < size && saved.finished.every(isLine) &&
    [saved.keys, saved.misses, saved.time].every(isCount);
  if (!fits) return null;
  const { order: lines, line, finished, keys, misses, time } = saved;
  const missed = Object.fromEntries(Object.entries(recordOf(saved.missed))
    .filter(([, entry]) => isCount(entry?.count) && typeof entry.word === "string")
    .map(([cluster, { count, word }]) => [cluster, { count, word }]));
  const lineStats = Array.from(listOf(saved.lineStats).slice(0, size), (stats) =>
    isCount(stats?.keys) && isCount(stats.time) ? { keys: stats.keys, time: stats.time } : undefined);
  return { order: lines, line, finished, keys, misses, time, missed, lineStats };
}

function usableSessions(sessions) {
  return Object.fromEntries(order
    .map((id) => [id, usableSession(sessions[id], id)])
    .filter(([, session]) => session));
}

function usableKey(entry) {
  if (!isRecord(entry) || !isCount(entry.hits) || !isCount(entry.misses)) return null;
  const typed = Object.fromEntries(Object.entries(recordOf(entry.typed)).filter(([, count]) => isCount(count)));
  const recent = /^[01]{0,20}$/.test(entry.recent) ? entry.recent : "";
  return { hits: entry.hits, misses: entry.misses, recent, typed };
}

function mergeKeys(added) {
  for (const [layout, map] of Object.entries(layouts)) {
    const glyphs = new Set(Object.values(map).flat());
    for (const [glyph, entry] of Object.entries(recordOf(added[layout]))) {
      const key = glyphs.has(glyph) && usableKey(entry);
      const here = state.keys[layout]?.[glyph];
      const typedHere = here ? here.hits + here.misses : 0;
      if (key && key.hits + key.misses > typedHere) (state.keys[layout] ??= {})[glyph] = key;
    }
  }
}

function mergeTests(added) {
  for (const minutes of [1, 3, 5]) {
    const { wpm, accuracy } = recordOf(added[minutes]);
    if (isCount(wpm) && isCount(accuracy) && wpm > (state.tests[minutes]?.wpm || 0)) state.tests[minutes] = { wpm, accuracy };
  }
}

export function unpackProgress(contents) {
  const file = readProgressFile(contents, { course: order, isLesson });
  const fresh = !Object.keys(state.best).length && !state.history.length;
  const { best, history } = state;
  const nameOf = ({ at, lesson }) => `${at} ${lesson}`;
  const known = new Set(history.map(nameOf));
  if (fresh) {
    Object.assign(state.settings, knownSettings(file.settings));
    state.lastLesson = file.lesson ?? state.lastLesson;
  }
  state.best = mergeFinished(best, file.finished);
  state.history = mergeResults(history, file.results, HISTORY);
  state.sessions = mergeSessions(state.sessions, usableSessions(file.appSessions));
  mergeKeys(file.keys);
  mergeTests(file.tests);
  return {
    lessons: countNew(best, state.best),
    results: state.history.filter((row) => !known.has(nameOf(row))).length,
  };
}
