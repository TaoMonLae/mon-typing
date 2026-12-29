const PROGRESS_APP = "mon-typing-progress";
const PROGRESS_VERSION = 1;
const FASTEST = 999;

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const recordOf = (value) => (isRecord(value) ? value : {});
const listOf = (value) => (Array.isArray(value) ? value : []);

function scoreOf(entry) {
  const { wpm, accuracy, met } = recordOf(entry);
  if (!Number.isFinite(wpm) || !Number.isFinite(accuracy)) return null;
  const within = (value, most) =>
    Math.min(most, Math.max(0, Math.round(value)));
  return {
    wpm: within(wpm, FASTEST),
    accuracy: within(accuracy, 100),
    ...(met === true && { met }),
  };
}

function resultOf(row, isLesson) {
  const score = scoreOf(row);
  const at = new Date(recordOf(row).at);
  if (!score || !isLesson(row.lesson) || Number.isNaN(at.getTime())) return [];
  return [{ lesson: row.lesson, ...score, at: at.toISOString() }];
}

const progressFileName = (date = new Date()) =>
  `mon-typing-progress-${date.toISOString().slice(0, 10)}.json`;

function writeProgressFile(parts) {
  const saved = new Date().toISOString();
  return JSON.stringify({
    app: PROGRESS_APP,
    version: PROGRESS_VERSION,
    saved,
    ...parts,
  });
}

function readProgressFile(contents, { canBeFinished, isLesson }) {
  const file = JSON.parse(contents);
  const known =
    isRecord(file) &&
    file.app === PROGRESS_APP &&
    file.version >= 1 &&
    file.version <= PROGRESS_VERSION;
  if (!known) throw new Error("Not a Mon Typing progress file");
  const finished = {};
  for (const [id, entry] of Object.entries(recordOf(file.finished))) {
    const score = canBeFinished(id) && scoreOf(entry);
    if (score) finished[id] = score;
  }
  return {
    lesson: canBeFinished(file.lesson) ? file.lesson : null,
    settings: recordOf(file.settings),
    finished,
    results: listOf(file.results).flatMap((row) => resultOf(row, isLesson)),
    badges: listOf(file.badges),
    ownLessons: listOf(file.ownLessons),
    websiteSessions: recordOf(file.websiteSessions),
    appSessions: recordOf(file.appSessions),
    keys: recordOf(file.keys),
    tests: recordOf(file.tests),
    games: recordOf(file.games),
  };
}

function mergeFinished(here, added) {
  const merged = { ...here };
  for (const [id, { wpm, accuracy, met }] of Object.entries(added))
    merged[id] = {
      wpm: Math.max(wpm, here[id]?.wpm || 0),
      accuracy: Math.max(accuracy, here[id]?.accuracy || 0),
      ...((met || here[id]?.met) && { met: true }),
    };
  return merged;
}

function mergeResults(here, added, limit) {
  const rows = new Map();
  for (const row of [...here, ...added]) rows.set(`${row.at} ${row.lesson}`, row);
  return [...rows.values()]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-limit);
}

function mergeSessions(here, added) {
  const merged = { ...here };
  for (const [id, session] of Object.entries(added)) {
    const reached = here[id]?.finished?.length ?? -1;
    if (session.finished.length > reached) merged[id] = session;
  }
  return merged;
}

const countNew = (before, after) =>
  Object.keys(after).filter((id) => !Object.hasOwn(before, id)).length;
