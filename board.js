const HAND = {
  outline:
    "M46 118 28 74M68 106 60 38M91 104 92 24M113 110 124 42M112 166 158 116M54 126Q82 112 108 126L110 164Q104 184 84 184 62 184 56 164Z",
  palm: "M54 126Q82 112 108 126L110 164Q104 184 84 184 62 184 56 164Z",
  P: "M46 118 28 74",
  R: "M68 106 60 38",
  M: "M91 104 92 24",
  I: "M113 110 124 42",
  TH: "M112 166 158 116",
};
const KEY_LABELS = {
  Backspace: "Delete",
  Shift: "Shift",
  Tab: "Tab",
  CapsLock: "Caps",
  Enter: "Return",
};
const letterKeys = (codes) => codes.map((code) => ({ code, units: 1 }));
const BOARD_ROWS = [
  [...letterKeys(window.ROWS[0]), { code: "Backspace", units: 2 }],
  [
    { code: "Tab", units: 1.5 },
    ...letterKeys(window.ROWS[1].slice(0, -1)),
    { code: "Backslash", units: 1.5 },
  ],
  [
    { code: "CapsLock", units: 1.75 },
    ...letterKeys(window.ROWS[2]),
    { code: "Enter", units: 2.25 },
  ],
  [
    { code: "Shift", units: 2.25, side: "L" },
    ...letterKeys(window.ROWS[3]),
    { code: "Shift", units: 2.75, side: "R" },
  ],
  [{ code: "Space", units: 6.25 }],
];
const boardKeys = [];
let boardName = "";

function followTouch(node, onTouch) {
  const lift = () => {
    node.classList.remove("pressed");
    node.querySelector(".key-pop")?.remove();
  };
  node.ontouchstart = (event) => {
    event.preventDefault();
    const glyph = node.dataset.glyph;
    onTouch();
    node.classList.add("pressed");
    if (glyph) node.append(mon(glyph, { class: "key-pop", "aria-hidden": "true" }));
  };
  node.ontouchend = lift;
  node.ontouchcancel = lift;
}

function buildKey({ code, units, side }, onPress) {
  const typable = !["Tab", "CapsLock", "Enter"].includes(code);
  const finger = fingerOf(code);
  const node = el(typable ? "button" : "span", {
    type: typable && "button",
    tabindex: typable && "-1",
    "aria-hidden": !typable && "true",
    "data-code": code,
    class: `key ${finger ? `finger-${finger}` : ""} ${typable ? "" : "blank"}`,
    style: `--units: ${units}`,
    onclick: typable ? () => onPress(code) : null,
  });
  if (typable) followTouch(node, () => onPress(code));
  boardKeys.push({ node, code, side });
  return node;
}

function drawHand(side) {
  const finger = (id) =>
    svg("path", {
      d: HAND[id],
      class: `finger-${id === "TH" ? "TH" : side + id}`,
      "data-finger": side + id,
    });
  return svg(
    "svg",
    { viewBox: "0 0 172 206", "aria-hidden": "true" },
    svg("path", { d: HAND.outline, class: "edge" }),
    finger("TH"),
    svg("path", { d: HAND.palm, class: "palm" }),
    ...["P", "R", "M", "I"].map(finger),
  );
}

function layKeys(name, rows, onPress) {
  if (name === boardName) return;
  boardName = name;
  boardKeys.length = 0;
  $("keyboard").replaceChildren(
    ...rows.map((row) =>
      el(
        "div",
        { class: "key-row" },
        row.map((key) => buildKey(key, onPress)),
      ),
    ),
  );
}

function buildHands() {
  $("leftHand").append(drawHand("L"));
  $("rightHand").append(drawHand("R"));
}

function drawPhoneKey({ node, code }, state) {
  const { map, layer, next, wrongCode, wrongGlyph, upper, showUpper } = state;
  const { choices, spaceLabel } = state;
  const active = code === next.code;
  const miss = code === wrongCode;
  const wanted = choices || [];
  const offered = wanted.some((key) =>
    code === "Shift"
      ? key.shifted !== upper
      : key.code === code && key.shifted === upper,
  );
  const dimmed = choices && !offered && !active && !miss && code !== "Backspace";
  node.classList.toggle("active", active);
  node.classList.toggle("miss", miss);
  node.classList.toggle("held", upper && code === "Shift" && !active);
  node.classList.toggle("choice", offered);
  node.classList.toggle("dimmed", !!dimmed);
  const pair = map[code];
  delete node.dataset.glyph;
  if (!pair || code === "Space") {
    const label = LAYER_LABELS[otherLayer(layer)];
    const names = { Space: spaceLabel, Layer: mon(label) };
    node.replaceChildren(
      el("span", { class: "key-name" }, names[code] ?? icon(code)),
    );
    const spoken = { Space: spaceLabel, Layer: label, Backspace: "Delete" };
    node.setAttribute("aria-label", spoken[code] ?? code);
    return;
  }
  const glyph = miss ? wrongGlyph : pair[Number(upper)];
  const second = !upper && !active && !miss && !dimmed && pair[1];
  node.dataset.glyph = pair[Number(upper)] ?? "";
  node.replaceChildren(
    mon(glyph ?? "", { class: "key-glyph" }),
    showUpper && second ? mon(second, { class: "key-upper" }) : "",
  );
  node.setAttribute("aria-label", glyph ?? "");
}

function drawKey({ node, code, side }, state) {
  const { layout, next, wrongCode, wrongGlyph, upper, showUpper, choices } =
    state;
  const finger = fingerOf(next.code);
  const shiftNeeded = next.shifted && side && side !== finger[0];
  const active = code === next.code || shiftNeeded;
  const miss = code === wrongCode;
  node.classList.toggle("active", active || (upper && code === "Shift"));
  node.classList.toggle("miss", miss);
  const mine = choices && choices.filter((key) => key.code === code);
  const usesShift =
    choices && code === "Shift" && choices.some((key) => key.shifted);
  const dimmed =
    choices &&
    !mine.length &&
    !usesShift &&
    !active &&
    !miss &&
    code !== "Backspace";
  node.classList.toggle("dimmed", !!dimmed);
  node.classList.toggle("with-shift", !!usesShift);
  const pair = layouts[layout][code];
  if (!pair || code === "Space") {
    const label = KEY_LABELS[code] || state.spaceLabel;
    node.replaceChildren(el("span", { class: "key-name" }, label));
    node.setAttribute("aria-label", label);
    return;
  }
  const onlyShifted = mine?.length && mine.every((key) => key.shifted);
  const shifted =
    upper || onlyShifted || (code === next.code && next.shifted);
  const glyph = miss ? wrongGlyph : pair[Number(shifted)];
  const showSecond = showUpper && !upper && !active && !miss && !dimmed;
  node.replaceChildren(
    el("span", { class: "key-name" }, keyName(code)),
    mon(glyph, { class: "key-glyph" }),
    showSecond ? mon(pair[Number(!shifted)], { class: "key-upper" }) : "",
  );
  node.setAttribute("aria-label", `${keyName(code)} ${glyph}`);
}

function drawHands(next) {
  const finger = fingerOf(next.code);
  const lit = finger === "TH" ? ["LTH", "RTH"] : [finger];
  if (next.shifted) lit.push(isLeft(finger) ? "RP" : "LP");
  document
    .querySelectorAll("[data-finger]")
    .forEach((path) =>
      path.classList.toggle("lit", lit.includes(path.dataset.finger)),
    );
}

function drawBoard(state) {
  const draw = state.map ? drawPhoneKey : drawKey;
  boardKeys.forEach((key) => draw(key, state));
  if (!state.map) drawHands(state.next);
}
