const PRACTICE = "practice";
const TEST = "test";
const OWN = "own";
const CONTINUOUS = ["paragraphs", "articles"];
const HISTORY_LIMIT = 200;

const lessonIds = (stage) => stage.groups.flatMap((group) => group.lessons);
const course = stages.flatMap(lessonIds);
const stageById = (id) => stages.find((stage) => stage.id === id);
const stageOf = (id) => stageById(lessons[id].stage);
const isContinuous = (id) => CONTINUOUS.includes(lessons[id].stage);
const isOwn = (id) => lessons[id]?.stage === OWN;
const isLesson = (id) => course.includes(id) || isOwn(id);
const keepsOrder = (id) => isContinuous(id) || isOwn(id);
const isIndexed = (stage) =>
  stage.groups.length > 1 && stage.groups.every(({ name }) => name.length < 5);
const nextLesson = (id) => course[(course.indexOf(id) + 1) % course.length];

function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function newSession(id, shuffle) {
  const order = lessons[id].lines.map((_, i) => i);
  return {
    level: id,
    order: shuffle && !keepsOrder(id) ? shuffled(order) : order,
    index: 0,
    pos: 0,
    finished: [],
    done: 0,
    ms: 0,
    errors: [],
    attempts: 0,
  };
}

function withAddedLines(saved, id) {
  const size = lessons[id].lines.length;
  const order = [...saved.order];
  for (let i = order.length; i < size; i++) order.push(i);
  return { ...saved, order };
}

function isUsable(saved, id) {
  const size = lessons[id].lines.length;
  return (
    saved.order.length === size &&
    new Set(saved.order).size === size &&
    saved.order.every((i) => Object.hasOwn(lessons[id].lines, i)) &&
    Number.isInteger(saved.index) &&
    saved.index >= 0 &&
    saved.index < size &&
    [saved.pos, saved.done, saved.ms, saved.attempts].every(
      (value) => Number.isFinite(value) && value >= 0,
    ) &&
    Array.isArray(saved.errors)
  );
}

function withFinishedLines(saved) {
  const { finished, index, order } = saved;
  const valid =
    Array.isArray(finished) &&
    finished.every((i) => Number.isInteger(i) && i >= 0 && i < order.length) &&
    !finished.includes(index) &&
    finished.length < order.length;
  return valid
    ? saved
    : { ...saved, finished: order.map((_, i) => i).slice(0, index) };
}

function cleanSession(saved, id) {
  const { lines } = lessons[id];
  const { order, index, pos, finished, done, ms, errors, attempts } =
    withFinishedLines(saved);
  const known = (error) =>
    typeof error === "string" ||
    (Object.hasOwn(lines, error?.line) && Number.isInteger(error.at));
  return {
    level: id,
    order,
    index,
    pos,
    finished,
    done,
    ms,
    errors: errors.filter(known),
    attempts,
  };
}

function usableSessions(stored) {
  const sessions = {};
  for (const id of Object.keys(lessons).filter(isLesson)) {
    if (!Array.isArray(stored?.[id]?.order)) continue;
    const saved = withAddedLines(stored[id], id);
    if (isUsable(saved, id)) sessions[id] = cleanSession(saved, id);
  }
  return sessions;
}

const savedSessions = () => usableSessions(read(STORAGE.sessions, {}));

const canBeFinished = (id) => course.includes(id) || OWN_ID.test(id);
const isKnownLesson = (id) =>
  id === PRACTICE || Object.hasOwn(OLD_LEVELS, id) || canBeFinished(id);

function savedHistory() {
  const rows = read(STORAGE.history, []);
  return Array.isArray(rows)
    ? rows.filter(
        (row) =>
          row &&
          isKnownLesson(row.lesson) &&
          Number.isFinite(row.wpm) &&
          Number.isFinite(row.acc),
      )
    : [];
}

const goalOf = (id) => GOALS[lessons[id].stage];

function creditOf({ level, order, index }) {
  const { credit, pages: sources, credits } = lessons[level];
  if (credits) return credits[order[index]];
  const line = sources?.length > 1 ? order[index] : 0;
  return { credit, page: sources?.[line] };
}

function prepareTest(source, minutes) {
  const inOrder = CONTINUOUS.includes(source);
  const lines = testLines(
    lessonIds(stageById(source)).map((id) => lessons[id]),
    minutes,
    inOrder ? (all) => all : shuffled,
  );
  lessons[TEST] = {
    stage: TEST,
    title: "",
    lines: lines.map(({ text }) => text),
    credits: lines,
  };
}

function prepareDrill(lines) {
  lessons[PRACTICE] = { stage: PRACTICE, title: "", lines };
}

const vocabulary = () => [
  ...new Set(
    lessonIds(stageById("words")).flatMap((id) =>
      lessons[id].lines.join(" ").split(" "),
    ),
  ),
];

const savedKeys = () => mergeKeys({}, read(STORAGE.keys, {}));
const savedTests = () => mergeTests({}, read(STORAGE.tests, {}));

function syllableAt(text, pos) {
  let from = 0;
  for (const cluster of clusters(text)) {
    if (from + cluster.length > pos)
      return { from, to: from + cluster.length, cluster };
    from += cluster.length;
  }
  return { from: 0, to: 0, cluster: "" };
}

function wordAt(text, at) {
  if (text[at] === " ") return "";
  return text.slice(0, at).split(" ").pop() + text.slice(at).split(" ")[0];
}

function missedWords(session) {
  const { lines } = lessons[session.level];
  const counts = new Map();
  for (const error of session.errors) {
    const word =
      typeof error === "string"
        ? error.trim()
        : wordAt(lines[error.line], error.at);
    if (word) counts.set(word, (counts.get(word) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([word]) => word);
}
