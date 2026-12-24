import { lessonName, lessons, PRACTICE, practiceFromGlyphs } from "../course.js";
import { HEAT_LEVELS, heatOf, missRateOfKey, weakestKeys, weakKeysHeading } from "../data/key-stats.js";
import { button, h, mon } from "../dom.js";
import { digits, shortDate, t } from "../i18n.js";
import { drawKeyboard } from "../keyboard.js";
import { state } from "../store.js";
import { keyFor } from "../typist.js";

const BADGE_FROM = 5;
const keyLabel = ({ shifted, name }) => `${shifted ? "Shift " : ""}${name}`;

function paintWith(layout) {
  const glyphs = state.keys[layout] || {};
  return (code, pair) => {
    if (!pair) return { name: "heat-quiet" };
    const percent = missRateOfKey(glyphs, pair);
    return { name: `heat-${heatOf(percent).name}`, badge: percent >= BADGE_FROM ? digits(`${percent}%`) : null };
  };
}

export function keysView({ go }) {
  const { layout } = state.settings;
  const weak = weakestKeys(state.keys[layout] || {});
  const heading = t(weakKeysHeading(layout, weak));
  const known = Object.keys(state.keys[layout] || {}).length > 0;
  const recent = state.history.filter(({ lesson }) => lessons[lesson]).slice(-5).reverse();
  return {
    nav: "keys",
    node: h("div", { class: "keys-page" },
      h("header", { class: "page-head" },
        h("div", {}, h("h1", {}, heading), h("p", { class: "soft" }, t(known ? "heatNote" : "noKeyData"))),
        weak.length > 0 && button(t("practiseThese"), () => { practiceFromGlyphs(weak.map(({ glyph }) => glyph)); go("practice", { id: PRACTICE }); })),
      h("div", { class: "heat" },
        drawKeyboard({ layout, paint: paintWith(layout) }),
        h("div", { class: "legend" }, HEAT_LEVELS.map(({ name, label }) => h("span", {}, h("i", { class: `swatch heat-${name}` }), t(label))))),
      h("div", { class: "tables" },
        weak.length > 0 && h("table", { class: "table" },
          h("thead", {}, h("tr", {}, ["letter", "key", "wrong", "usuallyTyped"].map((name) => h("th", { scope: "col" }, t(name))))),
          h("tbody", {}, weak.map(({ glyph, percent, typed }) => h("tr", {},
            h("th", { scope: "row" }, mon(glyph)),
            h("td", {}, keyLabel(keyFor(layout, glyph))),
            h("td", {}, digits(`${percent}%`)),
            h("td", {}, typed && typed !== " " ? [mon(typed), " ", h("small", {}, keyLabel(keyFor(layout, typed)))] : typed ? t("space") : ""))))),
        recent.length
          ? h("table", { class: "table" },
              h("thead", {}, h("tr", {}, h("th", { scope: "col" }, t("recentLessons")), h("td"), h("th", { scope: "col" }, "WPM"), h("th", { scope: "col" }, t("accuracy")))),
              h("tbody", {}, recent.map(({ lesson, wpm, accuracy, at }) => h("tr", {},
                h("th", { scope: "row" }, mon(lessonName(lesson))), h("td", {}, shortDate(at)), h("td", {}, digits(wpm)), h("td", {}, digits(`${accuracy}%`))))))
          : h("p", { class: "soft" }, t("noHistory")))),
  };
}
