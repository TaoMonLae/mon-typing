import { fingers, rows } from "./data/keymaps.js";
import { h, mon, shape } from "./dom.js";
import { t } from "./i18n.js";
import { isMac } from "./platform.js";
import { keyName, layouts } from "./typist.js";

const hue = (finger) => (finger === "TH" ? "space" : finger[1] === "I" ? finger : finger[1]);
export const fingerClass = (code) => `finger-${hue(fingers[code])}`;
const quiet = (name, units) => ({ id: name, name, units });
const ERASE = isMac ? "Delete" : "Backspace";
const ENTER = isMac ? "Return" : "Enter";
const letters = (row) => rows[row].map((code) => ({ id: code, code, units: 1 }));

const plan = () => {
  const second = letters(1);
  second.at(-1).units = 1.5;
  return [
    [...letters(0), { ...quiet(ERASE, 2), id: "Delete" }],
    [quiet("Tab", 1.5), ...second],
    [quiet("Caps", 1.75), ...letters(2), quiet(ENTER, 2.25)],
    [{ ...quiet("Shift", 2.25), id: "ShiftLeft" }, ...letters(3), { ...quiet("Shift", 2.75), id: "ShiftRight" }],
    [{ id: "Space", code: "Space", units: 6.25 }],
  ];
};

export function drawKeyboard({ layout, active = [], wrong, wrongGlyph, upper = false, shiftLetters = true, press, paint }) {
  const cap = ({ id, code, name, units }) => {
    const pair = code && code !== "Space" ? layouts[layout][code] : null;
    const isActive = active.includes(id);
    const isWrong = wrong === id;
    const showUpper = upper || (isActive && active.length > 1);
    const glyph = isWrong && wrongGlyph ? wrongGlyph : pair?.[showUpper ? 1 : 0] ?? "";
    const extra = paint?.(code, pair);
    const label = code === "Space" ? t("space") : code ? keyName(code) : name;
    const classes = ["key", code ? fingerClass(code) : "finger-quiet", isActive && "active", isWrong && "wrong", (code === "KeyF" || code === "KeyJ") && "bump", extra?.name];
    const content = [
      h("span", { class: "key-name" }, label),
      extra?.badge ? h("b", { class: "key-badge" }, extra.badge) : pair && shiftLetters && !isActive && !isWrong && !showUpper ? mon(pair[1], "key-shift") : null,
      pair ? mon(glyph, "key-letter") : null,
    ];
    const attributes = { class: classes.filter(Boolean).join(" "), style: { "--units": units } };
    if (!press) return h("span", attributes, content);
    return h("button", { ...attributes, tabindex: "-1", "aria-label": `${label} ${glyph}`.trim(), onmousedown: (event) => event.preventDefault(), onclick: () => press(id) }, content);
  };
  return h("div", { class: "keyboard", role: press ? "group" : "img", "aria-label": t("keyboard") },
    plan().filter((row) => !paint || row[0].id !== "Space").map((row) => h("div", { class: "key-row" }, row.map(cap))));
}

const FINGERS = [["P", "M46 118 28 74"], ["R", "M68 106 60 38"], ["M", "M91 104 92 24"], ["I", "M113 110 124 42"]];
const THUMB = "M112 166 158 116";
const PALM = "M54 126Q82 112 108 126L110 164Q104 184 84 184 62 184 56 164Z";

export function drawHand(side, lit) {
  const thumbLit = lit.includes("TH");
  return shape("svg", { viewBox: "0 0 172 206", class: `hand hand-${side}`, "aria-hidden": "true" },
    shape("path", { class: "hand-edge", d: [...FINGERS.map(([, path]) => path), THUMB, PALM].join("") }),
    shape("path", { class: thumbLit ? "hand-finger lit" : "hand-finger hand-skin", d: THUMB }),
    shape("path", { class: "hand-palm", d: PALM }),
    ...FINGERS.map(([finger, path]) => shape("path", { d: path, class: `hand-finger finger-${hue(side + finger)}${lit.includes(side + finger) ? " lit" : ""}` })));
}

export const activeKeys = ({ code, shifted, finger }) => (shifted ? [code, finger[0] === "L" ? "ShiftRight" : "ShiftLeft"] : [code]);
export const activeFingers = ({ finger, shifted }) => (shifted ? [finger, finger[0] === "L" ? "RP" : "LP"] : [finger]);

export const fingerLegend = () =>
  h("div", { class: "legend" },
    [["P", "little"], ["R", "ring"], ["M", "middle"], ["LI", "leftIndex"], ["RI", "rightIndex"]].map(([name, label]) =>
      h("span", {}, h("i", { class: `swatch finger-${name}` }), t(label))));
