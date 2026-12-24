const RECENT_PRESSES = 20;
const ENOUGH_PRESSES = 5;
const WEAK_FROM = 2;
const WEAK_KEYS = 5;
const DRILL_WORDS_PER_KEY = 8;
const LONE_KEY_REPEATS = 5;
const HEAT_LEVELS = [
  { name: "none", label: "heatNone" },
  { name: "low", label: "heatLow", below: 2 },
  { name: "some", label: "heatSome", below: 5 },
  { name: "more", label: "heatMore", below: 10 },
  { name: "most", label: "heatMost", below: Infinity },
];

const isTally = (value) => Number.isFinite(value) && value >= 0;
const pressesOf = ({ hits, misses }) => hits + misses;
const missRate = (entry) => Math.round((100 * entry.misses) / pressesOf(entry));
const isMeasured = (entry) => !!entry && pressesOf(entry) >= ENOUGH_PRESSES;

function countKey(glyphs, wanted, typed) {
  const entry = (glyphs[wanted] ??= {
    hits: 0,
    misses: 0,
    recent: "",
    typed: {},
  });
  const right = typed === wanted;
  if (right) entry.hits += 1;
  else {
    entry.misses += 1;
    if (typed) entry.typed[typed] = (entry.typed[typed] || 0) + 1;
  }
  entry.recent = (entry.recent + (right ? "1" : "0")).slice(-RECENT_PRESSES);
}

const isKnownKey = (entry) =>
  entry?.recent.length === RECENT_PRESSES &&
  entry.recent.replaceAll("1", "").length <= 1;

function missRateOfKey(glyphs, pair) {
  const rates = pair
    .map((glyph) => glyphs[glyph])
    .filter(isMeasured)
    .map(missRate);
  return rates.length ? Math.max(...rates) : null;
}

const heatOf = (percent) =>
  percent === null
    ? HEAT_LEVELS[0]
    : HEAT_LEVELS.find(({ below }) => percent < below);

function weakestKeys(glyphs) {
  return Object.entries(glyphs)
    .filter(([glyph, entry]) => glyph !== " " && isMeasured(entry))
    .map(([glyph, entry]) => ({
      glyph,
      percent: missRate(entry),
      typed: Object.entries(entry.typed).sort((a, b) => b[1] - a[1])[0]?.[0],
    }))
    .filter(({ percent }) => percent >= WEAK_FROM)
    .sort((a, b) => b.percent - a.percent)
    .slice(0, WEAK_KEYS);
}

function weakKeysHeading(layout, weak) {
  if (!weak.length) return "strongKeys";
  const shiftMissed = weak.filter(
    ({ glyph, typed }) =>
      typed && findKey(layout, typed)?.code === findKey(layout, glyph).code,
  );
  return shiftMissed.length > weak.length / 2 ? "shiftMistakes" : "weakKeys";
}

function keyDrill(glyphs, words) {
  return glyphs.map((glyph) => {
    const using = words
      .filter((word) => word.includes(glyph))
      .sort((a, b) => a.length - b.length)
      .slice(0, DRILL_WORDS_PER_KEY);
    return (using.length ? using : Array(LONE_KEY_REPEATS).fill(glyph)).join(" ");
  });
}

function usableKey(entry) {
  if (!isRecord(entry) || !isTally(entry.hits) || !isTally(entry.misses))
    return null;
  const typed = Object.fromEntries(
    Object.entries(recordOf(entry.typed)).filter(([, count]) => isTally(count)),
  );
  const recent = /^[01]{0,20}$/.test(entry.recent) ? entry.recent : "";
  return { hits: entry.hits, misses: entry.misses, recent, typed };
}

function mergeKeys(here, added) {
  const merged = { ...here };
  for (const [layout, map] of Object.entries(layouts)) {
    const known = new Set([...Object.values(map).flat().join("")]);
    const glyphs = { ...here[layout] };
    for (const [glyph, entry] of Object.entries(added?.[layout] ?? {})) {
      const key = known.has(glyph) && usableKey(entry);
      const before = glyphs[glyph] ? pressesOf(glyphs[glyph]) : 0;
      if (key && pressesOf(key) > before) glyphs[glyph] = key;
    }
    if (Object.keys(glyphs).length) merged[layout] = glyphs;
  }
  return merged;
}
