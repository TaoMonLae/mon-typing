const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = (name) => readFileSync(join(__dirname, "..", name), "utf8");
const { layouts, lessons, stages, pages, keySteps, clusters, findKey, codes } = runInNewContext(
  [
    source("keymaps.js"),
    source("lessons.js"),
    "({ layouts, lessons, stages, pages, keySteps, clusters, findKey, codes:window.ROWS.flat() })",
  ].join("\n"),
  { window: {} },
);

for (const [name, map] of Object.entries(layouts)) {
  test(name + " covers every exercise on visible keys", () => {
    const chars = new Set(codes.flatMap((code) => map[code]));
    for (const line of Object.values(lessons).flatMap((l) => l.lines)) {
      for (const glyph of line) {
        assert.ok(chars.has(glyph), glyph + " missing in " + line);
      }
    }
  });
}

test("Anonta shifted shortcuts", () => {
  const expected = {
    Digit2: "ဏ္ဍ",
    Digit4: "ိဲ",
    Minus: "×",
    BracketRight: "အဴ",
    Backslash: "ဋ္ဌ",
    KeyM: "÷",
    Period: "",
  };
  for (const [code, glyph] of Object.entries(expected)) {
    assert.equal(layouts.anonta[code][1], glyph);
  }
});

// The rules of mon_anonta.kmn (Keyman, 1.0.5) that these lessons can reach.
// It types ေ after a zero-width space, which the next consonant replaces.
function keyman(glyphs) {
  const Z = "\u200b";
  let out = "";
  const before = (tail, glyph) => {
    const end = out.match(tail)[0];
    out = out.slice(0, -end.length) + glyph + end;
  };
  for (const g of glyphs) {
    if (g === "ေ") out += Z + g;
    else if (/^[က-ဪဿၐၑၚ-ၝ]$/.test(g)) {
      if (out.endsWith(Z + "ေ")) out = out.slice(0, -2) + g + "ေ";
      else if (out.endsWith("ေ္")) out = out.slice(0, -2) + "္" + g + "ေ";
      else out += g;
    } else if (/[ျ-ှၞ-ၠ်]/.test(g) && out.endsWith("ေ")) before(/ေ$/, g);
    else if (out.endsWith("ဥ") && "်္ာ".includes(g))
      out = out.slice(0, -1) + "ဉ" + g;
    else if (/[ါာုူိီဳဵ]/.test(g) && /[ဲံ]$/.test(out)) before(/[ဲံ]$/, g);
    else if (/[ိီဳဵ]/.test(g) && /[ုူ]$/.test(out)) before(/[ုူ]$/, g);
    else if (g === "ဴ" && out.endsWith("း")) before(/း$/, g);
    else out += g;
  }
  return out;
}

for (const layout of Object.keys(layouts)) {
  test(layout + " keystrokes produce every line exactly", () => {
    for (const line of Object.values(lessons).flatMap((l) => l.lines)) {
      const typed = keySteps(line, layout).map(({ glyph }) => {
        const { code, shifted } = findKey(layout, glyph);
        return layouts[layout][code][Number(shifted)];
      });
      assert.equal(layout === "anonta" ? keyman(typed) : typed.join(""), line);
    }
  });
}

test("Anonta types ေ first, also before medials and stacks", () => {
  const order = (text, layout = "anonta") =>
    keySteps(text, layout)
      .map((step) => step.glyph)
      .join("|");
  assert.equal(order("ကေ"), "ေ|က");
  assert.equal(order("ကေုာံ"), "ေ|က|ု|ာ|ံ");
  assert.equal(order("ကြွေ"), "ေ|က|ြ|ွ");
  assert.equal(order("ဗ္တောန်"), "ေ|ဗ|္|တ|ာ|န|်");
  assert.equal(order("ရှ်ေ"), "ေ|ရ|ှ|်");
  assert.equal(order("ၚ်္ကေ"), "ေ|ၚ|်|္|က");
  assert.equal(keyman(["ေ", "ရ", "ှ", "်"]), "ရှ်ေ");
  assert.equal(order("ကေ", "a1"), "က|ေ");
});

test("syllables stay whole, including independent vowels", () => {
  assert.equal(clusters("ဥူ ပ္ဍဲ ၁").join("|"), "ဥူ| |ပ္ဍဲ| |၁");
});

test("lessons and interface use Mon ၚ, never Burmese nga", () => {
  for (const name of ["lessons.js", "index.html", "app.js", "keymaps.js"])
    assert.ok(!source(name).includes("\u1004"), name);
});

test("course runs from alphabet to articles", () => {
  assert.equal(
    stages.map((stage) => stage.id).join(" "),
    "alphabet vowels words proverbs sentences paragraphs articles",
  );
  const listed = stages.flatMap((s) => s.groups.flatMap((g) => g.lessons));
  assert.deepEqual([...listed].sort(), Object.keys(lessons).sort());
});

test("lessons hold clean Mon text", () => {
  for (const [id, lesson] of Object.entries(lessons)) {
    assert.ok(lesson.lines.length > 1, id + " is too short");
    for (const page of lesson.pages || []) assert.ok(pages[page], id);
    for (const line of lesson.lines) {
      assert.ok(line && line === line.trim(), id + " has loose spaces");
      assert.ok(!line.includes("\u1004"), id + " has Burmese nga");
    }
  }
});

test("alphabet lessons cover all 35 letters", () => {
  const text = Object.keys(lessons)
    .filter((id) => id.startsWith("alphabet"))
    .flatMap((id) => lessons[id].lines)
    .join("");
  for (const letter of "ကခဂဃၚစဆဇၛညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠၜအၝ")
    assert.ok(text.includes(letter), letter);
});
