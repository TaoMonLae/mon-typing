const $ = (id) => document.getElementById(id);
const icons = {
  delete: "M9 5h12v14H9l-7-7zM12 9l6 6m0-6-6 6",
  keyboard:
    "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5h8",
  history: "M3 11a9 9 0 1 1 2.6 7.4M3 5v6h6M12 7v5l3 2",
  settings:
    "M10 2h4l.7 2.5 2 .9 2.4-1.1 2 3.5-1.8 2 .2 2.2-.2 2.2 1.8 2-2 3.5-2.4-1.1-2 .9L14 22h-4l-.7-2.5-2-.9-2.4 1.1-2-3.5 1.8-2-.2-2.2.2-2.2-1.8-2 2-3.5 2.4 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  volume: "M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14",
  muted: "M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5",
  speed: "M3 18a10 10 0 1 1 18 0H3ZM12 14l5-6M6 13h1M12 7v1",
  target:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1",
  clock: "M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4M12 8v5l3 2",
  reset: "M3 10a9 9 0 1 1 1 7M3 4v6h6",
  down: "M6 9l6 6 6-6",
  check: "M5 12.5l4.5 4.5L19 7.5",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.1M4.5 12h.1M4.5 18h.1",
  close: "M6 6l12 12M18 6 6 18",
  pause: "M8 5v14M16 5v14",
  play: "M6 4l13 8-13 8Z",
  hand: "M7 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-12 5l-5-7q-1-4 2-3l2.2 2Z",
};
const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  icons[name] +
  '"/></svg>';
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

const prefs = {
  layout: "anonta",
  guide: true,
  audio: read("soundOn", true),
  shuffle: false,
  upper: false,
  ...read("mon_settings", {}),
};
if (!Object.hasOwn(layouts, prefs.layout)) prefs.layout = "anonta";
const LEVELS = {
  beginner: "Beginner · တမ်မူလ",
  words: "Words · ဝေါဟာရ",
  intermediate: "Intermediate · ကဵုလဒေါဝ်",
  advanced: "Advanced · ဇၞော်ကဵုဒြဟတ်",
  practice: "Practice · ဗ္တောန်",
};
const CONTINUOUS = ["paragraphs", "articles"];
const CREDITS = {
  book: "ဗီုဂလာန်မန် · ရာမညသဳရိန္ဓရ · Mon Thit Sa",
  wiki: "Mon Wikipedia · CC BY-SA 4.0",
  dictionary: "Mon Wiktionary · CC BY-SA 4.0",
};
const lessonIds = (stage) => stage.groups.flatMap((group) => group.lessons);
const course = stages.flatMap(lessonIds);
const stageOf = (id) => stages.find((stage) => stage.id === lessons[id].stage);
const lessonName = (id) =>
  LEVELS[id] || stageOf(id).name + " · " + lessons[id].title;
const nextLesson = (id) => course[(course.indexOf(id) + 1) % course.length];
const progress = read("mon_progress", null) || {};
if (!course.includes(prefs.lesson)) prefs.lesson = course[0];

// Saved progress outlives lesson edits, so only trust what still fits.
function usable(saved, level) {
  if (!Array.isArray(saved?.order)) return false;
  // Lines added since then go at the end.
  for (let i = saved.order.length; i < lessons[level].lines.length; i++)
    saved.order.push(i);
  const size = lessons[level].lines.length;
  return (
    saved.order.length === size &&
    new Set(saved.order).size === size &&
    saved.order.every((i) => Object.hasOwn(lessons[level].lines, i)) &&
    Number.isInteger(saved.index) &&
    saved.index >= 0 &&
    saved.index < size &&
    [saved.pos, saved.done, saved.ms, saved.attempts].every(Number.isFinite) &&
    Array.isArray(saved.errors)
  );
}
function newSession(level) {
  const { lines, stage } = lessons[level];
  const order = lines.map((_, i) => i);
  if (prefs.shuffle && !CONTINUOUS.includes(stage)) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  return {
    level,
    order,
    index: 0,
    pos: 0,
    finished: [],
    done: 0,
    ms: 0,
    errors: [],
    attempts: 0,
  };
}
const stored = read("mon_sessions", null) || {};
const saves = {};
for (const level of Object.keys(lessons)) {
  const saved = stored[level];
  if (level === "practice" || !usable(saved, level)) continue;
  // Sessions saved before lines could be picked were always done in order.
  if (
    !Array.isArray(saved.finished) ||
    saved.finished.includes(saved.index) ||
    saved.finished.length >= saved.order.length
  )
    saved.finished = saved.order.map((_, i) => i).slice(0, saved.index);
  saves[level] = { ...saved, level };
}
let session,
  started = null,
  paused = false,
  shift = false,
  latched = false,
  error = "", // the wrong key's code
  text = "",
  steps = [],
  lastKey = 0;
const IDLE = 10000;
let historyRows = read("mnw_history", []);
if (!Array.isArray(historyRows)) historyRows = [];
historyRows = historyRows.filter(
  (row) =>
    row &&
    (Object.hasOwn(LEVELS, row.lesson) || course.includes(row.lesson)) &&
    Number.isFinite(row.wpm) &&
    Number.isFinite(row.acc),
);
const elapsed = () =>
  session.ms + (started === null ? 0 : performance.now() - started);
const duration = (ms) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");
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
const isModal = () => !!document.querySelector("dialog[open]");

function persist() {
  if (session.level === "practice") return;
  if (session.finished.length === session.order.length)
    delete saves[session.level];
  else saves[session.level] = { ...session, ms: elapsed() };
  write("mon_sessions", saves);
}
function stop() {
  session.ms = elapsed();
  started = null;
}
// The syllable that holds a keystroke: first and last+1 step, and its text.
function syllable(pos) {
  let from = 0;
  for (const cluster of clusters(text)) {
    if (from + cluster.length > pos)
      return { from, to: from + cluster.length, cluster };
    from += cluster.length;
  }
  return { from: 0, to: 0, cluster: "" };
}
// Layouts order keys differently inside a syllable, so restart the syllable.
function loadLine() {
  text = lessons[session.level].lines[session.order[session.index]];
  steps = keySteps(text, prefs.layout);
  session.pos = syllable(session.pos).from;
  error = "";
}
function goToLine(index) {
  stop();
  session.index = index;
  session.pos = 0;
  paused = shift = latched = false;
  loadLine();
  persist();
  render();
}
function selectLevel(level, fresh = false) {
  if (session) {
    stop();
    persist();
  }
  if (fresh) delete saves[level];
  session = saves[level] || newSession(level);
  if (level !== "practice" && prefs.lesson !== level) {
    prefs.lesson = level;
    write("mon_settings", prefs);
  }
  drawStages();
  paused = shift = latched = false;
  loadLine();
  render();
}

function drawStages() {
  $("stages").replaceChildren(
    ...stages.map((stage) => {
      const button = document.createElement("button");
      const mon = document.createElement("small");
      mon.lang = "mnw";
      mon.textContent = stage.mon;
      button.append(stage.name, mon);
      button.setAttribute("aria-pressed", stage.id === lessons[prefs.lesson].stage);
      button.onclick = () => {
        const ids = lessonIds(stage);
        if (stage.id !== lessons[prefs.lesson].stage)
          selectLevel(
            ids.find((id) => saves[id]) ||
              ids.find((id) => !progress[id]) ||
              ids[0],
          );
        else openCourse();
      };
      return button;
    }),
  );
}
function drawCourse(stageId) {
  const stage = stages.find((stage) => stage.id === stageId);
  const ids = lessonIds(stage);
  const done = ids.filter((id) => progress[id]).length;
  $("courseStage").value = stageId;
  $("courseLevel").textContent = LEVELS[stage.level];
  $("courseDone").textContent = done + " / " + ids.length;
  const indexed = stage.groups.every((group) => group.name.length < 5);
  const compact = indexed && stage.groups.length > 1;
  $("lessonList").className = compact ? "indexed" : "titled";
  $("lessonList").replaceChildren(
    ...stage.groups.map((group) => {
      const section = document.createElement("section");
      if (group.name) {
        const heading = document.createElement("h3");
        heading.lang = "mnw";
        heading.textContent = group.name;
        section.append(heading);
      }
      const list = document.createElement("div");
      list.append(
        ...group.lessons.map((id, i) => {
          const { title, lines } = lessons[id];
          const button = document.createElement("button");
          const label = document.createElement("span");
          label.lang = "mnw";
          label.textContent = compact ? i + 1 : title;
          button.append(label);
          if (!compact) {
            const count = document.createElement("small");
            count.textContent =
              lines.length + (lines.length === 1 ? " line" : " lines");
            button.append(count);
          }
          if (progress[id])
            button.insertAdjacentHTML("beforeend", icon("check"));
          button.setAttribute(
            "aria-label",
            title +
              ", " +
              lines.length +
              " lines" +
              (progress[id] ? ", done" : saves[id] ? ", started" : ""),
          );
          button.classList.toggle("done", !!progress[id]);
          button.classList.toggle("started", !progress[id] && !!saves[id]);
          if (id === prefs.lesson) button.setAttribute("aria-current", "true");
          button.onclick = () => {
            $("course").close();
            selectLevel(id);
          };
          return button;
        }),
      );
      section.append(list);
      return section;
    }),
  );
}
function openCourse() {
  drawCourse(lessons[prefs.lesson].stage);
  openDialog("course");
  const current = $("lessonList").querySelector("[aria-current]");
  current?.scrollIntoView({ block: "center" });
  current?.focus({ preventScroll: true });
}

const labels = {
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Space: "Space",
  Shift: "Shift",
  Backspace: "⌫",
};
const keyName = (code) => labels[code] || code.replace(/Key|Digit/, "");
const fingers = { P: "little", R: "ring", M: "middle", I: "index" };
const fingerNames = { P: "ကောန်တဲ", R: "ကြဴတဲ", M: "တဲလဒေါဝ်", I: "တဲစၞောန်" };
const keyboardRows = ROWS.map((row) => row.slice());
keyboardRows[0].push("Backspace");
keyboardRows[3].unshift("Shift");
keyboardRows[3].push("Shift");
const keys = [];
keyboardRows.forEach((codes) => {
  const row = document.createElement("div");
  row.className = "row";
  codes.forEach((code) => {
    const button = document.createElement("button");
    button.dataset.code = code;
    button.className = "key " + (CODE_TO_FINGER[code] || "control");
    button.tabIndex = -1;
    button.addEventListener("click", () => {
      press(code, latched || shift);
      button.blur();
    });
    keys.push(button);
    row.append(button);
  });
  $("keyboard").append(row);
});

function hand(side) {
  const digits = [
    ["P", 4, 35],
    ["R", 24, 15],
    ["M", 44, 5],
    ["I", 64, 18],
  ];
  return (
    '<svg viewBox="0 0 130 111" aria-hidden="true">' +
    digits
      .map(
        ([id, x, y]) =>
          '<rect id="' +
          side +
          id +
          '" x="' +
          x +
          '" y="' +
          y +
          '" width="16" height="' +
          (77 - y) +
          '" rx="8"/>',
      )
      .join("") +
    '<path id="' +
    side +
    'TH" d="M68 84 100 53Q110 45 116 55Q119 60 113 68L85 103H68Z"/>' +
    '<path class="palm" d="M4 66H80V80L94 66 108 74 88 99Q82 108 69 108H34Q4 107 4 78Z"/>' +
    '<path fill="none" d="M4 65V78Q4 107 34 108H69Q82 108 88 99L108 74M20 65V70M24 65V70M40 65V70M44 65V70M60 65V70M64 65V70M80 65V73"/></svg>'
  );
}
$("left").innerHTML = hand("L");
$("right").innerHTML = hand("R");

function nextKey() {
  const key = findKey(prefs.layout, steps[session.pos].glyph);
  return { ...key, finger: CODE_TO_FINGER[key.code] };
}
function drawKeyboard() {
  const { code, shifted, finger } = nextKey();
  const upper = shift || latched;
  keys.forEach((button) => {
    const id = button.dataset.code;
    const pair = layouts[prefs.layout][id];
    const name = keyName(id);
    const active = id === code || (id === "Shift" && shifted && !upper);
    button.classList.toggle("active", active);
    button.classList.toggle("held", id === "Shift" && upper);
    button.classList.toggle("miss", id === error);
    if (pair && id !== "Space") {
      const glyph = pair[Number(upper || (id === code && shifted))];
      button.innerHTML =
        "<span>" +
        name +
        '</span><strong lang="mnw">' +
        glyph +
        "</strong>" +
        (prefs.upper && !upper && !active
          ? "<small>" + pair[1] + "</small>"
          : "");
      button.setAttribute("aria-label", name + " " + glyph);
    } else if (id === "Backspace") {
      button.innerHTML = icon("delete");
      button.setAttribute("aria-label", "Backspace · ဖျေံ");
    } else button.textContent = id === "Space" ? "Space · ခြာ" : name;
  });
  $("hands").hidden = !prefs.guide;
  document.querySelectorAll("#hands svg [id]").forEach((el) => {
    el.classList.toggle(
      "lit",
      el.id === finger || (finger === "TH" && el.id.endsWith("TH")),
    );
  });
  const side = finger[0] === "L";
  const english =
    finger === "TH"
      ? "Either thumb"
      : (side ? "Left " : "Right ") + fingers[finger[1]] + " finger";
  const mon =
    finger === "TH"
      ? "တၞုၚ်တဲ"
      : (side ? "ပါဲ" : "ပုၚ်") + " · " + fingerNames[finger[1]];
  $("hint").innerHTML =
    "<b>" + english + '</b><small lang="mnw">' + mon + "</small>";
}
function stats() {
  $("speed").textContent = started === null && !session.ms ? 0 : speed();
  $("accuracy").textContent = accuracy() + "%";
  $("time").textContent = duration(elapsed());
}
function render() {
  const { index, order, pos } = session;
  const lesson = lessons[session.level];
  $("title").textContent = lesson.title;
  $("line").textContent = index + 1 + " / " + order.length;
  $("lesson").setAttribute(
    "aria-label",
    "Choose lesson. Now: " + lesson.title + ", line " + $("line").textContent,
  );
  const long = order.length > 16;
  $("track").hidden = long;
  $("bar").hidden = !long;
  $("bar").max = order.length;
  $("bar").value = session.finished.length;
  const ahead = CONTINUOUS.includes(lesson.stage);
  $("ahead").hidden = !ahead;
  $("ahead").textContent = ahead
    ? lesson.lines[order[index + 1]] || "\u00a0"
    : "";
  const page = lesson.pages?.[lesson.pages.length > 1 ? order[index] : 0];
  $("credit").hidden = !lesson.credit;
  $("credit").textContent = page
    ? pages[page] + " · " + CREDITS.wiki
    : CREDITS[lesson.credit] || "";
  if (page) $("credit").href = "https://mnw.wikipedia.org/?curid=" + page;
  else $("credit").removeAttribute("href");
  $("track").replaceChildren(
    ...order.map((_, i) => {
      const part = document.createElement("button");
      const done = session.finished.includes(i);
      part.className = (done ? "done" : "") + (i === index ? " now" : "");
      part.title = "Line " + (i + 1);
      part.setAttribute("aria-label", part.title + (done ? ", done" : ""));
      if (i === index) part.setAttribute("aria-current", "step");
      part.onclick = (event) => {
        goToLine(i);
        // Rendering replaced the button, so keep keyboard users in place.
        if (!event.detail) $("track").children[i].focus();
      };
      return part;
    }),
  );
  const prompt = $("prompt");
  prompt.classList.toggle("long", text.length > 36);
  prompt.classList.toggle("dense", text.length > 60);
  prompt.classList.toggle("wrong", !!error);
  prompt.replaceChildren();
  const { from, to, cluster } = syllable(pos);
  // One box per word, so lines only break at spaces.
  let start = 0;
  for (const word of text.split(/( )/)) {
    const end = start + word.length;
    const slice = (a, b) => text.slice(Math.max(a, start), Math.min(b, end));
    const box = document.createElement("span");
    box.className = word === " " ? "gap" : "word";
    const typed = document.createElement("span");
    typed.className = "typed";
    typed.textContent = start < from ? slice(start, from) : "";
    box.append(typed);
    if (from >= start && from < end) {
      const cursor = document.createElement("mark");
      cursor.textContent = cluster;
      box.append(cursor, slice(to, end));
    } else if (start >= to) box.append(word);
    prompt.append(box);
    start = end;
  }
  const status = $("status");
  status.classList.toggle("error", !!error);
  const label = document.createElement("span");
  label.className = "label";
  label.textContent = paused
    ? "Paused · ဒေါံဇူ"
    : error
      ? "Try again · တက်ပၠန်"
      : started === null
        ? "Press · တက်"
        : "Next · ဂတ";
  status.replaceChildren(label);
  if (paused) status.append("Type to continue");
  else {
    // Every key of the syllable, so stacked letters can be learned as a unit.
    const list = document.createElement("span");
    list.className = "sequence";
    steps.slice(from, to).forEach(({ glyph }, i) => {
      const cap = document.createElement("kbd");
      const { code, shifted } = findKey(prefs.layout, glyph);
      const now = from + i === pos;
      cap.className = now ? "now" : from + i < pos ? "done" : "";
      cap.textContent = (shifted ? "Shift " : "") + keyName(code);
      if (to - from > 1) {
        const letter = document.createElement("i");
        letter.lang = "mnw";
        letter.textContent = glyph;
        cap.append(letter);
      }
      list.append(cap);
    });
    status.append(list);
    if (started === null && !session.ms) {
      const hint = document.createElement("span");
      hint.className = "hint";
      hint.textContent = "to start";
      status.append(hint);
    }
  }
  $("pause").innerHTML = paused
    ? icon("play") + "<span>Resume · ဆက်</span>"
    : icon("pause") + "<span>Pause · ဒေါံ</span>";
  $("pause").setAttribute("aria-label", $("pause").textContent);
  drawKeyboard();
  stats();
}

let audioContext;
function tick(correct) {
  if (!prefs.audio || !window.AudioContext) return;
  audioContext ??= new AudioContext();
  if (audioContext.state !== "running") audioContext.resume();
  const note = audioContext.createOscillator();
  const gain = audioContext.createGain();
  note.frequency.value = correct ? 670 : 190;
  gain.gain.setValueAtTime(0.055, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    audioContext.currentTime + 0.12,
  );
  note.connect(gain).connect(audioContext.destination);
  note.start();
  note.stop(audioContext.currentTime + 0.12);
}

function press(code, shifted) {
  if (isModal()) return;
  if (code === "Shift") {
    latched = !latched;
    drawKeyboard();
    return;
  }
  const glyph = layouts[prefs.layout][code]?.[Number(shifted)];
  if (code !== "Backspace" && !glyph) return;
  paused = latched = false;
  if (code === "Backspace") {
    if (!error && session.pos) session.pos--;
    error = "";
    render();
    return;
  }
  lastKey = performance.now();
  started ??= lastKey;
  // A key can type several characters at once, such as ဏ္ဍ on Shift 2.
  const expected = steps
    .slice(session.pos, session.pos + glyph.length)
    .map((step) => step.glyph)
    .join("");
  const correct = expected === glyph;
  session.attempts++;
  tick(correct);
  if (!correct) {
    error = code;
    const { at } = steps[session.pos];
    session.errors.push(
      text[at] === " "
        ? " "
        : text.slice(0, at).split(" ").pop() + text.slice(at).split(" ")[0],
    );
    render();
    return;
  }
  error = "";
  session.pos += glyph.length;
  if (session.pos === steps.length) {
    session.done += session.pos;
    session.pos = 0;
    if (!session.finished.includes(session.index))
      session.finished.push(session.index);
    const { finished, order, index } = session;
    if (finished.length === order.length) {
      stop();
      persist();
      finish();
      return;
    }
    // Carry on from here, then return to any line that was skipped.
    do session.index = (session.index + 1) % order.length;
    while (finished.includes(session.index) && session.index !== index);
    loadLine();
    persist();
  }
  render();
}

document.addEventListener("keydown", (event) => {
  if (
    isModal() ||
    event.metaKey ||
    event.altKey ||
    event.ctrlKey ||
    event.isComposing
  )
    return;
  const control = event.target.closest?.("button,select");
  if (control && event.code === "Space") return;
  if (event.key === "Shift") {
    if (event.repeat) return;
    shift = true;
    drawKeyboard();
    return;
  }
  if (event.code === "Escape") {
    $("pause").click();
    return;
  }
  if (
    !(event.code in layouts[prefs.layout] || event.code === "Backspace")
  )
    return;
  event.preventDefault();
  // Typing always goes to the exercise, even right after using a control.
  control?.blur();
  if (!event.repeat || event.code === "Backspace")
    press(event.code, event.shiftKey || latched);
});
document.addEventListener("keyup", (event) => {
  if (event.key === "Shift") {
    shift = false;
    if (!isModal()) drawKeyboard();
  }
});
function pause() {
  stop();
  paused = true;
  shift = latched = false;
  persist();
  render();
}
window.addEventListener("blur", () => {
  shift = false;
  if (started !== null) pause();
  else if (!isModal()) drawKeyboard();
});
window.addEventListener("pagehide", () => {
  stop();
  persist();
});
setInterval(() => {
  if (started === null) return;
  // Time spent away from the keys does not count towards speed.
  if (performance.now() - lastKey > IDLE) {
    session.ms += lastKey - started;
    started = null;
    persist();
  }
  stats();
}, 500);
$("pause").onclick = () => {
  if (!paused) pause();
  else {
    paused = false;
    render();
  }
};
$("reset").onclick = () => {
  stop();
  session.pos = 0;
  paused = latched = false;
  error = "";
  persist();
  render();
};
$("lesson").onclick = openCourse;
$("courseStage").append(
  ...stages.map((stage) => new Option(stage.name + " · " + stage.mon, stage.id)),
);
$("courseStage").onchange = (event) => drawCourse(event.target.value);
$("layout").onchange = (event) => {
  prefs.layout = event.target.value;
  write("mon_settings", prefs);
  latched = false;
  event.target.blur();
  loadLine();
  render();
};
function preferences() {
  write("mon_settings", prefs);
  $("layout").value = prefs.layout;
  $("sound").innerHTML = icon(prefs.audio ? "volume" : "muted");
  $("sound").title = "Sound · ရမျာၚ်";
  $("sound").setAttribute("aria-label", $("sound").title);
  for (const name of ["guide", "sound"])
    $(name).setAttribute(
      "aria-pressed",
      prefs[name === "sound" ? "audio" : name],
    );
  for (const name of ["shuffle", "upper", "audio"])
    $(name).checked = prefs[name];
  drawKeyboard();
}
for (const name of ["shuffle", "upper", "audio"])
  $(name).onchange = () => {
    prefs[name] = $(name).checked;
    preferences();
  };
$("guide").onclick = () => {
  prefs.guide = !prefs.guide;
  preferences();
};
$("sound").onclick = () => {
  prefs.audio = !prefs.audio;
  preferences();
  tick(true);
};
$("history").setAttribute("aria-label", "History · လၟေၚ်");
document.querySelectorAll(".close").forEach((btn) => {
  btn.setAttribute("aria-label", "Close · ကၟာတ်");
  btn.onclick = () => btn.closest("dialog").close();
});
function openDialog(id) {
  stop();
  persist();
  shift = false;
  render();
  $(id).showModal();
}
$("settings").onclick = () => openDialog("options");
$("again").onclick = () => {
  $("options").close();
  selectLevel(session.level, true);
};

function finish() {
  const wpm = speed(),
    acc = accuracy();
  const best = Math.max(
    0,
    ...historyRows.filter((r) => r.lesson === session.level).map((r) => r.wpm),
  );
  $("best").textContent = !best
    ? ""
    : wpm > best
      ? "New best speed. It was " + best + " WPM."
      : "Your best speed here is " + best + " WPM.";
  if (session.level !== "practice") {
    const record = progress[session.level];
    progress[session.level] = {
      wpm: Math.max(wpm, record?.wpm || 0),
      acc: Math.max(acc, record?.acc || 0),
    };
    write("mon_progress", progress);
  }
  historyRows.push({
    lesson: session.level,
    dt: new Date().toISOString(),
    wpm,
    acc,
  });
  historyRows = historyRows.slice(-200);
  write("mnw_history", historyRows);
  const badges = read("mnw_badges", {});
  badges.first_complete = true;
  if (wpm >= 30) badges.wpm_30 = true;
  if (!session.errors.length) badges.acc_100 = true;
  if (historyRows.length >= 5) badges.five_done = true;
  write("mnw_badges", badges);
  stats();
  const metrics = [
    ["WPM", wpm],
    ["Accuracy · ဒးရး", acc + "%"],
    ["Time · အခိၚ်", duration(elapsed())],
    ["Errors · ဗၠေတ်", session.errors.length],
  ];
  $("scores").replaceChildren(
    ...metrics.map(([label, value]) => {
      const item = document.createElement("div");
      const number = document.createElement("strong");
      number.textContent = value;
      item.append(number, label);
      return item;
    }),
  );
  $("practice").hidden = !session.errors.length;
  const next = document.createElement("span");
  next.lang = "mnw";
  next.textContent = lessonName(nextLesson(prefs.lesson));
  $("next").replaceChildren("Next · ဂတ", next);
  $("results").showModal();
}
document.addEventListener("click", (event) => {
  if (
    event.detail &&
    document.activeElement instanceof HTMLButtonElement &&
    !isModal()
  )
    document.activeElement.blur();
});
function restart(level, fresh = true) {
  $("results").close();
  selectLevel(level, fresh);
}
// Focus rests on the heading, so a stray Space after the last word does nothing.
$("results").onkeydown = (event) => {
  if (event.key === "Enter" && !event.repeat && event.target.id === "resultTitle")
    $("next").click();
};
$("results").oncancel = (event) => {
  event.preventDefault();
  restart(session.level);
};
$("retry").onclick = () => restart(session.level);
$("next").onclick = () => restart(nextLesson(prefs.lesson), false);
$("practice").onclick = () => {
  const counts = new Map();
  for (const word of session.errors)
    counts.set(word, (counts.get(word) || 0) + 1);
  // The most missed words first, short enough to finish in one sitting.
  lessons.practice = {
    title: "ဗ္တောန်အက္ခရ်ဗၠေတ်",
    lines: [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([word]) =>
        Array(5)
          .fill(word === " " ? "က" : word)
          .join(" "),
      ),
  };
  restart("practice");
};
$("history").onclick = () => {
  const badges = read("mnw_badges", {});
  $("badges").textContent = Object.entries({
    first_complete: "First lesson",
    acc_100: "Perfect accuracy",
    wpm_30: "30 WPM",
    five_done: "5 sessions",
  })
    .filter(([id]) => badges[id])
    .map(([, name]) => "★ " + name)
    .join("   ");
  const entries = $("entries");
  entries.replaceChildren();
  if (!historyRows.length)
    entries.textContent =
      "Complete a lesson to see your results. · ဗ္တောန်တုဲ ညာတ်တၚ်ဂၞၚ်မာန်။";
  else {
    const table = document.createElement("table");
    const rows = historyRows.slice(-50).reverse();
    const chart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chart.setAttribute("viewBox", "0 0 400 92");
    const max = Math.max(60, ...rows.map((r) => r.wpm));
    for (const [field, limit, color] of [
      ["wpm", max, "#875000"],
      ["acc", 100, "#7757ab"],
    ]) {
      const path = document.createElementNS(chart.namespaceURI, "polyline");
      path.setAttribute(
        "points",
        rows
          .slice()
          .reverse()
          .map((r, i) =>
            [
              5 + (i * 390) / Math.max(1, rows.length - 1),
              88 - (r[field] * 84) / limit,
            ].join(","),
          )
          .join(" "),
      );
      path.setAttribute("stroke", color);
      chart.append(path);
    }
    if (rows.length > 1) {
      chart.setAttribute("role", "img");
      chart.setAttribute(
        "aria-label",
        "Speed and accuracy, oldest to newest. The table below has the numbers.",
      );
      const legend = document.createElement("p");
      legend.className = "legend";
      for (const [name, range] of [
        ["WPM", "0–" + max],
        ["Accuracy", "0–100%"],
      ]) {
        const item = document.createElement("span");
        item.textContent = name + " " + range;
        legend.append(item);
      }
      entries.append(chart, legend);
    }
    const head = table.createTHead().insertRow();
    for (const name of ["Date", "Lesson", "WPM", "Accuracy"]) {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = name;
      head.append(th);
    }
    const body = table.createTBody();
    for (const values of [
      ...rows.map((r) => [
        r.dt ? new Date(r.dt).toLocaleDateString() : "–",
        lessonName(r.lesson),
        r.wpm,
        r.acc + "%",
      ]),
    ]) {
      const tr = body.insertRow();
      values.forEach((value) => (tr.insertCell().textContent = value));
    }
    entries.append(table);
  }
  openDialog("records");
};
selectLevel(prefs.lesson);
preferences();
