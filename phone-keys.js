const PHONE_LETTERS = {
  anonta: {
    base: ["ဆတနမအပကၚသစဟ", "ေျိ်ါဴြုူးဍ", "ဖထခလဘညာယ"],
    shift: ["ၛဝဣၟဳၠဥၝဿဏဨ", "ဗှီ္ွံဲဒဓဂဵ", "ဇဌဃဠၜဉၞဋ"],
    besideSpace: ["၊ဩ", "ရ။"],
    signs: ["( ) \" ' % : - + = × ÷", "၎ ၐ ၑ ဎ"],
  },
  a1: {
    base: ["သဝေရတယုိဲပဍ", "အစဒဖဂဟ်ကလဥၜ", "ဇဋၚညဗနမံ"],
    shift: ["ဿွဵြထျူဳဴဏဨ", "ဣဆဓ္ဃှီခၠဠၝ", "ၛဌ၎ဉဘၞၟး"],
    besideSpace: ["၊။", "ာါ"],
    signs: ["( ) \"` '~ % ! - + = * @", "ဩ ၐ ၑ ၓ ၔ ဎ _"],
  },
};
const PHONE_DIGITS = "၁ ၂ ၃ ၄ ၅ ၆ ၇ ၈ ၉ ၀";
const LAYER_LABELS = { letters: "ကခ", numbers: "၁၂၃" };
const PHONE_ROW_UNITS = 11;
const EDGE_KEY_UNITS = 1.5;

const pairsIn = (row) => row.split(" ").map((pair) => [...pair]);
const pairUp = (base, shift) =>
  [...base].map((glyph, i) => [glyph, [...shift][i]]);
const otherLayer = (layer) => (layer === "letters" ? "numbers" : "letters");

function phoneKeyboard({ base, shift, besideSpace, signs }) {
  const layers = {
    letters: base.map((row, i) => pairUp(row, shift[i])),
    numbers: [PHONE_DIGITS, ...signs].map(pairsIn),
  };
  const map = { Space: [" ", " "] };
  const add = (code, pair) => {
    map[code] = pair;
    return { code, units: 1 };
  };
  const [left, right] = besideSpace.map((pair, i) =>
    add(`beside-${i}`, [...pair]),
  );
  const edge = (code) => ({ code, units: EDGE_KEY_UNITS });
  const space = { code: "Space", units: PHONE_ROW_UNITS - 2 - 2 * EDGE_KEY_UNITS };
  const rowsOf = (layer) => {
    const [first, second, third] = layers[layer].map((row, y) =>
      row.map((pair, x) => add(`${layer}-${y}-${x}`, pair)),
    );
    return [
      first,
      second,
      [edge("Shift"), ...third, edge("Backspace")],
      [edge("Layer"), left, space, right, edge("Enter")],
    ];
  };
  return {
    rows: { letters: rowsOf("letters"), numbers: rowsOf("numbers") },
    map,
  };
}

const phoneKeyboards = Object.fromEntries(
  Object.entries(PHONE_LETTERS).map(([layout, letters]) => [
    layout,
    phoneKeyboard(letters),
  ]),
);

const findPhoneKey = (layout, glyph) =>
  findIn(phoneKeyboards[layout].map, glyph);

function layerOf(code) {
  const [layer] = code.split("-");
  return Object.hasOwn(LAYER_LABELS, layer) ? layer : null;
}

function phoneStep({ code, shifted }, { layer, upper }) {
  if (!code) return "";
  const needed = layerOf(code);
  if (needed && needed !== layer) return "Layer";
  return code !== "Space" && shifted !== upper ? "Shift" : code;
}
