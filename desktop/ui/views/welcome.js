import { button, h, icon, logo, mon, segments } from "../dom.js";
import { LANGUAGES, t } from "../i18n.js";
import { drawKeyboard, fingerLegend } from "../keyboard.js";
import { save, state } from "../store.js";
import { keyFor, physicalCode } from "../typist.js";
import { LAYOUTS } from "./settings.js";

const NOTES = { anonta: "anontaNote", a1: "a1Note" };

export function welcomeView({ go, redraw, applySettings }) {
  const { settings } = state;
  let tried = false;
  const target = () => keyFor(settings.layout, "က");
  const change = (name, value) => {
    settings[name] = value;
    tried = false;
    save();
    applySettings();
  };
  const option = ({ id, name }) =>
    h("button", { class: "option", "aria-pressed": String(settings.layout === id), onclick: () => change("layout", id) },
      h("b", {}, name, settings.layout === id && icon("check")), h("span", {}, t(NOTES[id])));
  const finish = () => {
    settings.welcomed = true;
    save();
    go("home");
  };
  return {
    full: true,
    draw: () => h("div", { class: "welcome" },
      h("aside", { "data-tauri-drag-region": true },
        h("div", { class: "welcome-name" }, logo(), t("appName")),
        h("div", { class: "welcome-choice" },
          segments(t("interfaceLanguage"), LANGUAGES, settings.language, (id) => change("language", id)),
          h("h1", {}, t("whichKeyboard")),
          h("div", { class: "options" }, LAYOUTS.map(option))),
        h("p", {}, t("notSure")),
        h("div", { class: "engraving", "aria-hidden": "true" })),
      h("main", {},
        h("div", { class: "try" }, mon("က", tried ? "try-letter tried" : "try-letter"), h("div", {}, h("h2", {}, t("tryKey", target().name)), h("p", { class: "soft", role: "status" }, t(tried ? "tryKeyRight" : "tryKeyNote")))),
        h("div", { class: "heat" }, drawKeyboard({ layout: settings.layout, active: [target().code], shiftLetters: false })),
        h("div", { class: "welcome-end" }, fingerLegend(), button(t("useKeyboard", LAYOUTS.find(({ id }) => id === settings.layout).name), finish)))),
    keydown: (event) => {
      if (physicalCode(event.code) !== target().code || event.repeat) return false;
      tried = true;
      redraw();
      return true;
    },
  };
}
