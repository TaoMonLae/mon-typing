import { packProgress, unpackProgress } from "../backup.js";
import { button, h, segments } from "../dom.js";
import { digits, LANGUAGES, t } from "../i18n.js";
import { progressFileName } from "../data/progress-file.js";
import { openLink, openProgressFile, saveProgressFile } from "../native.js";
import { save, saveNow, state } from "../store.js";

export const LAYOUTS = [{ id: "anonta", name: "Mon Anonta" }, { id: "a1", name: "Mon A1" }];

const FILE_STATUS = "fileStatus";

function sayFileStatus(message) {
  document.getElementById(FILE_STATUS)?.replaceChildren(digits(message));
}

async function saveFile() {
  try {
    if (await saveProgressFile(progressFileName(), packProgress())) sayFileStatus(t("fileSaved"));
  } catch {
    sayFileStatus(t("fileNotSaved"));
  }
}

async function openFile(applySettings) {
  let added;
  try {
    const contents = await openProgressFile();
    if (!contents) return;
    added = unpackProgress(contents);
  } catch {
    sayFileStatus(t("fileWrong"));
    return;
  }
  saveNow();
  applySettings();
  if (added.lessons || added.results) sayFileStatus(t("fileAdded", added));
  else sayFileStatus(t(added.scores ? "fileScores" : "fileNothingNew"));
}

export function settingsView({ applySettings }) {
  const { settings } = state;
  const change = (name) => (value) => {
    settings[name] = value;
    save();
    applySettings();
  };
  const row = (label, control, note) => h("div", { class: "setting" }, h("div", {}, h("b", {}, label), note && h("p", { class: "soft" }, note)), control);
  const pick = (key, name, options) => segments(t(key), options, settings[name], change(name));
  const flip = (key, name) => h("button", { class: "switch", role: "switch", "aria-label": t(key), "aria-checked": String(settings[name]), onclick: () => change(name)(!settings[name]) }, h("i"));
  const options = (...keys) => keys.map((key) => ({ id: key, name: t(key) }));
  return {
    nav: "settings",
    node: h("div", { class: "settings scroll" },
      h("h1", {}, t("settings")),
      row(t("interfaceLanguage"), segments(t("interfaceLanguage"), LANGUAGES, settings.language, change("language"))),
      row(t("keyboard"), pick("keyboard", "layout", LAYOUTS)),
      row(t("wrongKeyRule"), pick("wrongKeyRule", "wrongKey", options("wait", "backspace")), t("wrongKeyNote")),
      row(t("hands"), flip("hands", "hands")),
      row(t("shiftLetters"), flip("shiftLetters", "shiftLetters")),
      row(t("sounds"), flip("sounds", "sounds")),
      row(t("shuffle"), flip("shuffle", "shuffle"), t("shuffleNote")),
      row(t("textSize"), pick("textSize", "textSize", options("small", "medium", "large"))),
      row(t("appearance"), pick("appearance", "appearance", options("system", "light", "dark"))),
      row(t("progressFile"),
        h("div", { class: "file-actions" }, button(t("saveToFile"), saveFile, "plain"), button(t("openFile"), () => openFile(applySettings), "plain")),
        t("progressFileNote")),
      h("p", { id: FILE_STATUS, class: "file-status", role: "status" }),
      h("section", { class: "credits" }, h("h2", {}, t("credits")),
        h("p", {}, t("creditBook")),
        h("button", { class: "credit", onclick: () => openLink("https://mnw.wikipedia.org/") }, t("creditWiki")),
        h("button", { class: "credit", onclick: () => openLink("https://mnw.wiktionary.org/") }, t("creditDictionary")),
        h("button", { class: "credit", onclick: () => openLink("https://github.com/Barnista/MonDictDB") }, t("creditMondict")),
        h("button", { class: "credit", onclick: () => openLink("https://keyman.com/keyboards/mon_anonta") }, t("creditKeyboard")),
        h("button", { class: "credit", onclick: () => openLink("https://www.facebook.com/zinbo.design") }, t("creditFont")),
        h("button", { class: "credit", onclick: () => openLink("https://taomonlae.dev/") }, t("creditMaker")))),
  };
}
