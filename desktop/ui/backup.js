import { lessons, order, PRACTICE } from "./course.js";
import { mergeKeys } from "./data/key-stats.js";
import { countNew, isRecord, isSame, listOf, mergeFinished, mergeResults, mergeSessions, readProgressFile, recordOf, writeProgressFile } from "./data/progress-file.js";
import { mergeTests } from "./data/timed-test.js";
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

export function unpackProgress(contents) {
  const file = readProgressFile(contents, { canBeFinished: (id) => order.includes(id), isLesson });
  const fresh = !Object.keys(state.best).length && !state.history.length;
  const { best, history, keys, tests } = state;
  const nameOf = ({ at, lesson }) => `${at} ${lesson}`;
  const known = new Set(history.map(nameOf));
  if (fresh) {
    Object.assign(state.settings, knownSettings(file.settings));
    state.lastLesson = file.lesson ?? state.lastLesson;
  }
  state.best = mergeFinished(best, file.finished);
  state.history = mergeResults(history, file.results, HISTORY);
  state.sessions = mergeSessions(state.sessions, usableSessions(file.appSessions));
  state.keys = mergeKeys(state.keys, file.keys);
  state.tests = mergeTests(state.tests, file.tests);
  return {
    lessons: countNew(best, state.best),
    results: state.history.filter((row) => !known.has(nameOf(row))).length,
    scores: !isSame(keys, state.keys) || !isSame(tests, state.tests),
  };
}
