import { lessonName, lessons, PRACTICE, practiceFromGlyphs } from "../course.js";
import { button, h, mon } from "../dom.js";
import { digits, shortDate, t } from "../i18n.js";
import { drawKeyboard } from "../keyboard.js";
import { state } from "../store.js";
import { keyFor } from "../typist.js";

const ENOUGH = 5;
const LEVELS = [["heat-none", "heatNone"], ["heat-low", "heatLow"], ["heat-some", "heatSome"], ["heat-more", "heatMore"], ["heat-most", "heatMost"]];

const rate = (entry) => Math.round((100 * entry.misses) / (entry.hits + entry.misses));
const heat = (percent) => (percent === null ? "heat-none" : percent < 2 ? "heat-low" : percent < 5 ? "heat-some" : percent < 10 ? "heat-more" : "heat-most");

function weakKeys(layout) {
  return Object.entries(state.keys[layout] || {})
    .filter(([glyph, entry]) => glyph !== " " && entry.misses && entry.hits + entry.misses >= ENOUGH)
    .map(([glyph, entry]) => ({
      glyph,
      percent: rate(entry),
      key: keyFor(layout, glyph),
      typed: Object.entries(entry.typed).sort((a, b) => b[1] - a[1])[0]?.[0],
    }))
    .filter(({ percent }) => percent >= 2)
    .sort((a, b) => b.percent - a.percent)
    .slice(0, 5);
}

const keyLabel = ({ shifted, name }) => `${shifted ? "Shift " : ""}${name}`;
const missedShift = (layout) => ({ key, typed }) => typed && keyFor(layout, typed).code === key.code;

function paintWith(layout) {
  const glyphs = state.keys[layout] || {};
  return (code, pair) => {
    if (!pair) return { name: "heat-quiet" };
    const entries = pair.map((glyph) => glyphs[glyph]).filter((entry) => entry && entry.hits + entry.misses >= ENOUGH);
    const percent = entries.length ? Math.max(...entries.map(rate)) : null;
    return { name: heat(percent), badge: percent >= 5 ? digits(`${percent}%`) : null };
  };
}

export function keysView({ go }) {
  const { layout } = state.settings;
  const weak = weakKeys(layout);
  const shifts = weak.filter(missedShift(layout)).length;
  const heading = !weak.length ? t("strongKeys") : shifts > weak.length / 2 ? t("shiftMistakes") : t("weakKeys");
  const known = Object.keys(state.keys[layout] || {}).length > 0;
  const recent = state.history.filter(({ lesson }) => lessons[lesson]).slice(-5).reverse();
  return {
    nav: "keys",
    node: h("div", { class: "keys-page" },
      h("header", { class: "page-head" },
        h("div", {}, h("h1", {}, heading), h("p", { class: "soft" }, t(known ? "heatNote" : "noKeyData"))),
        weak.length > 0 && button(t("practiseThese"), () => { if (practiceFromGlyphs(weak.map(({ glyph }) => glyph))) go("practice", { id: PRACTICE }); })),
      h("div", { class: "heat" },
        drawKeyboard({ layout, paint: paintWith(layout) }),
        h("div", { class: "legend" }, LEVELS.map(([name, label]) => h("span", {}, h("i", { class: `swatch ${name}` }), t(label))))),
      h("div", { class: "tables" },
        weak.length > 0 && h("table", { class: "table" },
          h("thead", {}, h("tr", {}, ["letter", "key", "wrong", "usuallyTyped"].map((name) => h("th", { scope: "col" }, t(name))))),
          h("tbody", {}, weak.map(({ glyph, percent, key, typed }) => h("tr", {},
            h("th", { scope: "row" }, mon(glyph)),
            h("td", {}, keyLabel(key)),
            h("td", {}, digits(`${percent}%`)),
            h("td", {}, typed && typed !== " " ? [mon(typed), " ", h("small", {}, keyLabel(keyFor(layout, typed)))] : typed ? t("space") : ""))))),
        recent.length
          ? h("table", { class: "table" },
              h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("recentLessons")), h("th", { scope: "col" }), h("th", { scope: "col" }, "WPM"), h("th", { scope: "col" }, t("accuracy")))),
              h("tbody", {}, recent.map(({ lesson, wpm, accuracy, at }) => h("tr", {},
                h("th", { scope: "row" }, mon(lessonName(lesson))), h("td", {}, shortDate(at)), h("td", {}, digits(wpm)), h("td", {}, digits(`${accuracy}%`))))))
          : h("p", { class: "soft" }, t("noHistory")))),
  };
}
