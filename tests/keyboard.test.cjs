const { test } = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const ROOT = join(__dirname, "..");
const source = (name) => readFileSync(join(ROOT, name), "utf8");
const filesEnding = (ending) =>
  readdirSync(ROOT).filter((name) => name.endsWith(ending));
const PAGES = filesEnding(".html");
const SITE = "https://montypingtutor.com/";
const addressOf = (page) => SITE + (page === "index.html" ? "" : page);
const SCRIPTS = filesEnding(".js");
const { layouts, lessons, stages, pages, keySteps, clusters, findKey, keyName, codes } = runInNewContext(
  [
    source("keymaps.js"),
    source("keyboard.js"),
    source("lessons.js"),
    "({ layouts, lessons, stages, pages, keySteps, clusters, findKey, keyName, codes:window.ROWS.flat() })",
  ].join("\n"),
  { window: {} },
);

const MISPLACED_MARK = /[ိ-ူ]်|[ါ-း]္|(?<!ၚ)်္|(?:^|\s)[ါ-ှၞ-ၠ]/u;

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

for (const layout of Object.keys(layouts)) {
  test(layout + " keystrokes produce every line exactly", () => {
    for (const line of Object.values(lessons).flatMap((l) => l.lines)) {
      const typed = keySteps(line).map(({ glyph }) => {
        const { code, shifted } = findKey(layout, glyph);
        return layouts[layout][code][Number(shifted)];
      });
      assert.equal(typed.join(""), line);
    }
  });
}

test("ေ is typed in its Unicode place, after the consonant", () => {
  const order = (text) => keySteps(text).map((step) => step.glyph).join("|");
  assert.equal(order("တၟေၚ်"), "တ|ၟ|ေ|ၚ|်");
  assert.equal(order("ကြွေ"), "က|ြ|ွ|ေ");
  assert.equal(order("ဗ္တောန်"), "ဗ|္|တ|ေ|ာ|န|်");
});

test("How Mon is typed shows the same word on both keyboard layouts", () => {
  const section = source("index.html").match(/<section id="order"[\s\S]*?<\/section>/)[0];
  const word = section.match(/class="order-word"[^>]*>([^<]+)/)[1];
  assert.equal(word, "တၟေၚ်");
  const sequences = {
    anonta: ["W", "Shift R", "A", "I", "F"],
    a1: ["T", "Shift M", "E", "C", "J"],
  };
  for (const [layout, expected] of Object.entries(sequences)) {
    assert.ok(section.includes(`value="${layout}"`));
    const keys = [...word].map((glyph) => {
      const { code, shifted } = findKey(layout, glyph);
      return (shifted ? "Shift " : "") + keyName(code);
    });
    assert.deepEqual(keys, expected);
  }
});

test("syllables stay whole, including independent vowels", () => {
  assert.equal(clusters("ဥူ ပ္ဍဲ ၁").join("|"), "ဥူ| |ပ္ဍဲ| |၁");
});

test("lessons and interface use Mon ၚ, never Burmese nga", () => {
  for (const name of [...PAGES, ...SCRIPTS])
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
      assert.ok(!/(?<!္)ဇျ/u.test(line), id + " spells ၛ as ဇျ: " + line);
      assert.ok(!line.includes("္ၛ"), id + " stacks ၛ instead of ဇျ: " + line);
      assert.ok(!MISPLACED_MARK.test(line), id + " has a mark out of order: " + line);
    }
  }
});

test("vowels are practised before the words and texts that use them", () => {
  const vowelsIn = (stage) => {
    const counts = {};
    for (const lesson of Object.values(lessons)) {
      if (lesson.stage !== stage) continue;
      for (const [, vowel] of lesson.lines.join("\n").matchAll(/[က-အၐ-ၝျ-ှၞ-ၠ]([ါ-ံး]+)/gu))
        counts[vowel] = (counts[vowel] || 0) + 1;
    }
    return counts;
  };
  const taught = vowelsIn("vowels");
  for (const stage of ["words", "proverbs", "sentences", "paragraphs", "articles"])
    for (const [vowel, times] of Object.entries(vowelsIn(stage)))
      if (times >= 10) assert.ok(taught[vowel], stage + " uses က" + vowel + " with no vowel lesson");
});

test("the vowels stage opens with the twelve Mon vowels", () => {
  assert.equal(lessons["vowels-1"].lines[0], "အ အာ ဣ ဣဳ ဥ ဥူ ဨ အဲ ဩ အဴ အံ အး");
});

test("alphabet lessons cover all 35 letters", () => {
  const text = Object.keys(lessons)
    .filter((id) => id.startsWith("alphabet"))
    .flatMap((id) => lessons[id].lines)
    .join("");
  for (const letter of "ကခဂဃၚစဆဇၛညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠၜအၝ")
    assert.ok(text.includes(letter), letter);
});

test("every link between pages leads somewhere", () => {
  const targets = new Set([
    ...stages.map((stage) => stage.id),
    ...Object.keys(lessons),
    "history",
    "keys",
    "test",
    "own",
  ]);
  for (const page of PAGES) {
    const links = source(page).matchAll(/(?:href|src)="([^"]+)"/g);
    for (const [, link] of links) {
      if (/^(https?|mailto):/.test(link)) continue;
      const [file = page, id] = link.split("#");
      const target = file || page;
      assert.ok(existsSync(join(ROOT, target)), `${page} links to ${link}`);
      if (!id) continue;
      const found =
        target === "practice.html"
          ? targets.has(id)
          : source(target).includes(`id="${id}"`);
      assert.ok(found, `${page} links to ${link}`);
    }
  }
});

test("the offline copy is up to date", () => {
  const { currentBuild, describeBuild } = require("../tools/build-offline.cjs");
  assert.deepEqual(
    currentBuild(),
    describeBuild(),
    "Run node tools/build-offline.cjs",
  );
});

const shareImageOf = (page) =>
  page === "new-year.html" ? "images/share-new-year.jpg" : "images/share.jpg";

test("every page works offline and has a link preview", () => {
  for (const page of PAGES)
    for (const part of [
      'src="offline.js"',
      'href="app.webmanifest"',
      'property="og:title"',
      'property="og:description"',
      `property="og:image" content="${SITE}${shareImageOf(page)}"`,
      `property="og:url" content="${addressOf(page)}"`,
      `rel="canonical" href="${addressOf(page)}"`,
    ])
      assert.ok(source(page).includes(part), `${page} has no ${part}`);
  const { icons, start_url } = JSON.parse(source("app.webmanifest"));
  for (const file of [start_url, ...PAGES.map(shareImageOf), ...icons.map(({ src }) => src)])
    assert.ok(existsSync(join(ROOT, file)), file);
});

test("search engines are sent to every page", () => {
  const listed = [...source("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(([, address]) => address);
  assert.deepEqual(listed.sort(), PAGES.map(addressOf).sort());
  assert.ok(source("robots.txt").includes(`Sitemap: ${SITE}sitemap.xml`));
});

test("the landing page counts match the course", () => {
  const page = source("index.html");
  for (const stage of stages) {
    const count = stage.groups.flatMap((group) => group.lessons).length;
    assert.ok(page.includes(`${count} lessons`), stage.id);
  }
});

test("Mon labels only use names that exist in English", () => {
  const text = runInNewContext(`${source("text.js")}; TEXT`, {});
  for (const key of Object.keys(text.mnw)) assert.ok(text.en[key], key);
});

test("every page can switch between light and dark", () => {
  for (const page of PAGES) {
    assert.ok(source(page).includes('<script src="theme.js">'), page);
    assert.ok(source(page).includes("data-theme-switch"), page);
  }
});

test("styles only use colours and sizes that are defined", () => {
  const styles = filesEnding(".css").map(source).join("\n");
  const pages = [...PAGES, ...SCRIPTS].map(source).join("\n");
  const defined = new Set(
    [...(styles + pages).matchAll(/(--[\w-]+)["`]?\s*[:,]/g)].map(([, name]) => name),
  );
  for (const [, name] of styles.matchAll(/var\((--[\w-]+)/g))
    assert.ok(defined.has(name), name);
});

test("Every finger that lands on a key types it once", () => {
  const { followTouch } = runInNewContext(
    `${source("board.js")}\n({ followTouch })`,
    { window: { ROWS: [[], [], [], []] } },
  );
  const pressed = new Set();
  const node = {
    dataset: {},
    querySelector: () => null,
    classList: {
      add: (name) => pressed.add(name),
      remove: (name) => pressed.delete(name),
    },
  };
  let typed = 0;
  let clickStopped = false;
  followTouch(node, () => typed++);
  node.ontouchstart({ preventDefault: () => (clickStopped = true) });
  assert.equal(typed, 1);
  assert.ok(clickStopped);
  assert.ok(pressed.has("pressed"));
  node.ontouchend();
  assert.equal(typed, 1);
  assert.equal(pressed.size, 0);
});

test("The phone layout starts at the same size in every file", () => {
  const [, query] = source("app.js").match(/phone = window\.matchMedia\(\s*"([^"]+)"/);
  for (const name of ["practice.css", "games.css", "celebration.css"])
    assert.ok(source(name).includes(`@media ${query} {`), name);
});

const phone = runInNewContext(
  [
    source("keymaps.js"),
    source("phone-keys.js"),
    "({ phoneKeyboards, findPhoneKey, layerOf, phoneStep, otherLayer })",
  ].join("\n"),
  { window: {} },
);

for (const layout of Object.keys(layouts)) {
  const { rows, map } = phone.phoneKeyboards[layout];

  test(layout + " phone keys type every letter the computer keyboard has", () => {
    for (const glyph of new Set(codes.flatMap((code) => layouts[layout][code]).join("")))
      assert.ok(phone.findPhoneKey(layout, glyph), glyph);
  });

  test(layout + " phone keys never repeat a letter", () => {
    const glyphs = Object.entries(map)
      .filter(([code]) => code !== "Space")
      .flatMap(([, pair]) => pair)
      .filter(Boolean);
    assert.equal(new Set(glyphs).size, glyphs.length);
  });

  test(layout + " phone keystrokes produce every line exactly", () => {
    for (const line of Object.values(lessons).flatMap((lesson) => lesson.lines)) {
      let layer = "letters";
      let upper = false;
      let typed = "";
      for (const { glyph } of keySteps(line)) {
        const key = phone.findPhoneKey(layout, glyph);
        for (let taps = 0; taps < 3; taps++) {
          const step = phone.phoneStep(key, { layer, upper });
          if (step === "Layer") [layer, upper] = [phone.otherLayer(layer), false];
          else if (step === "Shift") upper = !upper;
          else {
            const shown = rows[layer].flat().some(({ code }) => code === step);
            assert.ok(shown, glyph);
            typed += map[step][Number(upper)];
            upper = false;
            break;
          }
        }
      }
      assert.equal(typed, line);
    }
  });
}

test("the New Year greeting can be typed on both keyboards", () => {
  const [, greeting] = source("new-year.js").match(/const GREETING = "([^"]+)"/);
  assert.equal(greeting, "မ္ၚဵုသၞာံတၟိရအဴ");
  for (const layout of Object.keys(layouts))
    for (const { glyph } of keySteps(greeting)) {
      assert.ok(findKey(layout, glyph), glyph);
      assert.ok(phone.findPhoneKey(layout, glyph), glyph);
    }
});
