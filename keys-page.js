const BADGE_FROM = 5;

function heatKey(layout, glyphs, { code, units }) {
  const phoneKeys = usesPhoneKeys();
  const map = phoneKeys ? phoneMap() : layouts[layout];
  const pair = map[code];
  const letters = pair && code !== "Space";
  const percent = letters ? missRateOfKey(glyphs, pair) : null;
  const heat = letters ? `heat-${heatOf(percent).name}` : "plain";
  return el(
    "span",
    {
      class: `key ${heat} ${letters || code === "Space" ? "" : "blank"}`,
      "data-code": code,
      style: `--units: ${units}`,
    },
    letters
      ? [
          phoneKeys ? "" : el("span", { class: "key-name" }, keyName(code)),
          mon(pair[0], { class: "key-glyph" }),
          percent >= BADGE_FROM
            ? el("span", { class: "key-rate" }, num(`${percent}%`))
            : mon(pair[1] ?? "", { class: "key-upper" }),
        ]
      : el(
          "span",
          { class: "key-name" },
          phoneKeys && code !== "Space" ? "" : KEY_LABELS[code] || t("space"),
        ),
  );
}

function drawHeat(layout, glyphs) {
  const phoneKeys = usesPhoneKeys();
  const rows = phoneKeys ? phoneKeyboards[layout].rows.letters : BOARD_ROWS;
  $("heat").classList.toggle("phone-keyboard", phoneKeys);
  $("heat").replaceChildren(
    ...rows.map((row) =>
      el(
        "div",
        { class: "key-row" },
        row.map((key) => heatKey(layout, glyphs, key)),
      ),
    ),
  );
  $("heatLegend").replaceChildren(
    ...HEAT_LEVELS.map(({ name, label }) =>
      el(
        "li",
        { lang: languageOf(label) },
        el("i", { class: `swatch heat-${name}` }),
        t(label),
      ),
    ),
  );
}

function pressName(glyph) {
  const { code, shifted } = keyFor(glyph);
  if (code === "Space") return t("space");
  if (usesPhoneKeys()) return `${keyLabel(glyph)} ${glyph}`.trim();
  return shiftName(keyName(code), shifted);
}

function weakRow(layout, { glyph, percent, typed }) {
  const mistake =
    typed && findKey(layout, typed)
      ? [
          typed === " " ? "" : mon(typed),
          " ",
          el("small", {}, pressName(typed)),
        ]
      : [];
  return el(
    "tr",
    {},
    el("th", { scope: "row" }, mon(glyph)),
    el("td", {}, pressName(glyph)),
    el("td", {}, num(`${percent}%`)),
    el("td", {}, mistake),
  );
}

function drawKeysPage(layout, glyphs) {
  const weak = weakestKeys(glyphs);
  say($("keysTitle"), weakKeysHeading(layout, weak));
  say($("keysNote"), Object.keys(glyphs).length ? "heatNote" : "noKeyData");
  $("drillKeys").hidden = $("weakTable").hidden = !weak.length;
  drawHeat(layout, glyphs);
  $("weakHead").replaceChildren(
    ...["letter", "key", "wrongRate", "usuallyTyped"].map((key) =>
      el("th", { scope: "col", lang: languageOf(key) }, t(key)),
    ),
  );
  $("weakRows").replaceChildren(...weak.map((key) => weakRow(layout, key)));
}
