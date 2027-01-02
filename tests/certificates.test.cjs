const { test } = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const ROOT = join(__dirname, "..");
const FILES = ["store.js", "lessons.js", "text.js", "dates.js", "certificates.js"];
const site = runInNewContext(
  [
    "const THEME_KEY = ''; const lessonIds = (stage) => stage.groups.flatMap((group) => group.lessons);",
    ...FILES.map((name) => readFileSync(join(ROOT, name), "utf8")),
    "({ stages, lessons, TEXT, CERTIFICATES, MON_MONTHS, MON_SHORT_MONTHS, monDate, englishDate, shortDate, isStageDone, stageDate, lessonIds })",
  ].join("\n"),
  {},
);
const plain = (value) => JSON.parse(JSON.stringify(value));
const alphabet = site.stages[0];
const ids = site.lessonIds(alphabet);

test("every stage has a certificate, its pictures and its news", () => {
  assert.deepEqual(Object.keys(site.CERTIFICATES), plain(site.stages.map(({ id }) => id)));
  for (const { bird, grown } of Object.values(site.CERTIFICATES)) {
    for (const ending of ["", "-black", "-small"]) assert.ok(existsSync(join(ROOT, `${bird}${ending}.webp`)), bird);
    assert.ok(site.TEXT.en[grown], grown);
  }
});

test("the words in a frame come from the lessons of its stage", () => {
  for (const stage of site.stages) {
    const known = site.lessonIds(stage).flatMap((id) => {
      const { title, lines } = site.lessons[id];
      return [...lines, ...lines.flatMap((line) => line.split(" ")), title, title.split("၊")[0], title.replace(/ \(.*\)/, "")];
    });
    const frame = site.CERTIFICATES[stage.id].frame.flat();
    assert.deepEqual(plain(frame.filter((text) => !known.includes(text))), [], stage.id);
  }
});

test("a letter frame is filled by whole rounds of its letters", () => {
  for (const { grid, frame } of Object.values(site.CERTIFICATES)) {
    if (!grid) assert.equal(frame.length, 4);
    else assert.equal((2 * (grid.across + grid.down) - 4) % frame.length, 0);
  }
});

test("a stage is done when every lesson is finished, at any speed", () => {
  const progress = Object.fromEntries(ids.map((id) => [id, { wpm: 1, acc: 10 }]));
  assert.ok(site.isStageDone(alphabet, progress));
  delete progress[ids[3]];
  assert.ok(!site.isStageDone(alphabet, progress));
});

test("the certificate keeps the day the stage was finished", () => {
  const rows = [
    { lesson: ids[0], dt: "2026-12-30T04:00:00Z" },
    { lesson: ids[1], dt: "2027-01-02T04:00:00Z" },
    { lesson: ids[0], dt: "2027-03-05T04:00:00Z" },
    { lesson: "words-1", dt: "2027-04-05T04:00:00Z" },
  ];
  assert.equal(site.stageDate(alphabet, rows).toISOString(), "2027-01-02T04:00:00.000Z");
});

test("dates are written in Mon and in English", () => {
  const day = new Date(2027, 0, 2);
  assert.equal(site.monDate(day), "၂ ဂျာန်နျူအာရဳ ၂၀၂၇");
  assert.equal(site.englishDate(day), "2 January 2027");
  assert.equal(site.shortDate(new Date(2027, 6, 9), "mnw"), "9 ဂျူ");
  assert.equal(site.shortDate("no date", "en"), "");
  for (const months of [site.MON_MONTHS, site.MON_SHORT_MONTHS]) {
    assert.equal(new Set(months).size, 12);
    assert.ok(!months.join("").includes("င"));
  }
});
