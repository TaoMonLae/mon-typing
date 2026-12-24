const bridge = window.__TAURI__;
const BROWSER_KEY = "mon-typing-state";

export async function loadState() {
  if (bridge) return bridge.core.invoke("load_state");
  return localStorage.getItem(BROWSER_KEY);
}

export async function setStateAside() {
  if (bridge) return bridge.core.invoke("set_state_aside");
  localStorage.setItem(`${BROWSER_KEY}-damaged`, localStorage.getItem(BROWSER_KEY));
}

export async function saveState(contents) {
  if (bridge) return bridge.core.invoke("save_state", { contents });
  localStorage.setItem(BROWSER_KEY, contents);
}

export async function setMenu(labels) {
  if (bridge) await bridge.core.invoke("set_menu", { labels });
}

export async function onMenu(handler) {
  if (bridge) await bridge.event.listen("menu", ({ payload }) => handler(payload));
}

export function openLink(url) {
  if (bridge) return bridge.opener.openUrl(url);
  window.open(url, "_blank", "noopener");
}
