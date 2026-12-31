const GREETING = "မ္ၚဵုသၞာံတၟိရအဴ";
const WISH = "Happy New Year 2027";
const CARD_ADDRESS = "montypingtutor.com";
const CARD_LINK = "https://montypingtutor.com/new-year.html";
const CARD_FILE = "Mon-New-Year-2027.jpg";
const CARD_SIZE = { width: 1080, height: 1350 };
const CARD_QUALITY = 0.93;
const LONGEST_NAME = 40;
const KEYS_UNTIL_NIGHT = 6;
const NIGHTFALL_SPEED = 3;
const SUNRISE_WAIT = 1.7;
const SUNRISE_LENGTH = 3.4;
const SHARPEST = 2;
const HEADER_HEIGHT = 36;
const NO_KEY = { code: "", shifted: false };
const FIREWORKS = [
  { wait: 0, x: 0.5, y: 0.42, size: 0.36 },
  { wait: 0.35, x: 0.16, y: 0.24, size: 0.3 },
  { wait: 0.4, x: 0.84, y: 0.22, size: 0.3 },
  { wait: 0.8, x: 0.3, y: 0.5, size: 0.24 },
  { wait: 0.85, x: 0.7, y: 0.48, size: 0.24 },
  { wait: 1.2, x: 0.08, y: 0.5, size: 0.2 },
  { wait: 1.25, x: 0.92, y: 0.5, size: 0.2 },
];
const CHIME = [523, 659, 784, 1047];

const settings = read(STORAGE.settings, {});
const prefs = {
  layout: "anonta",
  language: "en",
  guide: true,
  audio: read(STORAGE.oldSound, true),
  upper: true,
  phoneKeys: true,
  ...settings,
};
prefs.layout = linkedLayout(prefs.layout);
if (!Object.hasOwn(TEXT, prefs.language)) prefs.language = "en";

const canvas = $("scene");
const painter = canvas.getContext("2d");
let phase = "greeting";
let pictures = null;
let typed = 0;
let nameParts = [];
let wrong = null;
let shift = false;
let latched = false;
let layer = "letters";
let night = 0;
let sunriseFrom = Infinity;
let lanterns = [];
let fireworks = [];
let lastFrame = 0;
let cardFile = null;

const seconds = () => performance.now() / 1000;
const nameText = () => nameParts.join("");
const isTyping = () => phase === "greeting" || phase === "name";
const dawnAt = (now) =>
  limit((now - sunriseFrom - SUNRISE_WAIT) / SUNRISE_LENGTH);

function sceneState(now) {
  return {
    greeting: GREETING,
    wish: WISH,
    typed,
    night,
    dawn: dawnAt(now),
    seconds: now,
    lanterns,
    fireworks,
    name: nameText(),
    naming: phase === "name",
    address: phase === "card" && CARD_ADDRESS,
    header: phase === "card" ? 0 : HEADER_HEIGHT * (canvas.width / canvas.clientWidth),
    still: lessMotion.matches,
  };
}

function fitCanvas() {
  const { width, height } = canvas.getBoundingClientRect();
  const sharpness = Math.min(SHARPEST, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * sharpness);
  canvas.height = Math.round(height * sharpness);
}

function paint() {
  if (!pictures || !canvas.width || !canvas.height) return;
  drawScene(painter, canvas.width, canvas.height, sceneState(seconds()), pictures);
}

function moveNight(passed) {
  const target = limit(typed / KEYS_UNTIL_NIGHT);
  night = lessMotion.matches
    ? target
    : target + (night - target) * Math.exp(-passed * NIGHTFALL_SPEED);
  if (Math.abs(night - target) < 0.002) night = target;
}

function animate() {
  const now = seconds();
  moveNight(Math.min(0.1, now - lastFrame));
  lastFrame = now;
  if (phase === "sunrise" && dawnAt(now) === 1) startName();
  paint();
  requestAnimationFrame(animate);
}

function releaseLanterns() {
  const now = seconds();
  const lane = LANTERN_LANES[typed % LANTERN_LANES.length];
  const small = [1, 2].map((i) => ({
    born: now + i * 0.25,
    lane: scatter(typed * 3 + i),
    depth: 0.3 + scatter(typed * 7 + i) * 0.3,
    calm: lessMotion.matches,
  }));
  lanterns.push(...small, { born: now, lane, depth: 1, calm: lessMotion.matches });
}

function startSunrise() {
  const now = seconds();
  phase = "sunrise";
  CHIME.forEach((note, i) => sound(note, note, 0.15 + i * 0.13));
  if (lessMotion.matches) {
    sunriseFrom = -Infinity;
    startName();
    return;
  }
  sunriseFrom = now;
  fireworks = FIREWORKS.map(({ wait, ...spark }) => ({ ...spark, born: now + wait }));
  draw();
}

function startName() {
  phase = "name";
  lanterns = [];
  cardFile = null;
  layer = "letters";
  shift = latched = false;
  draw();
}

async function makeCardFile() {
  const card = document.createElement("canvas");
  Object.assign(card, CARD_SIZE);
  drawScene(
    card.getContext("2d"),
    card.width,
    card.height,
    {
      ...sceneState(seconds()),
      dawn: 1,
      lanterns: [],
      fireworks: [],
      naming: false,
      address: CARD_ADDRESS,
      header: 0,
      still: true,
    },
    pictures,
  );
  const picture = await new Promise((done) =>
    card.toBlob(done, "image/jpeg", CARD_QUALITY),
  );
  return new File([picture], CARD_FILE, { type: "image/jpeg" });
}

async function finishCard() {
  phase = "card";
  $("cardStatus").textContent = "";
  $("saveCard").disabled = $("shareCard").disabled = true;
  draw();
  window.scrollTo(0, 0);
  $("cardTitle").focus({ preventScroll: true });
  cardFile = await makeCardFile();
  const canShare = !!navigator.canShare?.({ files: [cardFile] });
  $("shareCard").hidden = !canShare;
  $("saveCard").classList.toggle("primary", !canShare);
  $("saveCard").disabled = $("shareCard").disabled = false;
}

async function shareCard() {
  try {
    await navigator.share({
      files: [cardFile],
      text: `${GREETING}\n${CARD_LINK}`,
    });
  } catch (error) {
    if (error.name !== "AbortError") saveCard();
  }
}

function saveCard() {
  download(cardFile);
  say($("cardStatus"), "newYearSaved");
}

function startOver() {
  phase = "greeting";
  typed = night = 0;
  nameParts = [];
  lanterns = [];
  fireworks = [];
  sunriseFrom = Infinity;
  wrong = null;
  draw();
}

function erase() {
  if (phase === "name") nameParts.pop();
  else if (!wrong && typed) typed--;
  wrong = null;
}

function typeGreeting(code, glyph) {
  const correct = GREETING.startsWith(glyph, typed);
  tick(correct);
  wrong = correct ? null : { code, glyph };
  if (!correct) return;
  typed += glyph.length;
  releaseLanterns();
  if (typed === GREETING.length) startSunrise();
}

function typeName(glyph) {
  const name = nameText();
  if (name.length + glyph.length > LONGEST_NAME) return;
  if (glyph === " " && (!name || name.endsWith(" "))) return;
  tick(true);
  nameParts.push(glyph);
}

function press(code, shifted) {
  if (!isTyping() || !pictures) return;
  if (code === "Layer") layer = otherLayer(layer);
  if (code === "Layer" || code === "Shift") {
    latched = code === "Shift" && !latched;
    draw();
    return;
  }
  latched = false;
  if (code === "Backspace") erase();
  else {
    const glyph = glyphOn(code, shifted);
    if (glyph && phase === "name") typeName(glyph);
    else if (glyph) typeGreeting(code, glyph);
  }
  draw();
}

const pressBoardKey = (code) => press(code, upperCase());

function drawGreetingGuide() {
  const words = keyWords(GREETING[typed]);
  drawKeySequence($("sequence"), GREETING, typed);
  if (wrong) say($("hint"), "wrong", t("wrong")({ ...words, typed: wrong.glyph }));
  else say($("hint"), "hint", t("hint")(words));
}

function drawGuide() {
  $("sequence").hidden = phase !== "greeting";
  $("hint").classList.toggle("error", !!wrong);
  if (phase === "greeting") drawGreetingGuide();
  if (phase === "sunrise") say($("hint"), "newYearGreeting");
  if (phase === "name") say($("hint"), "newYearName", `${t("newYearName")} ${t("newYearNameNote")}`);
}

function draw() {
  const greeting = phase === "greeting";
  $("newYear").dataset.phase = phase;
  $("lead").classList.toggle("gone", !greeting || typed > 0);
  $("cardPanel").hidden = phase !== "card";
  $("tray").hidden = phase === "card";
  $("nameActions").hidden = phase !== "name";
  $("finishCard").disabled = !nameText().trim();
  for (const button of document.querySelectorAll(".layouts button"))
    button.setAttribute("aria-pressed", button.value === prefs.layout);
  drawGuide();
  $("leftHand").hidden = $("rightHand").hidden = !prefs.guide;
  setUpBoard();
  drawBoard(boardState(greeting ? keyFor(GREETING[typed]) : NO_KEY, wrong));
  paint();
}

function drawLabels() {
  page.lang = prefs.language;
  for (const node of document.querySelectorAll("[data-text]"))
    say(node, node.dataset.text);
  for (const node of document.querySelectorAll("[data-label]"))
    node.setAttribute("aria-label", t(node.dataset.label));
}

document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing)
    return;
  if (!isTyping()) return;
  if (event.key === "Shift") {
    if (event.repeat) return;
    shift = true;
    draw();
    return;
  }
  const control = event.target.closest?.("button,a");
  if (control && ["Space", "Enter"].includes(event.code)) return;
  if (event.code === "Enter" && phase === "name" && nameText().trim()) {
    finishCard();
    return;
  }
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
  if (phase !== "card") draw();
});
document.addEventListener("click", ({ detail }) => {
  if (detail && isTyping()) document.activeElement?.blur();
});
document.addEventListener("touchend", wakeSound);
window.addEventListener("blur", () => {
  shift = false;
  if (phase !== "card") draw();
});
phoneScreen.addEventListener("change", draw);
new ResizeObserver(() => {
  fitCanvas();
  paint();
}).observe(canvas);

for (const button of document.querySelectorAll(".layouts button"))
  button.onclick = () => {
    prefs.layout = button.value;
    wrong = null;
    write(STORAGE.settings, { ...read(STORAGE.settings, {}), layout: prefs.layout });
    draw();
  };
$("skipName").onclick = () => {
  nameParts = [];
  finishCard();
};
$("finishCard").onclick = finishCard;
$("changeName").onclick = startName;
$("typeAgain").onclick = startOver;
$("saveCard").onclick = saveCard;
$("shareCard").onclick = shareCard;

buildHands();
drawLabels();
draw();
loadScene()
  .then((loaded) => {
    pictures = loaded;
    lastFrame = seconds();
    animate();
  })
  .catch(() => {
    $("lead").classList.remove("gone");
    say($("lead"), "newYearTrouble");
  });
