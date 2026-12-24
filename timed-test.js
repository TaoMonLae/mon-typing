const TEST_MINUTES = [1, 3, 5];
const TEST_SOURCES = ["proverbs", "sentences", "articles"];
const TEST_LINES_PER_MINUTE = 40;
const FEWEST_TEST_KEYS = 10;

function testLines(stageLessons, minutes, arrange) {
  const start = Math.floor(Math.random() * stageLessons.length);
  const lines = [
    ...stageLessons.slice(start),
    ...stageLessons.slice(0, start),
  ].flatMap((lesson) =>
    lesson.lines.map((text, i) => ({
      text,
      credit: lesson.credit,
      page: lesson.pages?.[i] ?? lesson.pages?.[0],
    })),
  );
  return arrange(lines).slice(0, minutes * TEST_LINES_PER_MINUTE);
}

function mergeTests(here, added) {
  const merged = { ...here };
  for (const minutes of TEST_MINUTES) {
    const { wpm, accuracy } = added?.[minutes] ?? {};
    const usable = [wpm, accuracy].every(
      (value) => Number.isFinite(value) && value >= 0,
    );
    if (usable && wpm > (merged[minutes]?.wpm || 0))
      merged[minutes] = { wpm, accuracy };
  }
  return merged;
}
