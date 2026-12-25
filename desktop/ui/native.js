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

function pickFile() {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = async () => resolve(await input.files[0]?.text());
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function saveProgressFile(name, contents) {
  if (bridge) return bridge.core.invoke("save_progress_file", { name, contents });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([contents], { type: "application/json" }));
  link.download = name;
  link.click();
  return true;
}

export async function openProgressFile() {
  return bridge ? bridge.core.invoke("open_progress_file") : pickFile();
}

export async function setMenu(labels) {
  if (bridge) await bridge.core.invoke("set_menu", { labels });
}

export async function onMenu(handler) {
  if (bridge) await bridge.event.listen("menu", ({ payload }) => handler(payload));
}

export async function beforeClose(handler) {
  if (bridge) await bridge.window.getCurrentWindow().onCloseRequested(handler);
}

export async function focusPage() {
  if (bridge) await bridge.webview.getCurrentWebview().setFocus();
}

export async function toggleFullScreen() {
  if (bridge) await bridge.core.invoke("toggle_full_screen");
}

export function openLink(url) {
  if (bridge) return bridge.opener.openUrl(url);
  window.open(url, "_blank", "noopener");
}
