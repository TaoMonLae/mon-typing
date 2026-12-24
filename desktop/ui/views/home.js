import { CONSONANTS, currentLesson, doneCount, lessonIds, lessons, lessonName, stages } from "../course.js";
import { h, icon, mon } from "../dom.js";
import { digits, stageName, t } from "../i18n.js";
import { fingerClass, fingerLegend } from "../keyboard.js";
import { isKnown, state } from "../store.js";
import { accuracyOf, keyFor, wordsPerMinute } from "../typist.js";

function continuePanel(go) {
  const id = currentLesson();
  const saved = state.sessions[id];
  const line = saved?.line ?? 0;
  const count = lessons[id].lines.length;
  return h("section", { class: "panel" },
    h("h1", {}, lessonName(id)),
    h("p", { class: "panel-line mon", lang: "mnw" }, lessons[id].lines[line]),
    h("div", { class: "panel-actions" },
      h("button", { class: "button light", onclick: () => go("practice", { id }) }, saved ? t("continue") : t("start")),
      h("span", {}, t("linePosition", line + 1, count)),
      h("span", {}, saved?.keys ? t("soFar", wordsPerMinute(saved.keys, saved.time), accuracyOf(saved.keys, saved.misses)) : t("readyToStart"))));
}

function stageRow(stage, go) {
  const count = lessonIds(stage).length;
  const done = doneCount(stage);
  return h("button", { class: "stage", onclick: () => go("lessons", { stage: stage.id }) },
    h("span", { class: "stage-name" }, h("b", {}, stageName(stage)), h("small", {}, t(stage.level))),
    h("span", { class: "bar" }, h("i", { style: { width: done ? `max(5px, ${(100 * done) / count}%)` : "0" } })),
    h("span", { class: "stage-count" }, done === count ? t("allDone", count) : t("outOf", done, count)),
    icon(done === count ? "check" : "forward"));
}

function letterTile(letter) {
  const key = keyFor(state.settings.layout, letter);
  const known = isKnown(state.settings.layout, letter);
  return h("div", { class: `letter ${known ? fingerClass(key.code) : "unknown"}` },
    h("span", { class: "key-name" }, `${key.shifted ? "Shift " : ""}${key.name}`),
    mon(letter));
}

export function homeView({ go }) {
  const known = CONSONANTS.filter((letter) => isKnown(state.settings.layout, letter)).length;
  return {
    nav: "home",
    node: h("div", { class: "home" },
      h("div", { class: "home-course" },
        continuePanel(go),
        h("section", {}, h("h2", {}, t("sevenStages")), h("div", { class: "stages" }, stages.map((stage) => stageRow(stage, go))))),
      h("section", { class: "home-letters" },
        h("h2", {}, t("knownLetters", known, CONSONANTS.length)),
        h("p", { class: "soft" }, t("knownRule")),
        h("div", { class: "letters" }, CONSONANTS.map(letterTile)),
        fingerLegend())),
    title: digits(t("course")),
  };
}
