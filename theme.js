const THEME_KEY = "mon_theme";
const THEME_COLOURS = { light: "#f5a81c", dark: "#17130f" };
const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const page = document.documentElement;

function savedTheme() {
  try {
    const theme = localStorage.getItem(THEME_KEY);
    return Object.hasOwn(THEME_COLOURS, theme) ? theme : null;
  } catch {
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
}

function applyTheme(theme) {
  page.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content =
    THEME_COLOURS[theme];
  for (const button of document.querySelectorAll("[data-theme-switch]"))
    button.setAttribute("aria-pressed", theme === "dark");
}

function followSystem() {
  applyTheme(savedTheme() ?? (systemTheme.matches ? "dark" : "light"));
}

function switchTheme({ currentTarget }) {
  const theme = page.dataset.theme === "dark" ? "light" : "dark";
  saveTheme(theme);
  if (!document.startViewTransition || lessMotion.matches) {
    applyTheme(theme);
    return;
  }
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  page.style.setProperty("--switch-x", `${left + width / 2}px`);
  page.style.setProperty("--switch-y", `${top + height / 2}px`);
  document.startViewTransition(() => applyTheme(theme));
}

followSystem();
systemTheme.addEventListener("change", followSystem);
document.addEventListener("DOMContentLoaded", () => {
  followSystem();
  for (const button of document.querySelectorAll("[data-theme-switch]"))
    button.addEventListener("click", switchTheme);
});
