import { h, icon, logo } from "./dom.js";
import { setLanguage, t } from "./i18n.js";
import { beforeClose, focusPage, onMenu, setMenu, toggleFullScreen } from "./native.js";
import { isMac } from "./platform.js";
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
const SHORTCUTS = { Digit1: "home", Digit2: "keys", Digit3: "test", Comma: "settings" };
const app = document.getElementById("app");
let view = null;
let route = { name: "home", params: {} };
let menuLanguage = null;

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

const buttons = () => [...app.querySelectorAll("button")];

function redraw() {
  const scrolled = app.querySelector(".scroll")?.scrollTop;
  const focused = app.contains(document.activeElement) ? buttons().indexOf(document.activeElement) : -1;
  const content = view.draw ? view.draw() : view.node;
  app.replaceChildren(view.full ? content : h("div", { class: "shell" }, sidebar(), h("main", { class: "page" }, content)));
  const scroller = app.querySelector(".scroll");
  if (scroller && scrolled) scroller.scrollTop = scrolled;
  if (focused >= 0) buttons()[focused]?.focus({ preventScroll: true });
}

function open() {
  view = views[route.name]({ go, redraw, applySettings, params: route.params });
  redraw();
}

function go(name, params = {}) {
  view?.leave?.();
  document.activeElement?.blur?.();
  document.querySelector(".notice")?.remove();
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
  if (menuLanguage === state.settings.language) return;
  menuLanguage = state.settings.language;
  setLanguage(menuLanguage);
  setMenu(menuLabels()).catch(console.error);
}

function applySettings() {
  showSettings();
  if (view.draw) redraw();
  else open();
}

function openFromMenu(name) {
  if (state.settings.welcomed && name in views) go(name);
}

function runShortcut(event) {
  if (isMac || event.altKey || event.metaKey || event.shiftKey) return false;
  if (event.code === "F11" && !event.ctrlKey) {
    if (!event.repeat) toggleFullScreen().catch(console.error);
    return true;
  }
  if (!event.ctrlKey || !Object.hasOwn(SHORTCUTS, event.code)) return false;
  if (!event.repeat) openFromMenu(SHORTCUTS[event.code]);
  return true;
}

window.addEventListener("keydown", (event) => {
  if (runShortcut(event)) return event.preventDefault();
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const onControl = event.target.closest?.("button");
  if (event.code === "Tab" || (onControl && (event.code === "Space" || event.code === "Enter"))) return;
  if (!view.keydown?.(event)) return;
  event.preventDefault();
  document.activeElement?.blur?.();
});
window.addEventListener("keyup", (event) => view.keyup?.(event));
window.addEventListener("click", (event) => { if (event.detail) document.activeElement?.blur?.(); });
window.addEventListener("blur", () => { view.blur?.(); saveNow(); });
window.addEventListener("pagehide", () => { view.leave?.(); saveNow(); });
setInterval(() => view.tick?.(), 250);

function notify(label) {
  if (!document.querySelector(".notice")) document.body.append(h("p", { class: "notice", role: "alert" }, t(label)));
}

document.documentElement.dataset.platform = isMac ? "mac" : "other";
reportSaveErrors(() => notify("saveFailed"));

const restored = await restore();
state.settings.language ??= navigator.languages.some((tag) => tag.startsWith("mnw")) ? "mnw" : "en";
showSettings();
await onMenu(openFromMenu);
await beforeClose(async () => { view?.leave?.(); await saveNow(); });
go(state.settings.welcomed ? "home" : "welcome");
if (!restored) notify("restoreFailed");
focusPage().catch(console.error);
