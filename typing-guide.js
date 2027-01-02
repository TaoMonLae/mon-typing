const phoneScreen = window.matchMedia(
  "(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 500px)",
);
const NO_KEY = { code: "", shifted: false };
const upperCase = () => shift || latched;
const usesPhoneKeys = () => prefs.phoneKeys && phoneScreen.matches;
const phoneMap = () => phoneKeyboards[prefs.layout].map;
const keyFor = (glyph) =>
  usesPhoneKeys()
    ? findPhoneKey(prefs.layout, glyph)
    : findKey(prefs.layout, glyph);
const glyphOn = (code, shifted) =>
  (phoneMap()[code] ?? layouts[prefs.layout][code])?.[Number(shifted)];

function syllableAt(text, pos) {
  let from = 0;
  for (const cluster of clusters(text)) {
    if (from + cluster.length > pos)
      return { from, to: from + cluster.length, cluster };
    from += cluster.length;
  }
  return { from: 0, to: 0, cluster: "" };
}

function keyLabel(glyph) {
  const { code, shifted } = keyFor(glyph);
  if (code === "Space") return t("space");
  if (!usesPhoneKeys()) return shiftName(keyName(code), shifted);
  if (shifted) return "Shift";
  return layerOf(code) === "numbers" ? LAYER_LABELS.numbers : "";
}

function keyWords(glyph) {
  const { code, shifted } = keyFor(glyph);
  const spoken = code === "Space" ? t("space") : glyph;
  if (!usesPhoneKeys()) {
    const name = code === "Space" ? spoken : keyName(code);
    return { finger: fingerOf(code), name, shifted, wanted: spoken };
  }
  const step = phoneStep({ code, shifted }, { layer, upper: upperCase() });
  const first = { Layer: LAYER_LABELS[otherLayer(layer)], Shift: "Shift" }[step];
  return { tap: true, first, name: spoken, wanted: spoken };
}

function drawKeySequence(node, line, pos) {
  const { from, to } = syllableAt(line, pos);
  node.replaceChildren(
    ...keySteps(line).slice(from, to).map(({ glyph }, i) => {
      const at = from + i;
      return el(
        "kbd",
        { class: at === pos ? "now" : at < pos ? "done" : null },
        keyLabel(glyph),
        glyph === " " ? "" : mon(glyph),
      );
    }),
  );
}

function boardState(next, slip) {
  const state = {
    layout: prefs.layout,
    next,
    wrongCode: slip?.code,
    wrongGlyph: slip?.glyph,
    upper: upperCase(),
    showUpper: prefs.upper,
    spaceLabel: t("space"),
  };
  if (!usesPhoneKeys()) return state;
  return {
    ...state,
    map: phoneMap(),
    layer,
    next: { code: phoneStep(next, { layer, upper: upperCase() }) },
    wrongCode: slip && keyFor(slip.glyph)?.code,
  };
}

function setUpBoard() {
  const phoneKeys = usesPhoneKeys();
  $("keyboard").classList.toggle("phone-keyboard", phoneKeys);
  document.body.classList.toggle("phone-keys", phoneKeys);
  if (phoneKeys)
    layKeys(
      `${prefs.layout} ${layer}`,
      phoneKeyboards[prefs.layout].rows[layer],
      pressBoardKey,
    );
  else layKeys("computer", BOARD_ROWS, pressBoardKey);
}
