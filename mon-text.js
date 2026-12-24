const LONGEST_LINE = 60;
const SHORTEST_LAST_LINE = 12;
const MARKS_OUT_OF_ORDER =
  /([ါ-း်-ှၞ-ၠ])\1|[ုူ][ိီ]|ေ(?!ုာံ)[ိီုူ]|[ဲးံ][ိီုူ]|[ါာ][ေိီုူ]|[ိ-ူ]်|(?<!ၚ)[ါ-း်-ှၞ-ၠ]္|(?<!ၚ)်္|(?:^|\s)[ါ-ှၞ-ၠ]/u;
const LOOKALIKES = {
  "“": '"',
  "”": '"',
  "‘": "'",
  "’": "'",
  "–": "-",
  "—": "-",
};

const tidy = (text) =>
  text
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, "")
    .replaceAll("\u1004", "ၚ")
    .replace(/(?<!္)ဇျှ?/gu, "ၛ")
    .replaceAll("ေ်", "်ေ")
    .replace(/ဥ(?=[်္ာ])/gu, "ဉ")
    .replace(
      /(?<![က-အၐ-ၝျ-ှၞ-ၠ]|[ျ-ှၞ-ၠ]်)ေ([က-အၐ-ၝ])/gu,
      "$1ေ",
    )
    .replace(/([ဲံ])([ါာုူိီဳဵ])/gu, "$2$1")
    .replace(/ံ(္[က-အၐ-ၝ])/gu, "$1ံ")
    .replace(/([ိ-ူ])်(?=[က-အၐ-ၝ]်)/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();

const typableGlyphs = Object.values(layouts)
  .map((map) => new Set(Object.values(map).flat()))
  .reduce((a, b) => new Set([...a].filter((glyph) => b.has(glyph))));

function wrap(text, limit = LONGEST_LINE) {
  const out = [""];
  for (const word of text.split(" ")) {
    const last = out.at(-1);
    if (last && (last + " " + word).length > limit) out.push(word);
    else out[out.length - 1] = last ? last + " " + word : word;
  }
  if (out.length > 1 && out.at(-1).length < SHORTEST_LAST_LINE) {
    const tail = out.pop();
    out[out.length - 1] += " " + tail;
  }
  return out;
}

function splitLongLine(line) {
  const parts = [];
  let rest = line;
  while (rest.length > LONGEST_LINE + SHORTEST_LAST_LINE) {
    let at = 0;
    let cut = 0;
    for (const cluster of clusters(rest)) {
      if (at > LONGEST_LINE) break;
      if (!/[်္။၊]/u.test(cluster)) cut = at;
      at += cluster.length;
    }
    cut ||= LONGEST_LINE;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return [...parts, rest];
}

const plainCharacters = (text) =>
  text
    .replace(/[“”‘’–—]/g, (mark) => LOOKALIKES[mark])
    .replaceAll("…", "...")
    .replace(/[0-9]/g, (digit) => "၀၁၂၃၄၅၆၇၈၉"[digit]);

function prepareText(text) {
  const leftOut = new Set();
  const typableOnly = (line) =>
    [...line]
      .filter((glyph) => typableGlyphs.has(glyph) || !leftOut.add(glyph))
      .join("");
  const lines = plainCharacters(text)
    .split(/\n|(?<=။)/u)
    .map((part) => tidy(typableOnly(tidy(part)).replace(/\(\s*\)/g, "")))
    .filter((part) => /[က-အၐ-ၝဣ-ဪ၀-၉]/u.test(part))
    .flatMap((part) => wrap(part))
    .flatMap(splitLongLine)
    .flatMap((part) => wrap(part));
  return { lines, leftOut: [...leftOut] };
}
