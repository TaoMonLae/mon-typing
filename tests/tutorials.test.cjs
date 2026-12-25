const { test } = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const root = join(__dirname, "..");
const source = (file) => readFileSync(join(root, file), "utf8");
const guides = runInNewContext(source("tutorials/content.js") + "\nTUTORIALS");
const ids = guides.map((guide) => guide.id);
const versions = guides.flatMap((guide) =>
  guide.a1 ? [guide, { ...guide, ...guide.a1 }] : [guide],
);
const location = { search: "" };
const keyboard = runInNewContext(
  [source("keymaps.js"), source("keyboard.js"), "({ findKey, keyName, linkedLayout })"].join("\n"),
  { window: {}, location, URLSearchParams },
);

test("tutorial links have unique, stable identifiers", () => {
  assert.ok(ids.length);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("each tutorial has a title and video or written steps", () => {
  for (const guide of versions) {
    assert.ok(guide.title.trim(), guide.id);
    assert.ok(guide.video || guide.steps?.length, guide.id);
    if (guide.steps) {
      assert.ok(Array.isArray(guide.steps), guide.id);
      for (const step of guide.steps) assert.ok(step.trim(), guide.id);
    }
    if (guide.poster || guide.captions) assert.ok(guide.video, guide.id);
    for (const file of [guide.video, guide.captions, guide.poster].filter(Boolean)) {
      assert.match(file, /^media\/[\w./-]+$/);
      assert.ok(existsSync(join(root, file)), file);
    }
    if (guide.captions) assert.match(source(guide.captions), /^WEBVTT/);
  }
});

test("tutorial actions point to local pages", () => {
  for (const guide of versions) {
    assert.equal(Boolean(guide.link), Boolean(guide.action), guide.id);
    if (!guide.link) continue;
    const [page, id] = guide.link.split("#");
    assert.match(page, /^[\w-]+\.html$/);
    assert.ok(existsSync(join(root, page)), page);
    if (id && page !== "practice.html")
      assert.ok(source(page).includes('id="' + id + '"'), guide.link);
  }
});

test("both first-word videos and lesson instructions match the tutor keyboards", () => {
  const word = guides.find((guide) => guide.id === "first-word");
  const lesson = guides.find((guide) => guide.id === "first-lesson");
  assert.equal(word.example, "မန်");
  assert.equal(lesson.example, "က");
  assert.ok(word.video && word.a1.video);
  assert.notEqual(word.video, word.a1.video);
  for (const layout of ["anonta", "a1"]) {
    for (const [guide, text] of [[word, "မန်"], [lesson, "က ခ"]]) {
      const { steps } = layout === "a1" ? guide.a1 : guide;
      const keys = Array.from(steps.join(" ").matchAll(/\[([^\]]+)\]/g), (match) => match[1]);
      const expected = [...text].flatMap((glyph) => {
        const { code, shifted } = keyboard.findKey(layout, glyph);
        const name = keyboard.keyName(code);
        return shifted ? ["Shift", name] : [name];
      });
      assert.deepEqual(keys.slice(0, expected.length), expected, guide.id + " " + layout);
    }
  }
});

test("the homepage offers the same two introductions and captions as Tutorials", () => {
  const home = source("index.html");
  const dialog = home.match(/<dialog id="introDialog"[\s\S]*?<\/dialog>/)[0];
  const word = guides.find((guide) => guide.id === "first-word");
  const choices = [...dialog.matchAll(/<button\b[^>]*\bdata-video="[^"]+"[^>]*>/g)];
  assert.equal(choices.length, 2);
  for (const [layout, guide] of [["anonta", word], ["a1", word.a1]]) {
    const button = choices.find(([tag]) => tag.includes(`value="${layout}"`));
    assert.ok(button, layout);
    assert.ok(button[0].includes(`data-video="${guide.video}"`), layout);
    assert.ok(button[0].includes(`data-poster="${guide.poster}"`), layout);
    assert.ok(dialog.includes(`src="${guide.captions || word.captions}"`), layout);
  }
  assert.match(dialog, /<video\b[^>]*preload="none"/);
  assert.doesNotMatch(dialog, /<video\b[^>]*\bsrc=/);
});

test("layout previews use letters available on both keyboards", () => {
  for (const guide of guides.filter((item) => item.a1)) {
    assert.ok(guide.example?.length, guide.id);
    for (const glyph of guide.example) {
      assert.ok(keyboard.findKey("anonta", glyph), guide.id);
      assert.ok(keyboard.findKey("a1", glyph), guide.id);
    }
  }
});

test("tutorial links select a valid layout or fall back to the learner’s keyboard", () => {
  location.search = "?layout=a1";
  assert.equal(keyboard.linkedLayout("anonta"), "a1");
  location.search = "?layout=anonta";
  assert.equal(keyboard.linkedLayout("a1"), "anonta");
  location.search = "?layout=unknown";
  assert.equal(keyboard.linkedLayout("a1"), "a1");
  location.search = "";
  assert.equal(keyboard.linkedLayout("a1"), "a1");
  assert.equal(keyboard.linkedLayout(), "anonta");
});
