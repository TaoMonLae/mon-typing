const { test } = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const root = join(__dirname, "..");
const source = (file) => readFileSync(join(root, file), "utf8");
const guides = runInNewContext(source("tutorials/content.js") + "\nTUTORIALS");
const ids = guides.map((guide) => guide.id);

test("tutorial links have unique, stable identifiers", () => {
  assert.ok(ids.length);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("each tutorial has a title and video or written steps", () => {
  for (const guide of guides) {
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
  for (const guide of guides) {
    assert.equal(Boolean(guide.link), Boolean(guide.action), guide.id);
    if (!guide.link) continue;
    const [page, id] = guide.link.split("#");
    assert.match(page, /^[\w-]+\.html$/);
    assert.ok(existsSync(join(root, page)), page);
    if (id && page !== "practice.html")
      assert.ok(source(page).includes('id="' + id + '"'), guide.link);
  }
});
