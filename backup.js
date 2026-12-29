const SHARED_SETTINGS = {
  layout: "layout",
  language: "language",
  shuffle: "shuffle",
  sounds: "audio",
  hands: "guide",
  shiftLetters: "upper",
};
const toSharedResult = ({ lesson, dt, wpm, acc }) => ({
  lesson,
  wpm,
  accuracy: acc,
  at: dt,
});
const toRow = ({ lesson, at, wpm, accuracy }) => ({
  lesson,
  dt: at,
  wpm,
  acc: accuracy,
});
const mapValues = (record, change) =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [key, change(value)]),
  );
const toSharedScore = (score) => ({
  wpm: score.wpm || 0,
  accuracy: score.acc || 0,
  ...(score.met && { met: true }),
});
const toProgress = ({ wpm, accuracy, met }) => ({
  wpm,
  acc: accuracy,
  ...(met && { met }),
});

function packProgress(here) {
  const { prefs, progress, saves, rows, badges, keys, tests, own, games } =
    here;
  return writeProgressFile({
    lesson: prefs.lesson,
    settings: mapValues(SHARED_SETTINGS, (name) => prefs[name]),
    finished: mapValues(progress, toSharedScore),
    results: rows.map(toSharedResult),
    badges: Object.keys(badges).filter((id) => badges[id]),
    websiteSessions: saves,
    keys,
    tests,
    games,
    ownLessons: own,
  });
}

function knownSettings(settings, prefs) {
  const known = {};
  for (const [shared, name] of Object.entries(SHARED_SETTINGS)) {
    const value = settings[shared];
    if (typeof value === typeof prefs[name]) known[name] = value;
  }
  if (!Object.hasOwn(layouts, known.layout)) delete known.layout;
  if (!Object.hasOwn(TEXT, known.language)) delete known.language;
  return known;
}

function unpackProgress(contents, here) {
  const file = readProgressFile(contents, {
    canBeFinished,
    isLesson: isKnownLesson,
  });
  const { prefs, progress, saves, rows, badges } = here;
  const keys = mergeKeys(here.keys, file.keys);
  const tests = mergeTests(here.tests, file.tests);
  const games = mergeGames(here.games, file.games);
  const own = mergeOwnLessons(here.own, file.ownLessons);
  registerOwnLessons(own);
  const fresh = !Object.keys(progress).length && !rows.length;
  const finished = mergeFinished(
    mapValues(progress, toSharedScore),
    file.finished,
  );
  const results = mergeResults(
    rows.map(toSharedResult),
    file.results,
    HISTORY_LIMIT,
  );
  const times = new Set(rows.map(({ dt, lesson }) => `${dt} ${lesson}`));
  return {
    prefs: fresh
      ? {
          ...prefs,
          ...knownSettings(file.settings, prefs),
          lesson: isLesson(file.lesson) ? file.lesson : prefs.lesson,
        }
      : prefs,
    progress: mapValues(finished, toProgress),
    saves: mergeSessions(saves, usableSessions(file.websiteSessions)),
    rows: results.map(toRow),
    own,
    keys,
    tests,
    games,
    badges: {
      ...badges,
      ...Object.fromEntries(
        file.badges
          .filter((id) => Object.hasOwn(BADGES, id))
          .map((id) => [id, true]),
      ),
    },
    added: {
      lessons: countNew(progress, finished),
      results: results.filter(({ at, lesson }) => !times.has(`${at} ${lesson}`))
        .length,
      own: own.length - here.own.length,
      scores:
        !isSame(keys, here.keys) ||
        !isSame(tests, here.tests) ||
        !isSame(games, mergeGames({}, here.games)),
    },
  };
}

function download(file) {
  const link = el("a", {
    href: URL.createObjectURL(file),
    download: file.name,
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

const onTouch = () => window.matchMedia("(pointer: coarse)").matches;

async function handOver(contents) {
  const file = new File([contents], progressFileName(), {
    type: "application/json",
  });
  if (onTouch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === "AbortError") return false;
    }
  }
  download(file);
  return true;
}
