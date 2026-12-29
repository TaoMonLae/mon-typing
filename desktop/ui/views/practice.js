import { currentLesson, isContinuous, lessonName, lessons, lessonTitle, meetsGoal, nextLesson, PRACTICE, pages, stageOf } from "../course.js";
import { duration, h, icon, mon } from "../dom.js";
import { digits, stageName, t } from "../i18n.js";
import { activeFingers, activeKeys, drawHand, drawKeyboard } from "../keyboard.js";
import { openLink } from "../native.js";
import { shuffled } from "../shuffle.js";
import { tick } from "../sound.js";
import { recordKey, recordResult, save, saveNow, state } from "../store.js";
import { IDLE, keyFor, layouts, physicalCode, Typist } from "../typist.js";

const CREDITS = { book: "creditBook", wiki: "creditWiki", dictionary: "creditDictionary", mondict: "creditMondict" };

function openSession(id) {
  const { lines } = lessons[id];
  const saved = id === PRACTICE ? undefined : state.sessions[id];
  const fits = saved?.order?.length === lines.length && saved.line < lines.length && saved.finished.length < lines.length;
  const plain = lines.map((_, index) => index);
  const order = fits ? saved.order : state.settings.shuffle && !isContinuous(id) && id !== PRACTICE ? shuffled(plain) : plain;
  const typist = new Typist({
    lines: order.map((index) => lines[index]),
    layout: state.settings.layout,
    wrongKey: state.settings.wrongKey,
    saved: fits ? saved : undefined,
  });
  return { order, typist };
}

export function promptLine(typist) {
  const { cluster, offset } = typist.syllable;
  const { text } = typist;
  let start = 0;
  return h("div", { class: "prompt mon", lang: "mnw" }, text.split(/( )/).map((word) => {
    const from = start;
    const to = start + word.length;
    start = to;
    if (offset < from || offset >= to) return h("span", { class: `word${to <= offset ? " typed" : ""}` }, word);
    return h("span", { class: "word" },
      h("span", { class: "typed" }, text.slice(from, offset)),
      h("mark", { class: typist.error ? "wrong" : "" }, cluster === " " ? "\u00a0" : cluster),
      text.slice(offset + cluster.length, to));
  }));
}

function sequence(typist) {
  const { from, to } = typist.syllable;
  return h("div", { class: "sequence" }, typist.steps.slice(from, to).map(({ glyph }, index) => {
    const key = keyFor(typist.layout, glyph);
    const at = from + index;
    const status = at < typist.position ? "typed" : at > typist.position ? "" : typist.error ? "wrong" : "now";
    return h("kbd", { class: status }, `${key.shifted ? "Shift " : ""}${key.name === "Space" ? t("space") : key.name}`, glyph === " " ? null : mon(glyph));
  }));
}

function hint(typist, paused) {
  if (paused) return [t("paused"), t("resume")];
  const { name: key, shifted, finger, glyph: wanted } = typist.wanted;
  if (!typist.error) return t("fingerHint", { finger, key, shifted });
  if (typist.wrongKey === "backspace") return t("deleteHint", { typed: typist.error.typed });
  return t("wrongHint", { typed: typist.error.typed, wanted: wanted === " " ? t("space") : wanted, key: key === "Space" ? t("space") : key, shifted });
}

export function guide(typist, paused) {
  const [strong, rest] = hint(typist, paused);
  return h("div", { class: "guide" }, sequence(typist),
    h("p", { class: typist.error && !paused ? "wrong" : "", role: "status" }, h("b", {}, strong), " ", rest));
}

export function board(typist, { shift, press }) {
  const { settings } = state;
  const { wanted, error } = typist;
  const deleting = error && typist.wrongKey === "backspace";
  const lit = deleting ? [] : activeFingers(wanted);
  return h("section", { class: `tray${settings.hands ? "" : " no-hands"}`, "aria-label": t("hands") },
    settings.hands && drawHand("L", lit),
    drawKeyboard({
      layout: typist.layout,
      active: deleting ? ["Delete"] : activeKeys(wanted),
      wrong: error?.code,
      wrongGlyph: error?.typed,
      upper: shift,
      shiftLetters: settings.shiftLetters,
      press,
    }),
    settings.hands && drawHand("R", lit));
}

export function practiceView({ go, params, redraw }) {
  const id = lessons[params.id] ? params.id : currentLesson();
  const { order, typist } = openSession(id);
  const reading = isContinuous(id);
  let paused = false;
  let shift = false;
  let latched = false;
  let keyboardShown = !reading;
  if (id !== PRACTICE) state.lastLesson = id;

  const keep = () => {
    if (id !== PRACTICE && !typist.done && (typist.keys || typist.finished.length)) state.sessions[id] = { order, ...typist.snapshot() };
    save();
  };

  function finish() {
    typist.pause(performance.now());
    const { wpm, accuracy } = typist;
    const previous = state.best[id]?.wpm;
    if (id !== PRACTICE) {
      delete state.sessions[id];
      const met = meetsGoal(id, { wpm, accuracy });
      recordResult({ lesson: id, wpm, accuracy, met });
      if (met) state.lastLesson = nextLesson(id);
    }
    saveNow();
    go("results", { id, wpm, accuracy, previous, time: typist.time, missed: typist.missed, lines: typist.lines, lineStats: typist.lineStats });
  }

  function press(code) {
    if (code === "ShiftLeft" || code === "ShiftRight") {
      latched = !latched;
      return redraw();
    }
    paused = false;
    if (code === "Delete") {
      typist.erase();
      return redraw();
    }
    const result = typist.press(code, shift || latched, performance.now());
    latched = false;
    if (!result) return redraw();
    recordKey(typist.layout, result.wanted, result.typed);
    if (state.settings.sounds) tick(result.right);
    if (result.done) return finish();
    if (result.lineDone) keep();
    redraw();
  }

  function pause() {
    if (typist.lastKey === null || paused) return;
    typist.pause(performance.now());
    paused = true;
    keep();
    redraw();
  }

  const jump = (line) => {
    typist.goTo(line, performance.now());
    keep();
    redraw();
  };

  function progress() {
    const count = typist.lines.length;
    if (count > 16) return h("span", { class: "bar wide" }, h("i", { style: { width: `${(100 * typist.finished.length) / count}%` } }));
    return h("div", { class: "track" }, typist.lines.map((_, line) =>
      h("button", { class: line === typist.line ? "now" : typist.finished.includes(line) ? "done" : "", "aria-label": t("linePosition", line + 1, count), onclick: () => jump(line) }, h("i"))));
  }

  function text() {
    if (!reading) return [promptLine(typist), h("div", { class: "ahead mon", lang: "mnw" }, typist.lines[typist.line + 1] || "")];
    const from = Math.max(0, typist.line - (keyboardShown ? 1 : 3));
    const visible = typist.lines.slice(from, from + (keyboardShown ? 4 : 9));
    return h("div", { class: "passage" }, visible.map((line, index) =>
      from + index === typist.line
        ? promptLine(typist)
        : h("div", { class: `passage-line mon${typist.finished.includes(from + index) ? " typed" : ""}`, lang: "mnw" }, line)));
  }

  function credit() {
    const { credit: source, pages: articles } = lessons[id];
    if (!source) return null;
    const article = articles?.length === 1 ? articles[0] : articles?.[order[typist.line]];
    const url = article && source === "wiki" ? `https://mnw.wikipedia.org/?curid=${article}` : null;
    return url
      ? h("button", { class: "credit", title: pages[article], onclick: () => openLink(url) }, t(CREDITS[source]))
      : h("p", { class: "credit" }, t(CREDITS[source]));
  }

  const draw = () => {
    const now = performance.now();
    const back = () => (id === PRACTICE ? go("keys") : go("lessons", { stage: stageOf(id).id }));
    return h("div", { class: "practice" },
      h("header", { class: "bar-top", "data-tauri-drag-region": true },
        h("button", { class: "back", onclick: back }, icon("back"), id === PRACTICE ? t("practice") : [stageName(stageOf(id)), mon(lessonTitle(id))]),
        h("div", { class: "position", "data-tauri-drag-region": true }, h("span", {}, t("linePosition", typist.line + 1, typist.lines.length)), progress()),
        h("div", { class: "metrics" },
          h("span", {}, h("b", {}, digits(typist.wpm)), " WPM"),
          h("span", {}, h("b", {}, digits(`${typist.accuracy}%`)), ` ${t("right")}`),
          h("b", { id: "time" }, digits(duration(typist.elapsed(now))))),
        h("div", { class: "tools" },
          h("button", { class: "round", "aria-label": t("toggleHands"), title: t("toggleHands"), "aria-pressed": String(state.settings.hands), onclick: () => { state.settings.hands = !state.settings.hands; save(); redraw(); } }, icon("hand")),
          h("button", { class: "round", "aria-label": t("pause"), title: t("pause"), onclick: pause }, icon("pause")),
          h("button", { class: "round", "aria-label": t("restartLine"), title: t("restartLine"), onclick: () => { typist.restartLine(performance.now()); redraw(); } }, icon("restart")))),
      h("main", { class: `exercise${reading ? " reading" : ""}${paused ? " paused" : ""}` }, h("h1", { class: "unseen" }, lessonName(id)), text(), guide(typist, paused), credit(),
        reading && h("button", { class: "button plain keyboard-toggle", onclick: () => { keyboardShown = !keyboardShown; redraw(); } }, icon("keyboard"), t(keyboardShown ? "hideKeyboard" : "showKeyboard"))),
      keyboardShown && board(typist, { shift: shift || latched, press }));
  };

  return {
    full: true,
    draw,
    leave: () => { typist.pause(performance.now()); keep(); },
    blur: () => { shift = false; pause(); },
    tick: () => {
      const clock = document.getElementById("time");
      const now = performance.now();
      if (typist.lastKey !== null && now - typist.lastKey >= IDLE) return pause();
      if (clock && !paused) clock.textContent = digits(duration(typist.elapsed(now)));
    },
    keydown: (event) => {
      if (event.key === "Shift") {
        if (!event.repeat) { shift = true; redraw(); }
        return true;
      }
      if (event.code === "Escape") { pause(); return true; }
      if (event.code === "Backspace") { press("Delete"); return true; }
      const code = physicalCode(event.code);
      if (!(code in layouts[typist.layout])) return false;
      shift = event.shiftKey;
      if (!event.repeat) press(code);
      return true;
    },
    keyup: (event) => { if (event.key === "Shift") { shift = false; redraw(); } },
  };
}
