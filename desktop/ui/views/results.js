import { goalOf, lessonName, lessonTitle, nextLesson, PRACTICE, practiceFromWords, stageOf } from "../course.js";
import { button, duration, h, icon, mon } from "../dom.js";
import { digits, stageName, t } from "../i18n.js";
import { state } from "../store.js";
import { keysFor, wordsPerMinute } from "../typist.js";

const meter = (label, shown, value, goal, most, unit = "") => {
  const goalLabel = t("goalMark", `${digits(goal)}${unit}`);
  return (
  h("div", { class: "meter" },
    h("div", {}, h("b", {}, label), h("strong", {}, shown)),
    h("span", { class: "bar" }, h("i", { style: { width: `${Math.min(100, (100 * value) / most)}%` } }), h("em", { style: { left: `${(100 * goal) / most}%` } })),
    h("small", { style: { left: `${(100 * goal) / most}%` } }, goalLabel))
  );
};

const missedRow = ([syllable, { count }]) =>
  h("div", { class: "missed" }, mon(syllable),
    h("div", { class: "sequence" }, keysFor(state.settings.layout, syllable).map((key) => h("kbd", {}, `${key.shifted ? "Shift " : ""}${key.name}`, mon(key.glyph)))),
    h("small", {}, t("times", count)));

function speedTable(lines, lineStats) {
  const speeds = lineStats.map((stats) => (stats ? wordsPerMinute(stats.keys, stats.time) : 0));
  const typed = speeds.filter(Boolean);
  const most = Math.max(...typed, 1);
  const least = typed.length > 2 ? Math.min(...typed) : null;
  const slowest = speeds.indexOf(least);
  return h("table", { class: "table speeds" },
    h("tbody", {}, lines.map((line, index) => h("tr", { class: index === slowest ? "slowest" : "" },
      h("th", { scope: "row" }, mon(line)),
      h("td", {}, h("div", {}, h("i", { style: { width: `${(60 * speeds[index]) / most}%` } }), h("b", {}, digits(speeds[index])), index === slowest && h("small", {}, t("slowest"))))))));
}

export function resultsView({ go, params }) {
  const { id, wpm, accuracy, previous, time, missed, lines, lineStats } = params;
  const practice = id === PRACTICE;
  const goal = practice ? null : goalOf(stageOf(id).id);
  const met = goal && wpm >= goal.wpm && accuracy >= goal.accuracy;
  const worst = Object.entries(missed).sort((a, b) => b[1].count - a[1].count);
  const record = practice ? "" : previous === undefined ? t("firstTime") : wpm > previous ? t("newBest", previous) : t("previousBest", previous);
  const again = () => go("practice", { id });
  const onward = () => go("practice", { id: practice ? undefined : nextLesson(id) });
  const mistakes = () => { practiceFromWords(worst.map(([, { word }]) => word)); go("practice", { id: PRACTICE }); };
  const heading = practice ? t("practiceFinished") : t(met ? "goalMet" : "goalMissed", lessonTitle(id));
  const next = practice ? t("continue") : [t("nextLesson"), " ", mon(lessonName(nextLesson(id)))];
  return {
    full: true,
    node: h("div", { class: "results" },
      h("header", { class: "bar-top", "data-tauri-drag-region": true },
        h("button", { class: "back", onclick: () => (practice ? go("home") : go("lessons", { stage: stageOf(id).id })) }, icon("back"), practice ? t("course") : stageName(stageOf(id)))),
      h("main", {},
        h("section", { class: "summary" },
          h("h1", {}, heading),
          h("p", { class: "soft" }, t("finishedIn", lines.length, digits(duration(time))), " ", record, " ", goal && !met ? t("keepGoing") : ""),
          goal && meter(t("speed"), `${digits(wpm)} WPM`, wpm, goal.wpm, goal.wpm * 2),
          goal && meter(t("accuracy"), digits(`${accuracy}%`), accuracy, goal.accuracy, 100, "%"),
          h("div", { class: "actions" },
            button(next, onward, met || practice ? "" : "plain"),
            button(t("tryAgain"), again, met || practice ? "plain" : ""),
            worst.length > 0 && !practice && button(t("practiseMistakes"), mistakes, "plain")),
          h("h2", {}, t("missedMost")),
          worst.length ? worst.slice(0, 3).map(missedRow) : h("p", { class: "soft" }, t("noMistakes"))),
        h("section", { class: "scroll" }, h("h2", {}, t("lineSpeeds")), speedTable(lines, lineStats)))),
    keydown: (event) => {
      if (event.code !== "Enter" || event.repeat || event.target.closest("button")) return false;
      (met || practice ? onward : again)();
      return true;
    },
  };
}
