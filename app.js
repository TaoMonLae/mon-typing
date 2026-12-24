const IDLE = 10000;
const TRACK_LIMIT = 16;
const PROMPT_SIZES = [
  { name: "roomy", length: 40 },
  { name: "long", length: 64 },
  { name: "dense", length: Infinity },
];
const PASSAGE_LINES = 7;
const PASSAGE_LINES_WITH_KEYBOARD = 3;
const PASSAGE_LINES_ON_SMALL_PHONE = 2;
const phone = window.matchMedia("(max-width: 760px)");
const shortWindow = window.matchMedia("(max-height: 700px)");
const DRILL_WORDS = 8;
const DRILL_REPEATS = 5;
const HISTORY_ROWS = 50;
const REMIND_AFTER = 10;
const LARGEST_FILE = 5_000_000;
const VIEWS = ["practice", "lessons", "results", "history"];
const BADGES = {
  first_complete: "firstLesson",
  acc_100: "perfect",
  wpm_30: "fast",
  five_done: "fiveSessions",
};

const prefs = {
  layout: "anonta",
  language: "en",
  guide: true,
  audio: read(STORAGE.oldSound, true),
  shuffle: false,
  upper: true,
  lineKeyboard: true,
  passageKeyboard: window.matchMedia("(pointer: coarse)").matches,
  ...read(STORAGE.settings, {}),
};
if (!Object.hasOwn(layouts, prefs.layout)) prefs.layout = "anonta";
if (!Object.hasOwn(TEXT, prefs.language)) prefs.language = "en";
if (!course.includes(prefs.lesson)) prefs.lesson = course[0];

const progress = read(STORAGE.progress, {});
const saves = savedSessions();
let historyRows = savedHistory();

let session;
let text = "";
let steps = [];
let view = "practice";
let shelfId = lessons[prefs.lesson].stage;
let started = null;
let lastKey = 0;
let paused = false;
let shift = false;
let latched = false;
let wrong = null;

const t = (key) => TEXT[prefs.language][key] ?? TEXT.en[key];
const languageOf = (key) => (TEXT[prefs.language][key] ? prefs.language : "en");
const num = (value) =>
  prefs.language === "mnw"
    ? String(value).replace(/\d/g, (digit) => "၀၁၂၃၄၅၆၇၈၉"[digit])
    : String(value);

function say(node, key, content = t(key)) {
  node.lang = languageOf(key);
  node.textContent = content;
}

const stageName = (stage) =>
  prefs.language === "mnw" ? stage.mon : stage.name;
const lessonTitle = (id) => (id === PRACTICE ? "" : num(lessons[id].title));

function lessonName(id) {
  if (id === PRACTICE) return t("practiseMistakes");
  if (Object.hasOwn(OLD_LEVELS, id)) return OLD_LEVELS[id];
  return `${stageName(stageOf(id))} · ${lessonTitle(id)}`;
}

const elapsed = () =>
  session.ms + (started === null ? 0 : performance.now() - started);
const duration = (ms) =>
  `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const accuracy = () =>
  Math.min(
    session.errors.length ? 99 : 100,
    Math.round(
      100 * (1 - session.errors.length / Math.max(1, session.attempts)),
    ),
  );
const speed = () =>
  Math.round(
    ((session.done + session.pos) * 12000) / Math.max(1000, elapsed()),
  );
const upperCase = () => shift || latched;
const settingsOpen = () => !$("settings").hidden;
const isTyping = () => view === "practice" && !settingsOpen();
const lineAt = (index) => lessons[session.level].lines[session.order[index]];

function saveSettings() {
  write(STORAGE.settings, prefs);
}

function saveSession() {
  const untouched = !session.attempts && !session.index;
  if (session.level === PRACTICE || untouched) return;
  if (session.finished.length === session.order.length)
    delete saves[session.level];
  else saves[session.level] = { ...session, ms: elapsed() };
  write(STORAGE.sessions, saves);
}

function stopClock() {
  session.ms = elapsed();
  started = null;
}

function leaveSession() {
  stopClock();
  saveSession();
  shift = latched = false;
}

function loadLine() {
  text = lineAt(session.index);
  steps = keySteps(text);
  session.pos = syllableAt(text, session.pos).from;
  wrong = null;
}

function openLesson(id, fresh = false) {
  if (session) leaveSession();
  if (fresh) delete saves[id];
  session = saves[id] || newSession(id, prefs.shuffle);
  if (id !== PRACTICE) {
    shelfId = lessons[id].stage;
    if (prefs.lesson !== id) {
      prefs.lesson = id;
      saveSettings();
    }
  }
  paused = false;
  loadLine();
  show("practice");
}

function goToLine(index) {
  stopClock();
  session.index = index;
  session.pos = 0;
  paused = latched = false;
  loadLine();
  saveSession();
  drawPractice();
}

function show(name, focusHeading = name !== "practice") {
  view = name;
  for (const id of VIEWS) $(id).hidden = id !== name;
  $("settings").hidden = true;
  drawAll();
  window.scrollTo(0, 0);
  const heading = $(name).querySelector("h1");
  if (focusHeading) heading.focus({ preventScroll: true });
  else document.activeElement?.blur();
}

function openView(name) {
  leaveSession();
  $("fileStatus").textContent = "";
  show(name);
}

function openShelf(id) {
  shelfId = id;
  openView("lessons");
}

function backToLesson() {
  show(session.result ? "results" : "practice");
}

function countDone(stage) {
  return lessonIds(stage).filter((id) => progress[id]).length;
}

function drawStages(container) {
  const active = view === "lessons" ? shelfId : lessons[prefs.lesson].stage;
  container.replaceChildren(
    ...stages.map((stage) =>
      el(
        "button",
        {
          type: "button",
          "aria-current": stage.id === active && "true",
          onclick: () => openShelf(stage.id),
        },
        el("span", { lang: prefs.language }, stageName(stage)),
        el(
          "span",
          { class: "count" },
          `${num(countDone(stage))} / ${num(lessonIds(stage).length)}`,
        ),
      ),
    ),
  );
}

function drawLabels() {
  document.documentElement.lang = prefs.language;
  document
    .querySelectorAll("[data-text]")
    .forEach((node) => say(node, node.dataset.text));
  document
    .querySelectorAll("[data-label]")
    .forEach((node) =>
      node.setAttribute("aria-label", t(node.dataset.label)),
    );
  for (const button of document.querySelectorAll(".round, .theme-switch"))
    button.title = button.getAttribute("aria-label");
  $("settings")
    .querySelectorAll(".switch[value]")
    .forEach((button) =>
      button.setAttribute("aria-pressed", prefs[button.value]),
    );
  for (const button of $("languages").children)
    button.setAttribute("aria-pressed", button.value === prefs.language);
  for (const button of $("layouts").children)
    button.setAttribute("aria-pressed", button.value === prefs.layout);
}

function drawStrip() {
  const { level, order, index, finished } = session;
  const practising = view === "practice";
  if (level === PRACTICE) say($("stageName"), "practiseMistakes");
  else {
    $("stageName").lang = prefs.language;
    $("stageName").textContent = stageName(stageOf(level));
  }
  $("lessonTitle").textContent = lessonTitle(level);
  $("lesson").setAttribute("aria-label", t("chooseLesson")(lessonName(level)));
  $("lineProgress").hidden = $("stats").hidden = !practising;
  $("openHistory").setAttribute("aria-pressed", view === "history");
  const long = order.length > TRACK_LIMIT;
  $("track").hidden = long;
  $("track").setAttribute("aria-label", t("lines"));
  $("bar").hidden = !long;
  $("bar").max = order.length;
  $("bar").value = finished.length;
  const position = num(t("linePosition")(index + 1, order.length));
  $("bar").setAttribute("aria-label", position);
  $("linePosition").textContent = position;
  $("track").replaceChildren(
    ...order.map((_, i) => {
      const done = finished.includes(i);
      return el("button", {
        type: "button",
        class: done && "done",
        title: t("lineLabel")(i + 1, done),
        "aria-label": t("lineLabel")(i + 1, done),
        "aria-current": i === index && "step",
        onclick: (event) => {
          goToLine(i);
          if (!event.detail) $("track").children[i].focus();
        },
      });
    }),
  );
}

function drawStats() {
  const fresh = started === null && !session.ms;
  $("speed").textContent = num(fresh ? 0 : speed());
  $("accuracy").textContent = `${num(accuracy())}%`;
  $("time").textContent = num(duration(elapsed()));
}

function currentLine() {
  const { from, to, cluster } = syllableAt(text, session.pos);
  let start = 0;
  return text.split(/( )/).map((word) => {
    const end = start + word.length;
    const slice = (a, b) => text.slice(Math.max(a, start), Math.min(b, end));
    const holdsCursor = from >= start && from < end;
    const box = el(
      "span",
      { class: word === " " ? "gap" : "word" },
      el("span", { class: "typed" }, start < from ? slice(start, from) : ""),
      holdsCursor ? el("mark", {}, cluster === " " ? "\u00a0" : cluster) : "",
      holdsCursor ? slice(to, end) : start >= to ? word : "",
    );
    start = end;
    return box;
  });
}

function passageSize() {
  if (!prefs.passageKeyboard) return PASSAGE_LINES;
  return phone.matches && shortWindow.matches
    ? PASSAGE_LINES_ON_SMALL_PHONE
    : PASSAGE_LINES_WITH_KEYBOARD;
}

function drawPassage() {
  const { index, order, finished } = session;
  const size = passageSize();
  const above = Math.floor((size - 1) / 3);
  const last = Math.max(0, order.length - size);
  const first = Math.min(Math.max(0, index - above), last);
  $("prompt").replaceChildren(
    ...order.slice(first, first + size).map((_, offset) => {
      const i = first + offset;
      if (i === index)
        return el("div", { "aria-current": "true" }, currentLine());
      const state = finished.includes(i) ? "done" : "waiting";
      return el("div", { class: state }, lineAt(i));
    }),
  );
}

function drawPrompt() {
  const passage = isContinuous(session.level);
  const prompt = $("prompt");
  prompt.classList.toggle("passage", passage);
  prompt.classList.toggle("wrong", !!wrong);
  if (passage) drawPassage();
  else prompt.replaceChildren(...currentLine());
  $("ahead").hidden = passage;
  $("ahead").textContent = lineAt(session.index + 1) ?? "\u00a0";
}

function nextKey() {
  return findKey(prefs.layout, steps[session.pos].glyph);
}

function drawSequence() {
  const { from, to } = syllableAt(text, session.pos);
  $("sequence").replaceChildren(
    ...steps.slice(from, to).map(({ glyph }, i) => {
      const { code, shifted } = findKey(prefs.layout, glyph);
      const at = from + i;
      const name = code === "Space" ? t("space") : keyName(code);
      return el(
        "kbd",
        { class: at === session.pos ? "now" : at < session.pos ? "done" : null },
        shiftName(name, shifted),
        glyph === " " ? "" : mon(glyph),
      );
    }),
  );
}

function drawHint() {
  const { code, shifted } = nextKey();
  const name = code === "Space" ? t("space") : keyName(code);
  const wanted = code === "Space" ? t("space") : steps[session.pos].glyph;
  const hint = $("hint");
  hint.classList.toggle("error", !!wrong && !paused);
  if (paused) say(hint, "resume");
  else if (wrong)
    say(
      hint,
      "wrong",
      t("wrong")({
        typed: wrong.glyph === " " ? t("space") : wrong.glyph,
        wanted,
        name,
        shifted,
      }),
    );
  else say(hint, "hint", t("hint")({ finger: fingerOf(code), name, shifted }));
}

function drawCredit() {
  const { credit, pages: sources } = lessons[session.level];
  const line = sources?.length > 1 ? session.order[session.index] : 0;
  const page = sources?.[line];
  const link = $("credit");
  link.hidden = !credit;
  link.textContent = credit
    ? `${page ? `${pages[page]} · ` : ""}${TEXT.en.credits[credit]}`
    : "";
  link.lang = "en";
  if (page) link.href = `https://mnw.wikipedia.org/?curid=${page}`;
  else link.removeAttribute("href");
}

const keyboardPreference = () =>
  isContinuous(session.level) ? "passageKeyboard" : "lineKeyboard";

function drawTray() {
  const shown = prefs[keyboardPreference()];
  $("board").hidden = !shown;
  $("leftHand").hidden = $("rightHand").hidden = !prefs.guide;
  say($("toggleKeyboard"), shown ? "hideKeyboard" : "showKeyboard");
  $("toggleKeyboard").setAttribute("aria-expanded", shown);
  say($("pause"), paused ? "resume" : "pause");
  drawBoard({
    layout: prefs.layout,
    next: nextKey(),
    wrongCode: wrong?.code,
    wrongGlyph: wrong?.glyph,
    upper: upperCase(),
    showUpper: prefs.upper,
    spaceLabel: t("space"),
  });
}

function fitPrompt() {
  const { classList } = $("prompt");
  let size = PROMPT_SIZES.findIndex(({ length }) => text.length <= length);
  const apply = () =>
    PROMPT_SIZES.forEach(({ name }, i) => classList.toggle(name, i === size));
  apply();
  if (phone.matches) return;
  const tooTall = () => page.scrollHeight > window.innerHeight;
  while (size < PROMPT_SIZES.length - 1 && tooTall()) {
    size++;
    apply();
  }
}

function drawPractice() {
  $("practiceTitle").textContent = lessonName(session.level);
  drawStrip();
  drawPrompt();
  drawSequence();
  drawHint();
  drawCredit();
  drawTray();
  drawStats();
  if (view === "practice") fitPrompt();
}

function lessonButton(id, label, detail) {
  const { title, lines } = lessons[id];
  const state = progress[id] ? "done" : saves[id] ? "started" : "";
  const count = t("lineCount")(lines.length);
  return el(
    "button",
    {
      type: "button",
      class: `lesson-key ${state}`,
      "aria-label": [title, count, state && t(state)].filter(Boolean).join(", "),
      "aria-current": id === prefs.lesson && "true",
      onclick: () => openLesson(id),
    },
    mon(label),
    detail ? el("small", {}, num(count)) : "",
  );
}

function drawShelf() {
  const stage = stageById(shelfId);
  const indexed = isIndexed(stage);
  $("shelfName").lang = prefs.language;
  $("shelfName").textContent = stageName(stage);
  $("shelfCount").textContent =
    `${num(countDone(stage))} / ${num(lessonIds(stage).length)}`;
  say($("shelfNote"), indexed ? "byLetter" : "byOrder");
  $("shelf").className = indexed ? "by-letter" : "by-title";
  $("shelf").replaceChildren(
    ...stage.groups.map(({ name, lessons: ids }) => {
      const [english, monName = english] = name.split(" · ");
      const heading = prefs.language === "mnw" ? monName : english;
      return el(
        "section",
        {},
        name && el("h2", { lang: indexed ? "mnw" : prefs.language }, heading),
        el(
          "div",
          {},
          ids.map((id, i) =>
            indexed
              ? lessonButton(id, num(i + 1), false)
              : lessonButton(id, lessonTitle(id), true),
          ),
        ),
      );
    }),
  );
}

function recordResult() {
  const { level, errors } = session;
  const wpm = speed();
  const acc = accuracy();
  const previous = Math.max(
    progress[level]?.wpm || 0,
    ...historyRows.filter((row) => row.lesson === level).map((row) => row.wpm),
  );
  if (level !== PRACTICE) {
    progress[level] = {
      wpm: Math.max(wpm, progress[level]?.wpm || 0),
      acc: Math.max(acc, progress[level]?.acc || 0),
    };
    write(STORAGE.progress, progress);
  }
  historyRows = [
    ...historyRows,
    { lesson: level, dt: new Date().toISOString(), wpm, acc },
  ].slice(-HISTORY_LIMIT);
  write(STORAGE.history, historyRows);
  const badges = read(STORAGE.badges, {});
  badges.first_complete = true;
  if (wpm >= 30) badges.wpm_30 = true;
  if (!errors.length) badges.acc_100 = true;
  if (historyRows.length >= 5) badges.five_done = true;
  write(STORAGE.badges, badges);
  session.result = { wpm, acc, previous };
}

function missedStarts(lineIndex, line) {
  return new Set(
    session.errors
      .filter((error) => error.line === lineIndex)
      .map((error) => syllableAt(line, error.at).from),
  );
}

function transcriptLine(lineIndex) {
  const line = lessons[session.level].lines[lineIndex];
  const missed = missedStarts(lineIndex, line);
  let at = 0;
  return el(
    "li",
    {},
    line.split(/( )/).map((word) =>
      el(
        "span",
        { class: word === " " ? "gap" : "word" },
        (word === " " ? [word] : clusters(word)).map((cluster) => {
          const hit = missed.has(at);
          at += cluster.length;
          return hit
            ? el("span", { class: "missed" }, cluster === " " ? "\u00a0" : cluster)
            : cluster;
        }),
      ),
    ),
  );
}

function drawResults() {
  const { result, order, errors, ms } = session;
  if (!result) return;
  const { wpm, acc, previous } = result;
  say(
    $("resultSentence"),
    "finishedIn",
    num(t("finishedIn")(order.length, duration(ms))),
  );
  $("resultSpeed").textContent = num(wpm);
  $("resultAccuracy").textContent = `${num(acc)}%`;
  if (!previous) say($("resultRecord"), "firstTime");
  else {
    const key = wpm > previous ? "newBest" : "previousBest";
    say($("resultRecord"), key, num(t(key)(previous)));
  }
  const following = nextLesson(prefs.lesson);
  $("next").replaceChildren(
    el("span", { lang: prefs.language }, t("nextLesson")),
    mon(lessonTitle(following)),
  );
  $("drill").hidden = !missedWords(session).length;
  say($("transcriptTitle"), errors.length ? "missed" : "noMistakes");
  $("transcript").replaceChildren(...order.map(transcriptLine));
  drawReminder();
}

function unsavedResults() {
  const saved = Date.parse(read(STORAGE.backup, null)) || 0;
  return historyRows.filter(({ dt }) => Date.parse(dt) > saved).length;
}

function drawReminder() {
  const count = unsavedResults();
  $("reminder").hidden = count < REMIND_AFTER;
  say($("reminderText"), "unsavedResults", num(t("unsavedResults")(count)));
}

function sayFileStatus(key, content) {
  say($("fileStatus"), key, content);
}

async function saveProgressFile() {
  const contents = packProgress({
    prefs,
    progress,
    saves,
    rows: historyRows,
    badges: read(STORAGE.badges, {}),
  });
  if (!(await handOver(contents))) return;
  write(STORAGE.backup, new Date().toISOString());
  drawReminder();
  sayFileStatus("fileSaved");
}

function addProgress(contents) {
  const { added, ...merged } = unpackProgress(contents, {
    prefs,
    progress,
    saves,
    rows: historyRows,
    badges: read(STORAGE.badges, {}),
  });
  Object.assign(prefs, merged.prefs);
  replaceAll(progress, merged.progress);
  replaceAll(saves, merged.saves);
  historyRows = merged.rows;
  saveSettings();
  write(STORAGE.progress, progress);
  write(STORAGE.sessions, saves);
  write(STORAGE.history, historyRows);
  write(STORAGE.badges, merged.badges);
  session = null;
  openLesson(prefs.lesson);
  return added;
}

async function openProgressFile(file) {
  leaveSession();
  try {
    if (file.size > LARGEST_FILE) throw new Error("Too large");
    const added = addProgress(await file.text());
    show("history");
    if (added.lessons || added.results)
      sayFileStatus("fileAdded", num(t("fileAdded")(added)));
    else sayFileStatus("fileNothingNew");
  } catch {
    sayFileStatus("fileWrong");
  }
}

function chart(key, values, limit) {
  const width = 400;
  const height = 80;
  const gap = width / Math.max(1, values.length - 1);
  const points = values.map((value, i) => [
    Math.round(i * gap),
    Math.round(height - (height * value) / limit),
  ]);
  const [x, y] = points.at(-1);
  return el(
    "figure",
    {},
    el(
      "figcaption",
      {},
      el("span", { lang: languageOf(key) }, t(key)),
      el("span", {}, num(values.at(-1))),
    ),
    svg(
      "svg",
      { viewBox: `-4 -6 ${width + 8} ${height + 12}`, "aria-hidden": "true" },
      svg("path", { d: `M0 ${height}H${width}`, class: "base" }),
      svg("polyline", { points: points.join(" ") }),
      svg("circle", { cx: x, cy: y, r: 4 }),
    ),
  );
}

function historyTable(rows) {
  const heading = (key) =>
    el("th", { scope: "col", lang: languageOf(key) }, t(key));
  const date = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  });
  const day = (value) =>
    Number.isNaN(Date.parse(value)) ? "" : date.format(new Date(value));
  return el(
    "table",
    {},
    el(
      "thead",
      {},
      el("tr", {}, ["lesson", "speed", "accuracy", "date"].map(heading)),
    ),
    el(
      "tbody",
      {},
      rows.map((row) =>
        el(
          "tr",
          {},
          el("th", { scope: "row" }, lessonName(row.lesson)),
          el("td", {}, num(row.wpm)),
          el("td", {}, num(row.acc)),
          el("td", {}, num(day(row.dt))),
        ),
      ),
    ),
  );
}

function drawHistory() {
  const earned = read(STORAGE.badges, {});
  $("badges").replaceChildren(
    ...Object.entries(BADGES)
      .filter(([id]) => earned[id])
      .map(([, key]) => el("li", { lang: languageOf(key) }, t(key))),
  );
  if (!historyRows.length) {
    $("entries").replaceChildren(
      el("p", { class: "soft", lang: languageOf("noHistory") }, t("noHistory")),
    );
    return;
  }
  const recent = historyRows.slice(-HISTORY_ROWS);
  const speeds = recent.map((row) => row.wpm);
  const charts = el(
    "div",
    { class: "charts" },
    chart("speed", speeds, Math.max(60, ...speeds)),
    chart(
      "accuracy",
      recent.map((row) => row.acc),
      100,
    ),
  );
  $("entries").replaceChildren(
    recent.length > 1 ? charts : "",
    historyTable(recent.toReversed()),
  );
}

function drawAll() {
  drawLabels();
  drawStages($("railStages"));
  drawStages($("chipStages"));
  drawPractice();
  if (view === "lessons") drawShelf();
  if (view === "results") drawResults();
  if (view === "history") drawHistory();
}

let audioContext;
function tick(correct) {
  if (!prefs.audio || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  if (audioContext.state !== "running") audioContext.resume();
  const now = audioContext.currentTime;
  const note = audioContext.createOscillator();
  const gain = audioContext.createGain();
  note.frequency.value = correct ? 670 : 190;
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  note.connect(gain).connect(audioContext.destination);
  note.start();
  note.stop(now + 0.12);
}

function finishLine() {
  session.done += session.pos;
  session.pos = 0;
  if (!session.finished.includes(session.index))
    session.finished.push(session.index);
  const { finished, order } = session;
  if (finished.length === order.length) {
    stopClock();
    saveSession();
    recordResult();
    show("results");
    return;
  }
  do session.index = (session.index + 1) % order.length;
  while (finished.includes(session.index));
  loadLine();
  saveSession();
  drawPractice();
}

function erase() {
  if (!wrong && session.pos) session.pos--;
  wrong = null;
  paused = latched = false;
  drawPractice();
}

function press(code, shifted) {
  if (!isTyping()) return;
  if (code === "Shift") {
    latched = !latched;
    drawTray();
    return;
  }
  if (code === "Backspace") {
    erase();
    return;
  }
  const glyph = layouts[prefs.layout][code]?.[Number(shifted)];
  if (!glyph) return;
  paused = latched = false;
  lastKey = performance.now();
  started ??= lastKey;
  session.attempts++;
  const correct = text.startsWith(glyph, session.pos);
  tick(correct);
  if (!correct) {
    wrong = { code, glyph };
    session.errors.push({
      line: session.order[session.index],
      at: session.pos,
    });
    drawPractice();
    return;
  }
  wrong = null;
  session.pos += glyph.length;
  if (session.pos === text.length) finishLine();
  else drawPractice();
}

function pause() {
  leaveSession();
  paused = true;
  drawPractice();
}

function resume() {
  paused = false;
  drawPractice();
}

function closeSettings() {
  $("settings").hidden = true;
  $("openSettings").setAttribute("aria-expanded", "false");
}

function toggleSettings() {
  if (settingsOpen()) {
    closeSettings();
    return;
  }
  leaveSession();
  drawPractice();
  $("settings").hidden = false;
  $("openSettings").setAttribute("aria-expanded", "true");
}

function onEscape() {
  if (settingsOpen()) {
    closeSettings();
    $("openSettings").focus();
  } else if (view === "lessons" || view === "history") backToLesson();
  else if (view === "practice") (paused ? resume : pause)();
}

function startDrill() {
  lessons[PRACTICE] = {
    stage: PRACTICE,
    title: "",
    lines: missedWords(session)
      .slice(0, DRILL_WORDS)
      .map((word) => Array(DRILL_REPEATS).fill(word).join(" ")),
  };
  openLesson(PRACTICE, true);
}

function startOver() {
  window.removeEventListener("pagehide", leaveSession);
  window.location.reload();
}

function replaceAll(target, source) {
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, source);
}

function followOtherTab({ key, newValue }) {
  if (key === STORAGE.theme || key === STORAGE.oldSound) return;
  if (newValue === null) startOver();
  else if (key === STORAGE.sessions) replaceAll(saves, savedSessions());
  else if (key === STORAGE.history) historyRows = savedHistory();
  else if (key === STORAGE.progress) {
    replaceAll(progress, read(STORAGE.progress, {}));
    drawStages($("railStages"));
    drawStages($("chipStages"));
  }
}

function openHash() {
  const id = window.location.hash.slice(1);
  if (id === "history") {
    if (!session) openLesson(prefs.lesson);
    openView(id);
  } else if (course.includes(id)) openLesson(id);
  else if (stageById(id)) {
    if (!session) openLesson(prefs.lesson);
    openShelf(id);
  } else return false;
  try {
    window.history.replaceState(null, "", window.location.pathname);
  } catch {}
  return true;
}

document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing)
    return;
  if (event.code === "Escape") {
    onEscape();
    return;
  }
  if (!isTyping()) return;
  if (event.key === "Shift") {
    if (event.repeat) return;
    shift = true;
    drawTray();
    return;
  }
  const control = event.target.closest?.("button,a");
  if (control && event.code === "Space") return;
  if (!(event.code in layouts[prefs.layout] || event.code === "Backspace"))
    return;
  event.preventDefault();
  control?.blur();
  if (!event.repeat || event.code === "Backspace")
    press(event.code, event.shiftKey || latched);
});
document.addEventListener("keyup", (event) => {
  if (event.key !== "Shift") return;
  shift = false;
  if (isTyping()) drawTray();
});
document.addEventListener("click", (event) => {
  const inSettings = event.target.closest("#settings, #openSettings");
  if (settingsOpen() && !inSettings) closeSettings();
  if (event.detail && isTyping()) document.activeElement?.blur();
});
window.addEventListener("blur", () => {
  shift = false;
  if (started !== null) pause();
  else if (isTyping()) drawTray();
});
window.addEventListener("pagehide", leaveSession);
window.addEventListener("pageshow", ({ persisted }) => {
  if (persisted && !read(STORAGE.sessions, null)) startOver();
});
window.addEventListener("storage", followOtherTab);
window.addEventListener("hashchange", openHash);
setInterval(() => {
  if (started === null) return;
  if (performance.now() - lastKey > IDLE) {
    session.ms += lastKey - started;
    started = null;
    saveSession();
  }
  drawStats();
}, 500);

$("lesson").onclick = () =>
  view === "lessons" ? backToLesson() : openShelf(lessons[prefs.lesson].stage);
$("openHistory").onclick = () =>
  view === "history" ? backToLesson() : openView("history");
$("openSettings").onclick = toggleSettings;
$("closeSettings").onclick = () => {
  closeSettings();
  $("openSettings").focus();
};
$("settings").onclick = ({ target }) => {
  if (!target.matches(".switch[value]")) return;
  prefs[target.value] = !prefs[target.value];
  saveSettings();
  drawAll();
  if (target.value === "audio") tick(true);
};
$("languages").onclick = ({ target }) => {
  if (!target.value) return;
  prefs.language = target.value;
  saveSettings();
  drawAll();
};
$("layouts").onclick = ({ target }) => {
  if (!target.value) return;
  prefs.layout = target.value;
  wrong = null;
  saveSettings();
  drawAll();
};
$("toggleKeyboard").onclick = () => {
  const name = keyboardPreference();
  prefs[name] = !prefs[name];
  saveSettings();
  drawPractice();
};
$("restart").onclick = () => goToLine(session.index);
$("pause").onclick = () => (paused ? resume : pause)();
$("next").onclick = () => openLesson(nextLesson(prefs.lesson));
$("retry").onclick = () => openLesson(session.level, true);
$("drill").onclick = startDrill;
$("backToLesson").onclick = backToLesson;
$("saveFile").onclick = saveProgressFile;
$("reminderSave").onclick = saveProgressFile;
$("openFile").onclick = () => $("progressFile").click();
$("progressFile").onchange = ({ target }) => {
  const [file] = target.files;
  target.value = "";
  if (file) openProgressFile(file);
};
$("resultTitle").onkeydown = (event) => {
  if (event.key === "Enter" && !event.repeat) $("next").click();
};

document
  .querySelectorAll("[data-icon]")
  .forEach((node) => node.append(icon(node.dataset.icon)));
buildBoard((code) => press(code, upperCase()));
if (!openHash()) openLesson(prefs.lesson);
