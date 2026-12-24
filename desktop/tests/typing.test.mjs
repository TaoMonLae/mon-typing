import { test } from "node:test";
import assert from "node:assert/strict";
import { lessons, stages } from "../ui/data/lessons.js";
import { findKey, layouts } from "../ui/data/keymaps.js";
import { Typist } from "../ui/typist.js";

const everyLesson = stages.flatMap((stage) => stage.groups.flatMap((group) => group.lessons));

function play(typist, glyph, now) {
  const { code, shifted } = findKey(typist.layout, glyph);
  return typist.press(code, shifted, now);
}

for (const layout of Object.keys(layouts))
  test(`${layout} can finish every lesson`, () => {
    for (const id of everyLesson) {
      const typist = new Typist({ lines: lessons[id].lines, layout });
      let now = 0;
      while (!typist.done) assert.ok(play(typist, typist.steps[typist.position].glyph, (now += 200)).right, id);
      assert.equal(typist.accuracy, 100);
      assert.equal(typist.finished.length, lessons[id].lines.length);
    }
  });

test("ေ is typed after its consonant on both keyboards", () => {
  for (const layout of Object.keys(layouts)) {
    const typist = new Typist({ lines: ["တၟေၚ်"], layout });
    assert.equal(typist.steps.map(({ glyph }) => glyph).join("|"), "တ|ၟ|ေ|ၚ|်");
    assert.equal(play(typist, "ေ", 0).right, false);
  }
});

test("a missed Shift is reported and the letter stays", () => {
  const typist = new Typist({ lines: ["ဒ္ဂ"], layout: "anonta" });
  play(typist, "ဒ", 0);
  const miss = typist.press("KeyF", false, 100);
  assert.deepEqual([miss.right, miss.wanted, miss.typed], [false, "္", "်"]);
  assert.equal(typist.position, 1);
  assert.ok(play(typist, "္", 200).right);
  assert.equal(typist.missed["ဒ္ဂ"].count, 1);
});

test("the Backspace rule waits for the mistake to be deleted", () => {
  const typist = new Typist({ lines: ["က ခ"], layout: "anonta", wrongKey: "backspace" });
  play(typist, "ခ", 0);
  assert.equal(play(typist, "က", 100), null);
  typist.erase();
  assert.ok(play(typist, "က", 200).right);
});

test("a break longer than ten seconds does not lower the speed", () => {
  const typist = new Typist({ lines: ["ကခဂ ကခဂ"], layout: "anonta" });
  play(typist, "က", 0);
  play(typist, "ခ", 600000);
  play(typist, "ဂ", 600200);
  assert.equal(typist.time, 200);
});

test("a letter that is deleted and typed again counts once", () => {
  const typist = new Typist({ lines: ["ကခ"], layout: "anonta" });
  play(typist, "က", 0);
  typist.erase();
  play(typist, "က", 200);
  assert.deepEqual([typist.keys, typist.stats().keys], [1, 1]);
});

test("a saved lesson carries on at the same line", () => {
  const lines = ["က", "ခ", "ဂ"];
  const first = new Typist({ lines, layout: "anonta" });
  play(first, "က", 0);
  const second = new Typist({ lines, layout: "anonta", saved: JSON.parse(JSON.stringify(first.snapshot())) });
  assert.equal(second.text, "ခ");
  assert.equal(second.keys, 1);
});
