import { isContinuous, lessonIds, lessons, stages } from "../course.js";
import { duration, h, segments } from "../dom.js";
import { digits, stageName, t } from "../i18n.js";
import { shuffled } from "../shuffle.js";
import { recordKey, save, state } from "../store.js";
import { tick } from "../sound.js";
import { accuracyOf, layouts, physicalCode, Typist, wordsPerMinute } from "../typist.js";
import { guide, promptLine } from "./practice.js";

const MINUTES = [1, 3, 5];
const SOURCES = ["proverbs", "sentences", "articles"];
const LINES_PER_MINUTE = 40;
const choice = { minutes: 1, source: "proverbs" };

function testLines({ source, minutes }) {
  const ids = lessonIds(stages.find(({ id }) => id === source));
  const start = Math.floor(Math.random() * ids.length);
  const lines = [...ids.slice(start), ...ids.slice(0, start)].flatMap((id) => lessons[id].lines);
  return (isContinuous(ids[0]) ? lines : shuffled(lines)).slice(0, minutes * LINES_PER_MINUTE);
}

export function testView({ go, redraw }) {
  const limit = choice.minutes * 60000;
  const typist = new Typist({ lines: testLines(choice), layout: state.settings.layout, wrongKey: state.settings.wrongKey });
  let started = null;
  let result = null;
  let shift = false;

  const left = () => (started === null ? limit : Math.max(0, limit - (performance.now() - started)));

  function finish() {
    const spent = limit - left();
    const { keys, misses } = typist;
    result = { wpm: wordsPerMinute(keys, spent), accuracy: accuracyOf(keys, misses), complete: left() === 0, enough: keys >= 10 };
    const best = state.tests[choice.minutes];
    if (result.complete && result.enough && result.wpm > (best?.wpm || 0)) state.tests[choice.minutes] = { wpm: result.wpm, accuracy: result.accuracy };
    started = null;
    save();
    redraw();
  }

  function choose(name, value) {
    choice[name] = value;
    go("test");
  }

  const options = (list, name) => list.map((value) => ({ id: value, name: name(value) }));
  const best = (minutes) => {
    const score = state.tests[minutes];
    return h("span", {}, h("small", {}, t("minutes", minutes)), " ", score ? t("testResult", score.wpm, score.accuracy) : t("notTaken"));
  };

  const draw = () =>
    h("div", { class: "test" },
      h("header", { class: "page-head" },
        h("h1", {}, t("timedTest")),
        segments(t("course"), options(SOURCES, (id) => stageName(stages.find((stage) => stage.id === id))), choice.source, (value) => choose("source", value)),
        segments(t("timedTest"), options(MINUTES, (minutes) => t("minutes", minutes)), choice.minutes, (value) => choose("minutes", value))),
      h("section", { class: "test-panel" },
        h("div", { class: "test-clock" }, h("strong", { id: "clock" }, digits(duration(Math.ceil((result ? 0 : left()) / 1000) * 1000))), h("span", {}, result ? "" : t(started === null ? "clockStarts" : "clockRuns"))),
        result
          ? h("div", { class: "test-result" }, h("p", {}, result.enough ? t("testResult", result.wpm, result.accuracy) : t("testTooShort")), h("button", { class: "button light", onclick: () => go("test") }, t("newTest")))
          : h("div", { class: "test-lines" }, promptLine(typist), [1, 2, 3].map((ahead) => h("div", { class: "mon", lang: "mnw" }, typist.lines[typist.line + ahead] || ""))),
        !result && guide(typist, false)),
      h("footer", { class: "test-best" }, h("b", {}, t("yourBest")), MINUTES.map(best)));

  return {
    nav: "test",
    draw,
    leave: () => {},
    blur: () => { shift = false; if (started !== null) finish(); },
    tick: () => {
      if (started === null) return;
      if (left() === 0) return finish();
      document.getElementById("clock").textContent = digits(duration(Math.ceil(left() / 1000) * 1000));
    },
    keydown: (event) => {
      if (result) return false;
      if (event.key === "Shift") { shift = true; return true; }
      if (event.code === "Escape") { if (started !== null) finish(); return true; }
      if (event.code === "Backspace") { typist.erase(); redraw(); return true; }
      const code = physicalCode(event.code);
      if (!(code in layouts[typist.layout])) return false;
      if (event.repeat) return true;
      if (started !== null && left() === 0) { finish(); return true; }
      const now = performance.now();
      const pressed = typist.press(code, event.shiftKey || shift, now);
      if (!pressed) return true;
      started ??= now;
      recordKey(typist.layout, pressed.wanted, pressed.typed);
      if (state.settings.sounds) tick(pressed.right);
      if (pressed.done) finish();
      else redraw();
      return true;
    },
    keyup: (event) => { if (event.key === "Shift") shift = false; },
  };
}

