const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const FILES = ["store.js", "keymaps.js", "lessons.js", "text.js", "progress-file.js", "goals.js", "key-stats.js", "timed-test.js", "mon-text.js", "own-lessons.js", "course.js"];
const scripts = FILES.map((name) =>
  readFileSync(join(__dirname, "..", name), "utf8"),
);
const contextWith = (window) =>
  runInNewContext(
    [
      'const THEME_KEY = "theme";',
      ...scripts,
      "({ prepareText, makeOwnLesson, mergeOwnLessons, packOwnLesson, unpackOwnLesson, linkToOwnLesson, findKey, lessons, LONGEST_OWN_TEXT })",
    ].join("\n"),
    { window, localStorage: { getItem: () => null }, Blob, Response, TextEncoder, CompressionStream, DecompressionStream, btoa, atob, Uint8Array },
  );
const location = { href: "https://montypingtutor.com/practice.html#keys" };
const own = contextWith({ location, CompressionStream });
const plain = (value) => JSON.parse(JSON.stringify(value));
const prepare = (text) => plain(own.prepareText(text));

test("pasted text gets the course's Mon spelling and digits", () => {
  const { lines, leftOut } = prepare("ဘာသာမန\u103a \u1004 ခေတ်ဇျာန် 2026\n\n“မန်” – Mon?");
  assert.deepEqual(lines, ["ဘာသာမန် ၚ ခေတ်ၛာန် ၂၀၂၆", '"မန်" -']);
  assert.deepEqual(leftOut, ["M", "o", "n", "?"]);
});

test("each line can be typed on both keyboards", () => {
  const { lines } = prepare("abc (abc) မန်၊ ဍုၚ်။ 50% * / ~ \u1037 ကေုာံ");
  for (const layout of ["anonta", "a1"])
    for (const glyph of lines.join("")) assert.ok(own.findKey(layout, glyph), glyph);
});

test("text without spaces is split between syllables", () => {
  const joined = own.lessons["articles-1"].lines.join("").replaceAll(" ", "");
  const { lines } = prepare(joined);
  assert.equal(lines.join(""), joined);
  for (const line of lines) {
    assert.ok(line.length <= 72, line);
    assert.ok(!/^[ါ-ှၞ-ၠ]|^.်/u.test(line), line);
  }
});

test("preparing a lesson twice changes nothing", () => {
  for (const { lines } of Object.values(own.lessons)) {
    const once = prepare(lines.join("\n"));
    assert.deepEqual(prepare(once.lines.join("\n")), once);
    assert.deepEqual(once.leftOut, []);
  }
});

test("a lesson keeps its identity while its text stays the same", () => {
  const first = own.makeOwnLesson("One", "မန် ဗၟာ");
  assert.equal(own.makeOwnLesson("Two", " မန်  ဗၟာ ").id, first.id);
  assert.notEqual(own.makeOwnLesson("One", "မန် ဗၟာ မန်").id, first.id);
  assert.equal(own.makeOwnLesson("", "မန် ဗၟာ").title, "မန် ဗၟာ");
  assert.equal(own.makeOwnLesson("x", "only English"), null);
  assert.equal(own.makeOwnLesson("x", "မန် ".repeat(own.LONGEST_OWN_TEXT)), null);
  const merged = own.mergeOwnLessons([first], [plain(first), { title: "New", lines: ["ဍုၚ်"] }]);
  assert.deepEqual(plain(merged).map(({ title }) => title), ["One", "New"]);
});

test("a shared link brings back the same lesson, packed or not", async () => {
  const text = own.lessons["articles-1"].lines.join("\n");
  const lesson = own.makeOwnLesson("ကလော်", text);
  for (const context of [own, contextWith({ location })]) {
    const link = await context.linkToOwnLesson(lesson);
    const [address, payload] = link.split("#own=");
    assert.equal(address, "https://montypingtutor.com/practice.html");
    assert.match(payload, /^[\w-]+$/);
    assert.deepEqual(plain(await own.unpackOwnLesson(payload)), plain(lesson));
  }
});

test("damaged and oversized links are refused", async () => {
  const pack = async (value) => {
    const packed = new Blob([value]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return `z${Buffer.from(await new Response(packed).arrayBuffer()).toString("base64url")}`;
  };
  const good = await pack('["a","မန်"]');
  assert.equal((await own.unpackOwnLesson(good)).title, "a");
  const refused = ["", "z", "t", "zAAAA", good.slice(0, -6), await pack("[]"), await pack('["a","abc"]'), await pack("{}"), await pack(`["a","${"မ".repeat(5e6)}"]`)];
  for (const payload of refused) await assert.rejects(own.unpackOwnLesson(payload));
});

test("any mix of long and short words settles after one pass", () => {
  const words = Object.values(own.lessons).flatMap(({ lines }) => lines.join("").split(" "));
  for (let i = 0; i + 40 < words.length; i += 17) {
    const text = words.slice(i, i + 40).reduce((all, word, at) => all + (at % (2 + (i % 7)) ? "" : " ") + word, "");
    const once = prepare(text);
    assert.deepEqual(prepare(once.lines.join("\n")), once);
    assert.equal(once.lines.join("").replaceAll(" ", ""), text.replaceAll(" ", ""));
  }
});
