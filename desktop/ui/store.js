import { countKey, isKnownKey } from "./data/key-stats.js";
import { layouts } from "./data/keymaps.js";
import { loadState, saveState, setStateAside } from "./native.js";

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

export const recordKey = (layout, wanted, typed) => countKey((state.keys[layout] ??= {}), wanted, typed);

export const isKnown = (layout, glyph) => isKnownKey(state.keys[layout]?.[glyph]);

export function recordResult({ lesson, wpm, accuracy, met }) {
  const best = state.best[lesson];
  state.best[lesson] = {
    wpm: Math.max(wpm, best?.wpm || 0),
    accuracy: Math.max(accuracy, best?.accuracy || 0),
    ...((met || best?.met) && { met: true }),
  };
  state.history = [...state.history, { lesson, wpm, accuracy, at: new Date().toISOString() }].slice(-HISTORY);
}
