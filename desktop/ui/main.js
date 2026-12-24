import { h, icon, logo } from "./dom.js";
import { language, setLanguage, t } from "./i18n.js";
import { onMenu, setMenu } from "./native.js";
import { reportSaveErrors, restore, saveNow, state } from "./store.js";
import { homeView } from "./views/home.js";
import { keysView } from "./views/keys.js";
import { lessonsView } from "./views/lessons.js";
import { practiceView } from "./views/practice.js";
import { resultsView } from "./views/results.js";
import { settingsView } from "./views/settings.js";
import { testView } from "./views/test.js";
import { welcomeView } from "./views/welcome.js";

const views = { home: homeView, lessons: lessonsView, practice: practiceView, results: resultsView, keys: keysView, test: testView, settings: settingsView, welcome: welcomeView };
const NAV = [["home", "course", "course"], ["keys", "myKeys", "keyboard"], ["test", "timedTest", "clock"]];
const app = document.getElementById("app");
let view = null;
let route = { name: "home", params: {} };

function navItem([name, label, image]) {
  return h("button", { class: "nav-item", "aria-current": view.nav === name ? "page" : null, onclick: () => go(name) }, icon(image), t(label));
}

function sidebar() {
  return h("nav", { class: "sidebar", "data-tauri-drag-region": true },
    h("div", { class: "app-name", "data-tauri-drag-region": true }, logo(), t("appName")),
    NAV.map(navItem),
    h("span", { class: "gap", "data-tauri-drag-region": true }),
    navItem(["settings", "settings", "settings"]));
}

function redraw() {
  const scrolled = app.querySelector(".scroll")?.scrollTop;
  const content = view.draw ? view.draw() : view.node;
  app.replaceChildren(view.full ? content : h("div", { class: "shell" }, sidebar(), h("main", { class: "page" }, content)));
  const scroller = app.querySelector(".scroll");
  if (scroller && scrolled) scroller.scrollTop = scrolled;
}

function open() {
  view = views[route.name]({ go, redraw, applySettings, params: route.params });
  redraw();
}

function go(name, params = {}) {
  view?.leave?.();
  route = { name, params };
  open();
}

function menuLabels() {
  const keys = ["about", "settings", "hide", "quit", "go", "course", "myKeys", "timedTest", "window", "minimise", "fullScreen"];
  return { app: t("appName"), ...Object.fromEntries(keys.map((key) => [key, t(key)])) };
}

function showSettings() {
  const { appearance, textSize } = state.settings;
  document.documentElement.dataset.appearance = appearance;
  document.documentElement.dataset.text = textSize;
  if (language() !== state.settings.language) setLanguage(state.settings.language);
  setMenu(menuLabels()).catch(console.error);
}

function applySettings() {
  showSettings();
  if (view.draw) redraw();
  else open();
}

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const onControl = event.target.closest?.("button");
  if (event.code === "Tab" || (onControl && (event.code === "Space" || event.code === "Enter"))) return;
  if (!view.keydown?.(event)) return;
  event.preventDefault();
  onControl?.blur();
});
window.addEventListener("keyup", (event) => view.keyup?.(event));
window.addEventListener("click", (event) => { if (event.detail) document.activeElement?.blur?.(); });
window.addEventListener("blur", () => { view.blur?.(); saveNow(); });
window.addEventListener("pagehide", () => { view.leave?.(); saveNow(); });
setInterval(() => view.tick?.(), 250);

reportSaveErrors(() => {
  if (!document.querySelector(".notice")) document.body.append(h("p", { class: "notice", role: "alert" }, t("saveFailed")));
});

await restore();
state.settings.language ??= navigator.languages.some((tag) => tag.startsWith("mnw")) ? "mnw" : "en";
showSettings();
await onMenu((name) => { if (state.settings.welcomed) go(name); });
go(state.settings.welcomed ? "home" : "welcome");
