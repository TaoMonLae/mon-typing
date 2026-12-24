import { layouts } from "./data/keymaps.js";
import { loadState, saveState, setStateAside } from "./native.js";

const RECENT = 20;
export const HISTORY = 200;

const defaults = () => ({
  settings: {
    language: null,
    layout: "anonta",
    welcomed: false,
    wrongKey: "wait",
    hands: true,
    shiftLetters: true,
    sounds: true,
    shuffle: false,
    textSize: "medium",
    appearance: "system",
  },
  lastLesson: null,
  sessions: {},
  best: {},
  history: [],
  keys: {},
  tests: {},
});

export const state = defaults();

let timer;
let onSaveError = () => {};
export const reportSaveErrors = (handler) => (onSaveError = handler);

const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

export async function restore() {
  let saved;
  try {
    saved = JSON.parse(await loadState());
  } catch {
    await setStateAside().catch(onSaveError);
    return false;
  }
  if (!isRecord(saved)) return true;
  const base = defaults();
  for (const key of ["sessions", "best", "keys", "tests"]) if (isRecord(saved[key])) state[key] = saved[key];
  if (Array.isArray(saved.history)) state.history = saved.history;
  state.lastLesson = saved.lastLesson ?? null;
  state.settings = { ...base.settings, ...saved.settings };
  if (!Object.hasOwn(layouts, state.settings.layout)) state.settings.layout = base.settings.layout;
  return true;
}

export function saveNow() {
  clearTimeout(timer);
  timer = undefined;
  return saveState(JSON.stringify(state)).catch(onSaveError);
}

export function save() {
  timer ??= setTimeout(saveNow, 400);
}

export function recordKey(layout, wanted, typed) {
  const glyphs = (state.keys[layout] ??= {});
  const entry = (glyphs[wanted] ??= { hits: 0, misses: 0, recent: "", typed: {} });
  const right = typed === wanted;
  if (right) entry.hits += 1;
  else {
    entry.misses += 1;
    if (typed) entry.typed[typed] = (entry.typed[typed] || 0) + 1;
  }
  entry.recent = (entry.recent + (right ? "1" : "0")).slice(-RECENT);
}

export function isKnown(layout, glyph) {
  const recent = state.keys[layout]?.[glyph]?.recent || "";
  return recent.length === RECENT && [...recent].filter((mark) => mark === "1").length >= RECENT - 1;
}

export function recordResult({ lesson, wpm, accuracy }) {
  const best = state.best[lesson];
  state.best[lesson] = {
    wpm: Math.max(wpm, best?.wpm || 0),
    accuracy: Math.max(accuracy, best?.accuracy || 0),
  };
  state.history = [...state.history, { lesson, wpm, accuracy, at: new Date().toISOString() }].slice(-HISTORY);
}
