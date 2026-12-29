const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const read = (name) => readFileSync(join(__dirname, "..", name), "utf8");
const { stages, lessons, TEXT } = runInNewContext(
  `${read("lessons.js")}\n${read("text.js")}\n({ stages, lessons, TEXT })`,
  { window: {}, document: {}, navigator: {} },
);
const wordGroups = stages.find(({ id }) => id === "words").groups;
const wordLessons = wordGroups.flatMap((group) => group.lessons);

test("the lesson counts on the website are right", () => {
  const total = Object.keys(lessons).length;
  for (const page of ["index.html", "about.html", "practice.html"])
    assert.ok(read(page).includes(`${total} lessons`), page);
  const home = read("index.html");
  for (const { id, groups } of stages) {
    const count = groups.flatMap((group) => group.lessons).length;
    const card = home.split(`stage stage-${id}"`)[1].split("</a>")[0];
    const shown = card.match(/(\d+) lessons/)?.[1];
    if (shown) assert.equal(Number(shown), count, id);
  }
});

test("every lesson source has a credit", () => {
  for (const [id, { credit }] of Object.entries(lessons))
    if (credit) assert.ok(TEXT.en.credits[credit], id);
});

test("dictionary lessons come after the older ones, so progress stays with its lesson", () => {
  const numbers = (credit) =>
    wordLessons
      .filter((id) => lessons[id].credit === credit)
      .map((id) => Number(id.split("-")[1]));
  assert.equal(Math.min(...numbers("mondict")), 44);
  assert.equal(Math.max(...numbers("dictionary")), 43);
});

test("dictionary words are new to the course, and in Mon alphabetical groups", () => {
  const words = (credit) =>
    wordLessons
      .filter((id) => lessons[id].credit === credit)
      .flatMap((id) => lessons[id].lines.join(" ").split(" "));
  const added = words("mondict");
  const older = new Set([...words("dictionary"), ...words("wiki")]);
  assert.equal(new Set(added).size, added.length);
  assert.ok(!added.some((word) => older.has(word)));
  assert.ok(["ဟွံ", "ပ္ဍဲ", "ကေုာံ", "တုဲ"].every((word) => added.includes(word)));
  const order = [..."ကခဂဃၚစဆဇၛညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠၜအၝဣ"];
  const letters = wordGroups.slice(1).map(({ name }) => order.indexOf(name[0]));
  assert.deepEqual([...letters], [...letters].sort((a, b) => a - b));
  for (const { name, lessons: ids } of wordGroups.slice(1))
    for (const id of ids)
      for (const word of lessons[id].lines.join(" ").split(" "))
        assert.ok(name.includes(word[0]), `${word} in ${name}`);
});
