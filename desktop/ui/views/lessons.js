import { currentLesson, goalOf, lessons, lessonTitle, stages, stageOf } from "../course.js";
import { h, icon, mon } from "../dom.js";
import { digits, groupName, stageName, t } from "../i18n.js";
import { state } from "../store.js";

function lessonRow(id, go) {
  const best = state.best[id];
  const started = state.sessions[id];
  const open = () => go("practice", { id });
  return h("tr", { class: started ? "current" : "", onclick: open },
    h("th", { scope: "row" }, mon(lessonTitle(id))),
    h("td", { class: "first-line" }, mon(lessons[id].lines[0])),
    h("td", {}, best ? digits(best.wpm) : ""),
    h("td", {}, best ? digits(`${best.accuracy}%`) : ""),
    h("td", {}, h("button", { class: "row-action", onclick: (event) => { event.stopPropagation(); open(); } },
      started ? t("continue") : best ? [icon("check"), t("done")] : t("start"))));
}

const lessonTable = (ids, go) =>
  h("table", { class: "table lessons-table" },
    h("thead", {}, h("tr", {}, ["lesson", "firstLine", "speed", "accuracy"].map((key) => h("th", { scope: "col" }, t(key))), h("th", { scope: "col" }))),
    h("tbody", {}, ids.map((id) => lessonRow(id, go))));

function letterChooser(stage, selected, choose) {
  return h("aside", { class: "chooser" },
    h("div", { class: "chooser-grid" }, stage.groups.map((group, index) =>
      h("button", { "aria-pressed": String(index === selected), "aria-label": `${group.name}, ${group.lessons.length}`, onclick: () => choose(index) },
        mon(group.name), h("small", {}, digits(group.lessons.length))))),
    h("p", { class: "soft" }, t("lettersNote")));
}

export function lessonsView({ go, params }) {
  const stage = stages.find(({ id }) => id === params.stage) || stageOf(currentLesson());
  const byLetter = stage.groups.length > 1 && !stage.groups.some((group) => group.name.includes(" · "));
  const started = stage.groups.findIndex((group) => group.lessons.some((id) => state.sessions[id]));
  const selected = params.group ?? Math.max(0, started);
  const goal = goalOf(stage.id);
  const content = byLetter
    ? [
        letterChooser(stage, selected, (group) => go("lessons", { stage: stage.id, group })),
        h("section", { class: "scroll" }, lessonTable(stage.groups[selected].lessons, go)),
      ]
    : h("section", { class: "scroll" }, stage.groups.map((group) => [group.name && h("h2", {}, groupName(group.name)), lessonTable(group.lessons, go)]));
  return {
    nav: "home",
    node: h("div", { class: "lessons" },
      h("header", { class: "page-head" },
        h("button", { class: "round", "aria-label": t("back"), onclick: () => go("home") }, icon("back")),
        h("h1", {}, stageName(stage)),
        h("span", { class: "soft" }, t("goal", goal.wpm, goal.accuracy))),
      h("div", { class: "lessons-body" }, content)),
  };
}
