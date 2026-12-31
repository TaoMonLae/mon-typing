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
const VIEW_MARGIN = 8;
const phone = window.matchMedia(
  "(max-width: 900px), (max-height: 500px)",
);
const phoneScreen = window.matchMedia(
  "(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 500px)",
);
const shortWindow = window.matchMedia("(max-height: 700px)");
const DRILL_WORDS = 8;
const DRILL_REPEATS = 5;
const HISTORY_ROWS = 50;
const REMIND_AFTER = 10;
const LARGEST_FILE = 5_000_000;
const VIEWS = [
  "practice",
  "lessons",
  "results",
  "history",
  "keys",
  "own",
  "games",
  "game",
  "gameOver",
];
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
  phoneKeys: true,
  lineKeyboard: true,
  gameKeyboard: true,
  testMinutes: TEST_MINUTES[0],
  testSource: TEST_SOURCES[0],
  passageKeyboard: onTouch(),
  ...read(STORAGE.settings, {}),
};
prefs.layout = linkedLayout(prefs.layout);
if (!Object.hasOwn(TEXT, prefs.language)) prefs.language = "en";
let ownLessons = mergeOwnLessons([], read(STORAGE.own, []));
registerOwnLessons(ownLessons);
if (!isLesson(prefs.lesson)) prefs.lesson = course[0];
if (!TEST_MINUTES.includes(prefs.testMinutes))
  prefs.testMinutes = TEST_MINUTES[0];
if (!TEST_SOURCES.includes(prefs.testSource))
  prefs.testSource = TEST_SOURCES[0];

const progress = read(STORAGE.progress, {});
const saves = savedSessions();
const keyTallies = savedKeys();
const testBests = savedTests();
let historyRows = savedHistory();

let session;
let text = "";
let steps = [];
let view = "practice";
let shelfId = stageOf(prefs.lesson)?.id ?? stages[0].id;
let started = null;
let lastKey = 0;
let paused = false;
let shift = false;
let latched = false;
let layer = "letters";
let wrong = null;
let keysChanged = false;

const t = (key) => TEXT[prefs.language][key] ?? TEXT.en[key];
const languageOf = (key) => (TEXT[prefs.language][key] ? prefs.language : "en");
const num = (value) =>
  prefs.language === "mnw"
    ? String(value).replace(/\d/g, (digit) => "၀၁၂၃၄၅၆၇၈၉"[digit])
    : String(value);

const wholeWords = (content) =>
  content
    .split(/( )/)
    .map((word) => (word === " " ? word : el("span", { class: "word" }, word)));

function say(node, key, content = t(key)) {
  const language = languageOf(key);
  if (node.lang === language && node.textContent === content) return;
  node.lang = language;
  if (node.lang === "mnw" && node.matches("h1, h2, p"))
    node.replaceChildren(...wholeWords(content));
  else node.textContent = content;
}

const stageName = (stage) =>
  prefs.language === "mnw" ? stage.mon : stage.name;
const lessonTitle = (id) =>
  isOwn(id) ? lessons[id].title : num(lessons[id].title);

function lessonName(id) {
  if (id === PRACTICE) return t("practiseMistakes");
  if (id === TEST) return t("timedTest");
  if (Object.hasOwn(OLD_LEVELS, id)) return OLD_LEVELS[id];
  if (isOwn(id)) return `${t("myLessons")} · ${lessonTitle(id)}`;
  if (OWN_ID.test(id)) return t("myLessons");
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
const usesPhoneKeys = () => prefs.phoneKeys && phoneScreen.matches;
const phoneMap = () => phoneKeyboards[prefs.layout].map;
const keyFor = (glyph) =>
  usesPhoneKeys()
    ? findPhoneKey(prefs.layout, glyph)
    : findKey(prefs.layout, glyph);
const glyphOn = (code, shifted) =>
  (phoneMap()[code] ?? layouts[prefs.layout][code])?.[Number(shifted)];
const isTest = () => session?.level === TEST;
const isRunningTest = () => isTest() && started !== null;
const timeLeft = () => Math.max(0, session.limit - elapsed());
const layoutTallies = () => (keyTallies[prefs.layout] ??= {});
const weakGlyphs = () =>
  weakestKeys(layoutTallies()).map(({ glyph }) => glyph);
const settingsOpen = () => !$("settings").hidden;
const isTyping = () =>
  ["practice", "game"].includes(view) && !settingsOpen();
const lineAt = (index) => lessons[session.level].lines[session.order[index]];

function saveSettings() {
  write(STORAGE.settings, prefs);
}

function saveSession() {
  const untouched = !session.attempts && !session.index;
  if (!isLesson(session.level) || untouched) return;
  if (session.finished.length === session.order.length)
    delete saves[session.level];
  else saves[session.level] = { ...session, ms: elapsed() };
  write(STORAGE.sessions, saves);
}

function saveKeys() {
  if (keysChanged) write(STORAGE.keys, keyTallies);
  keysChanged = false;
}

function stopClock() {
  session.ms = elapsed();
  started = null;
}

function leaveSession() {
  stopClock();
  saveSession();
  saveKeys();
  shift = latched = false;
  layer = "letters";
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
  if (isLesson(id)) {
    shelfId = stageOf(id)?.id ?? shelfId;
    if (prefs.lesson !== id) {
      prefs.lesson = id;
      saveSettings();
    }
  }
  paused = false;
  loadLine();
  show("practice");
}

function openTest() {
  if (session) leaveSession();
  prepareTest(prefs.testSource, prefs.testMinutes);
  session = { ...newSession(TEST), limit: prefs.testMinutes * 60000 };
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

function show(name, focusHeading = !["practice", "game"].includes(name)) {
  if (view === "game" && name !== "game") closeGame();
  view = name;
  $("results").classList.remove("arriving");
  $(name === "game" ? "gameTray" : "practiceTray").append($("board"));
  for (const id of VIEWS) $(id).hidden = id !== name;
  $("settings").hidden = true;
  drawAll();
  window.scrollTo(0, 0);
  keepLineInView();
  const heading = $(name).querySelector("h1");
  if (focusHeading) heading.focus({ preventScroll: true });
  else document.activeElement?.blur();
}

function openView(name) {
  leaveSession();
  $("fileStatus").textContent = "";
  $("ownStatus").hidden = $("ownLinkBox").hidden = true;
  show(name);
}

function openPlace(id) {
  if (id === OWN) openView(OWN);
  else openShelf(id);
}

function openShelf(id) {
  shelfId = id;
  openView("lessons");
}

function backToLesson() {
  if (isTest() && !session.result) {
    openTest();
    return;
  }
  show(session.result ? "results" : "practice");
}

function countDone(stage) {
  return lessonIds(stage).filter((id) => progress[id]).length;
}

function activePlace() {
  if (view === "keys" || view === OWN) return view;
  if (isRound()) return lessons[session.level].stage;
  if (isGameView()) return "games";
  if (view === "lessons") return shelfId;
  return isTest() && view !== "history" ? TEST : lessons[prefs.lesson].stage;
}

function drawTools(container) {
  const tool = (id, key, open) =>
    el(
      "button",
      {
        type: "button",
        lang: languageOf(key),
        "aria-current": id === activePlace() && "true",
        onclick: open,
      },
      t(key),
    );
  container.replaceChildren(
    tool(OWN, "myLessons", () => openView(OWN)),
    tool("keys", "myKeys", () => openView("keys")),
    tool(TEST, "timedTest", openTest),
    tool("games", "games", () => openView("games")),
  );
}

function drawStages(container) {
  const active = activePlace();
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
  for (const button of document.querySelectorAll(".layouts button"))
    button.setAttribute("aria-pressed", button.value === prefs.layout);
}

function drawStrip() {
  const { level, order, index, finished } = session;
  const practising = view === "practice";
  if (level === PRACTICE) say($("stageName"), "practiseMistakes");
  else if (level === TEST) say($("stageName"), "timedTest");
  else if (isOwn(level)) say($("stageName"), "myLessons");
  else {
    $("stageName").lang = prefs.language;
    $("stageName").textContent = stageName(stageOf(level));
  }
  $("lessonTitle").textContent = lessonTitle(level);
  $("lesson").setAttribute("aria-label", t("chooseLesson")(lessonName(level)));
  $("lineProgress").hidden = !practising || isTest();
  $("stats").hidden = !practising;
  $("time").hidden = isTest();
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
        title: num(t("lineLabel")(i + 1, done)),
        "aria-label": num(t("lineLabel")(i + 1, done)),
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
  if (isTest()) drawClock();
}

function drawClock() {
  const seconds = Math.ceil(timeLeft() / 1000);
  $("clock").textContent = num(duration(seconds * 1000));
}

function choice(name, value, key, label = t(key)) {
  return el(
    "button",
    {
      type: "button",
      lang: languageOf(key),
      "aria-pressed": String(prefs[name] === value),
      onclick: () => {
        prefs[name] = value;
        saveSettings();
        openTest();
      },
    },
    label,
  );
}

function drawTestBar() {
  $("testBar").hidden = !isTest();
  if (!isTest()) return;
  $("testBar").classList.toggle("running", isRunningTest());
  $("testMinutes").replaceChildren(
    ...TEST_MINUTES.map((minutes) =>
      choice("testMinutes", minutes, "minutes", num(t("minutes")(minutes))),
    ),
  );
  $("testSource").replaceChildren(
    ...TEST_SOURCES.map((id) =>
      choice("testSource", id, "course", stageName(stageById(id))),
    ),
  );
  const best = testBests[prefs.testMinutes]?.wpm;
  if (best) say($("testBest"), "testBest", num(t("testBest")(best)));
  else say($("testBest"), "notTaken");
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

const nextKey = () => keyFor(steps[session.pos].glyph);

function keyLabel(glyph) {
  const { code, shifted } = keyFor(glyph);
  if (code === "Space") return t("space");
  if (!usesPhoneKeys()) return shiftName(keyName(code), shifted);
  if (shifted) return "Shift";
  return layerOf(code) === "numbers" ? LAYER_LABELS.numbers : "";
}

function keyWords(glyph) {
  const { code, shifted } = keyFor(glyph);
  const spoken = code === "Space" ? t("space") : glyph;
  if (!usesPhoneKeys()) {
    const name = code === "Space" ? spoken : keyName(code);
    return { finger: fingerOf(code), name, shifted, wanted: spoken };
  }
  const step = phoneStep({ code, shifted }, { layer, upper: upperCase() });
  const first = { Layer: LAYER_LABELS[otherLayer(layer)], Shift: "Shift" }[step];
  return { tap: true, first, name: spoken, wanted: spoken };
}

function drawKeySequence(node, line, pos) {
  const { from, to } = syllableAt(line, pos);
  node.replaceChildren(
    ...keySteps(line).slice(from, to).map(({ glyph }, i) => {
      const at = from + i;
      return el(
        "kbd",
        { class: at === pos ? "now" : at < pos ? "done" : null },
        keyLabel(glyph),
        glyph === " " ? "" : mon(glyph),
      );
    }),
  );
}

function drawHint() {
  const words = keyWords(steps[session.pos].glyph);
  const hint = $("hint");
  hint.classList.toggle("error", !!wrong && !paused);
  if (paused) say(hint, "resume");
  else if (wrong)
    say(
      hint,
      "wrong",
      t("wrong")({
        ...words,
        typed: wrong.glyph === " " ? t("space") : wrong.glyph,
      }),
    );
  else say(hint, "hint", t("hint")(words));
}

function drawCredit() {
  const { credit, page } = creditOf(session);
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

function boardState(next, slip) {
  const state = {
    layout: prefs.layout,
    next,
    wrongCode: slip?.code,
    wrongGlyph: slip?.glyph,
    upper: upperCase(),
    showUpper: prefs.upper,
    spaceLabel: t("space"),
  };
  if (!usesPhoneKeys()) return state;
  return {
    ...state,
    map: phoneMap(),
    layer,
    next: { code: phoneStep(next, { layer, upper: upperCase() }) },
    wrongCode: slip && keyFor(slip.glyph)?.code,
  };
}

function setUpBoard() {
  const phoneKeys = usesPhoneKeys();
  $("keyboard").classList.toggle("phone-keyboard", phoneKeys);
  document.body.classList.toggle("phone-keys", phoneKeys);
  if (phoneKeys)
    layKeys(
      `${prefs.layout} ${layer}`,
      phoneKeyboards[prefs.layout].rows[layer],
      pressBoardKey,
    );
  else layKeys("computer", BOARD_ROWS, pressBoardKey);
}

function drawTray() {
  const shown = prefs[keyboardPreference()];
  $("board").hidden = !shown;
  $("leftHand").hidden = $("rightHand").hidden = !prefs.guide;
  say($("toggleKeyboard"), shown ? "hideKeyboard" : "showKeyboard");
  $("toggleKeyboard").setAttribute("aria-expanded", shown);
  $("restart").hidden = isTest();
  $("pause").hidden = isTest() && !isRunningTest();
  say($("pause"), isTest() ? "stopTest" : paused ? "resume" : "pause");
  setUpBoard();
  drawBoard(boardState(nextKey(), wrong));
}

function drawKeys() {
  if (view === "game") {
    drawGameKeys();
    return;
  }
  drawHint();
  drawTray();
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

function keepLineInView() {
  if (view !== "practice" || !phone.matches) return;
  const tray = $("practiceTray").getBoundingClientRect().top - VIEW_MARGIN;
  const mark = $("prompt").querySelector("mark").getBoundingClientRect();
  const guide = $("sequence").parentElement.getBoundingClientRect();
  const aboveMark = mark.top - VIEW_MARGIN;
  const hidden = Math.max(mark.bottom, guide.bottom) - tray;
  if (aboveMark < 0) window.scrollBy(0, aboveMark);
  else if (hidden > 0) window.scrollBy(0, Math.min(hidden, aboveMark));
}

function drawPractice() {
  $("practiceTitle").textContent = lessonName(session.level);
  drawStrip();
  drawTestBar();
  drawPrompt();
  drawKeySequence($("sequence"), text, session.pos);
  drawHint();
  drawCredit();
  drawTray();
  drawStats();
  if (view === "practice") fitPrompt();
  keepLineInView();
}

function lessonsAtGoal() {
  const met = Object.keys(progress).filter((id) => progress[id].met);
  const reached = historyRows
    .filter(({ lesson }) => course.includes(lesson))
    .filter(({ lesson, wpm, acc }) =>
      reachesGoal(goalOf(lesson), { wpm, accuracy: acc }),
    );
  return new Set([...met, ...reached.map(({ lesson }) => lesson)]);
}

function lessonState(id, atGoal) {
  if (atGoal.has(id)) return "goalReached";
  if (progress[id]) return "done";
  return saves[id] ? "started" : "";
}

function lessonButton(id, label, detail, state) {
  const { title, lines } = lessons[id];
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
  const atGoal = lessonsAtGoal();
  const { wpm, accuracy: right } = GOALS[shelfId];
  $("shelfName").lang = prefs.language;
  $("shelfName").textContent = stageName(stage);
  $("shelfCount").textContent =
    `${num(countDone(stage))} / ${num(lessonIds(stage).length)}`;
  say($("shelfNote"), indexed ? "byLetter" : "byOrder");
  say($("shelfGoal"), "goal", num(t("goal")(wpm, right)));
  $("shelfLegend").replaceChildren(
    ...["started", "done", "goalReached"].map((state) =>
      el(
        "li",
        { lang: languageOf(state) },
        el("i", { class: `lesson-key ${state}` }),
        t(state),
      ),
    ),
  );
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
              ? lessonButton(id, num(i + 1), false, lessonState(id, atGoal))
              : lessonButton(
                  id,
                  lessonTitle(id),
                  true,
                  lessonState(id, atGoal),
                ),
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
  const goal = goalOf(level);
  const met = !!goal && reachesGoal(goal, { wpm, accuracy: acc });
  if (level !== PRACTICE) {
    progress[level] = {
      wpm: Math.max(wpm, progress[level]?.wpm || 0),
      acc: Math.max(acc, progress[level]?.acc || 0),
      ...((met || progress[level]?.met) && { met: true }),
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
  session.result = { wpm, acc, previous, met };
}

function finishTest() {
  stopClock();
  session.ms = Math.min(session.ms, session.limit);
  const { limit, ms, done, pos } = session;
  const wpm = speed();
  const acc = accuracy();
  const previous = testBests[prefs.testMinutes]?.wpm || 0;
  const complete = ms === limit;
  const enough = done + pos >= FEWEST_TEST_KEYS;
  if (complete && enough) {
    replaceAll(
      testBests,
      mergeTests(testBests, { [prefs.testMinutes]: { wpm, accuracy: acc } }),
    );
    write(STORAGE.tests, testBests);
  }
  saveKeys();
  session.result = { wpm, acc, previous, complete, enough };
  show("results");
}

function missedStarts(lineIndex, line) {
  return new Set(
    session.errors
      .filter((error) => error.line === lineIndex)
      .map((error) => syllableAt(line, error.at).from),
  );
}

function transcriptLine(lineIndex) {
  const full = lessons[session.level].lines[lineIndex];
  const unfinished = lineIndex === session.order[session.index] && isTest();
  const line = unfinished ? full.slice(0, session.pos) : full;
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
  const { result, order, index, errors } = session;
  if (!result) return;
  $("resultSpeed").textContent = num(result.wpm);
  $("resultAccuracy").textContent = `${num(result.acc)}%`;
  const celebrated = isCelebrated(session.level);
  $("results").classList.toggle("celebrating", celebrated);
  $("party").hidden = $("resultLesson").hidden = !celebrated;
  $("stars").hidden = $("popLetters").hidden = true;
  if (isTest()) drawTestResult(result);
  else drawLessonResult(result);
  if (celebrated) drawCelebration();
  $("drill").hidden = !missedWords(session).length;
  say($("transcriptTitle"), errors.length ? "missed" : "noMistakes");
  const reached = session.pos ? index + 1 : index;
  const typed = isTest() ? order.slice(0, reached) : order;
  $("transcript").replaceChildren(...typed.map(transcriptLine));
  drawReminder();
}

function sayRecord({ wpm, previous }) {
  if (!previous) {
    say($("resultRecord"), "firstTime");
    return;
  }
  const key = wpm > previous ? "newBest" : "previousBest";
  say($("resultRecord"), key, num(t(key)(previous)));
}

function drawGoalMark(id, goal, value, unit = "") {
  $(id).hidden = !goal;
  if (!goal) return;
  say($(id), "goalMark", num(t("goalMark")(`${goal}${unit}`)));
  $(id).classList.toggle("reached", value >= goal);
}

function drawLessonResult(result) {
  const { level, order, ms } = session;
  const { wpm, acc } = result;
  const goal = goalOf(level);
  say($("resultCheer"), "lessonDone");
  say(
    $("resultSentence"),
    "finishedIn",
    num(t("finishedIn")(order.length, duration(ms))),
  );
  drawGoalMark("speedGoal", goal?.wpm, wpm);
  drawGoalMark("accuracyGoal", goal?.accuracy, acc, "%");
  sayRecord(result);
  if (isOwn(prefs.lesson)) say($("next"), "myLessons");
  else
    $("next").replaceChildren(
      el("span", { lang: prefs.language }, t("nextLesson")),
      mon(lessonTitle(nextLesson(prefs.lesson))),
    );
  $("retry").hidden = false;
}

function drawTestResult(result) {
  const { complete, enough } = result;
  const source = stageName(stageById(prefs.testSource));
  say($("resultCheer"), "timedTest");
  $("resultSentence").lang = prefs.language;
  $("resultSentence").textContent =
    `${num(t("minutes")(prefs.testMinutes))} · ${source}`;
  drawGoalMark("speedGoal");
  drawGoalMark("accuracyGoal");
  if (!enough) say($("resultRecord"), "testTooShort");
  else if (!complete) say($("resultRecord"), "testStopped");
  else sayRecord(result);
  $("retry").hidden = true;
  say($("next"), "newTest");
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

function forgetProgress(id) {
  delete progress[id];
  delete saves[id];
  write(STORAGE.progress, progress);
  write(STORAGE.sessions, saves);
}

function useOwnLessons(own) {
  ownLessons = own;
  registerOwnLessons(own);
  if (!isLesson(prefs.lesson)) {
    prefs.lesson = course[0];
    saveSettings();
  }
  if (!lessons[session.level]) {
    session = saves[prefs.lesson] || newSession(prefs.lesson, prefs.shuffle);
    started = null;
    loadLine();
  }
  if (view === "results" && !session.result) show("practice");
  else drawAll();
}

function keepOwnLessons(own) {
  write(STORAGE.own, own);
  useOwnLessons(own);
}

const everything = () => ({
  prefs,
  progress,
  saves,
  rows: historyRows,
  badges: read(STORAGE.badges, {}),
  keys: keyTallies,
  tests: testBests,
  own: ownLessons,
  games: gameBests,
});

async function saveProgressFile() {
  const contents = packProgress(everything());
  if (!(await handOver(contents))) return;
  write(STORAGE.backup, new Date().toISOString());
  drawReminder();
  sayFileStatus("fileSaved");
}

function addProgress(contents) {
  const { added, ...merged } = unpackProgress(contents, everything());
  Object.assign(prefs, merged.prefs);
  replaceAll(progress, merged.progress);
  replaceAll(saves, merged.saves);
  replaceAll(keyTallies, merged.keys);
  replaceAll(testBests, merged.tests);
  historyRows = merged.rows;
  ownLessons = merged.own;
  gameBests = merged.games;
  write(STORAGE.games, gameBests);
  saveSettings();
  write(STORAGE.own, ownLessons);
  write(STORAGE.keys, keyTallies);
  write(STORAGE.tests, testBests);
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
    if (added.own) sayFileStatus("fileOwn", num(t("fileOwn")(added)));
    else if (added.lessons || added.results)
      sayFileStatus("fileAdded", num(t("fileAdded")(added)));
    else sayFileStatus(added.scores ? "fileScores" : "fileNothingNew");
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

function shortDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  if (prefs.language === "mnw") return `${date.getDate()} · ${date.getMonth() + 1}`;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(date);
}

function historyTable(rows) {
  const heading = (key) =>
    el("th", { scope: "col", lang: languageOf(key) }, t(key));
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
          el("td", {}, num(shortDate(row.dt))),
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
  drawTools($("railTools"));
  drawTools($("chipTools"));
  drawPractice();
  if (view === "lessons") drawShelf();
  if (view === "results") drawResults();
  if (view === "history") drawHistory();
  if (view === "keys") drawKeysPage(prefs.layout, layoutTallies());
  if (view === OWN) drawOwnPage();
  drawGameBar();
  if (view === "games") drawGamesPage();
  if (view === "game") drawGame();
  if (view === "gameOver") drawGameOver();
}

let audioContext;
function wakeSound() {
  if (audioContext && audioContext.state !== "running") audioContext.resume();
}

function sound(from, to = from, delay = 0) {
  if (!prefs.audio || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  wakeSound();
  const now = audioContext.currentTime + delay;
  const note = audioContext.createOscillator();
  const gain = audioContext.createGain();
  note.frequency.setValueAtTime(from, now);
  note.frequency.exponentialRampToValueAtTime(to, now + 0.09);
  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  note.connect(gain).connect(audioContext.destination);
  note.start();
  note.stop(now + 0.12);
}

const tick = (correct) => sound(correct ? 670 : 190);
const popSound = () => sound(760, 130);

function finishLine() {
  session.done += session.pos;
  session.pos = 0;
  if (!session.finished.includes(session.index))
    session.finished.push(session.index);
  const { finished, order } = session;
  saveKeys();
  if (finished.length === order.length && isTest()) {
    finishTest();
    return;
  }
  if (finished.length === order.length) {
    stopClock();
    saveSession();
    recordResult();
    celebrate();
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
  if (code === "Layer") {
    layer = otherLayer(layer);
    latched = false;
    drawKeys();
    return;
  }
  if (view === "game") {
    pressInGame(code, shifted);
    return;
  }
  if (code === "Shift") {
    latched = !latched;
    drawKeys();
    return;
  }
  if (code === "Backspace") {
    erase();
    return;
  }
  const glyph = glyphOn(code, shifted);
  if (!glyph) return;
  if (isRunningTest() && !timeLeft()) {
    finishTest();
    return;
  }
  paused = latched = false;
  lastKey = performance.now();
  started ??= lastKey;
  session.attempts++;
  const correct = text.startsWith(glyph, session.pos);
  const wanted = steps[session.pos].glyph;
  countKey(layoutTallies(), wanted, correct ? wanted : glyph);
  keysChanged = true;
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

function pressBoardKey(code) {
  if (settingsOpen()) closeSettings();
  else press(code, upperCase());
}

function pause() {
  if (isTest()) {
    if (isRunningTest()) finishTest();
    return;
  }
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
  if (isRunningTest()) finishTest();
  leaveSession();
  if (view === "game") pauseGame();
  else drawPractice();
  $("settings").hidden = false;
  $("openSettings").setAttribute("aria-expanded", "true");
}

function onEscape() {
  if (settingsOpen()) {
    closeSettings();
    $("openSettings").focus();
  } else if (isGameView()) onGameEscape();
  else if (["lessons", "history", "keys", OWN].includes(view)) backToLesson();
  else if (view === "practice") (paused ? resume : pause)();
}

function startDrill(words) {
  prepareDrill(
    words
      .slice(0, DRILL_WORDS)
      .map((word) => Array(DRILL_REPEATS).fill(word).join(" ")),
  );
  openLesson(PRACTICE, true);
}

function startKeyDrill() {
  prepareDrill(keyDrill(weakGlyphs(), vocabulary()));
  openLesson(PRACTICE, true);
}

const nothingSaved = () =>
  !read(STORAGE.sessions, null) && !read(STORAGE.games, null);

function startOver() {
  window.removeEventListener("pagehide", leaveSession);
  window.removeEventListener("pagehide", closeGame);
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
  else if (key === STORAGE.keys) replaceAll(keyTallies, savedKeys());
  else if (key === STORAGE.tests) replaceAll(testBests, savedTests());
  else if (key === STORAGE.games) {
    gameBests = mergeGames({}, read(STORAGE.games, {}));
    drawAll();
  } else if (key === STORAGE.own)
    useOwnLessons(mergeOwnLessons([], read(STORAGE.own, [])));
  else if (key === STORAGE.progress) {
    replaceAll(progress, read(STORAGE.progress, {}));
    drawStages($("railStages"));
    drawStages($("chipStages"));
  }
}

function openHash() {
  const id = window.location.hash.slice(1);
  if (id.startsWith(SHARE_MARK)) {
    if (!session) openLesson(prefs.lesson);
    openSharedLesson(id.slice(SHARE_MARK.length));
  } else if (Object.hasOwn(GAMES, id)) {
    if (!session) openLesson(prefs.lesson);
    openGame(id);
  } else if (["history", "keys", "games", OWN].includes(id)) {
    if (!session) openLesson(prefs.lesson);
    openView(id);
  } else if (id === TEST) openTest();
  else if (course.includes(id)) openLesson(id);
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
  if (event.target.matches?.("input, textarea")) return;
  if (event.code === "Escape") {
    onEscape();
    return;
  }
  if (!isTyping()) return;
  if (event.key === "Shift") {
    if (event.repeat) return;
    shift = true;
    drawKeys();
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
  if (isTyping()) drawKeys();
});
document.addEventListener("click", (event) => {
  const inSettings = event.target.closest("#settings, #openSettings");
  if (settingsOpen() && !inSettings) closeSettings();
  if (event.detail && isTyping()) document.activeElement?.blur();
});
document.addEventListener("touchend", wakeSound);
for (const query of [phone, shortWindow])
  query.addEventListener("change", () => {
    if (view === "practice") drawPractice();
  });
phoneScreen.addEventListener("change", drawAll);
window.addEventListener("blur", () => {
  shift = false;
  if (view === "game") pauseGame();
  if (started !== null) pause();
  else if (isTyping()) drawKeys();
});
window.addEventListener("pagehide", leaveSession);
window.addEventListener("pagehide", closeGame);
window.addEventListener("pageshow", ({ persisted }) => {
  if (!persisted) return;
  if (nothingSaved()) startOver();
  else showEndedGame();
});
window.addEventListener("storage", followOtherTab);
window.addEventListener("hashchange", openHash);
setInterval(() => {
  if (started === null) return;
  if (isTest()) {
    if (!timeLeft()) {
      finishTest();
      return;
    }
  } else if (performance.now() - lastKey > IDLE) {
    session.ms += lastKey - started;
    started = null;
    saveSession();
  }
  drawStats();
}, 500);

$("lesson").onclick = () =>
  view === "lessons" || view === OWN
    ? backToLesson()
    : openPlace(lessons[prefs.lesson].stage);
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
for (const group of document.querySelectorAll(".layouts"))
  group.onclick = ({ target }) => {
    if (!target.value) return;
    prefs.layout = target.value;
    wrong = null;
    if (view === "game") game.wrong = null;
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
$("next").onclick = () =>
  isTest()
    ? openTest()
    : isOwn(prefs.lesson)
      ? openView(OWN)
      : openLesson(nextLesson(prefs.lesson));
$("retry").onclick = () => openLesson(session.level, true);
$("drill").onclick = () => startDrill(missedWords(session));
$("drillKeys").onclick = startKeyDrill;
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
  if (event.key === "Enter" && !event.repeat)
    $("next").click();
};

document
  .querySelectorAll("[data-icon]")
  .forEach((node) => node.append(icon(node.dataset.icon)));
buildHands();
if (!openHash()) openLesson(prefs.lesson);
