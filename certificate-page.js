const PRINT_WIDTH = 3508;
const PICTURE_WIDTH = 2400;
const PICTURE_QUALITY = 0.93;
const SHARPEST_SCREEN = 2;
const LONGEST_NAME = 40;
const HANGING_BALLOONS = [
  { x: 15, y: 30 },
  { x: 29, y: 4 },
  { x: 50, y: 16 },
  { x: 71, y: 2 },
  { x: 86, y: 28 },
];

const maker = {
  stage: stages[0].id,
  name: [],
  ownKeyboard: false,
  black: false,
  teacher: false,
};
const birds = new Map();

const makerStage = () => stageById(maker.stage);
const makerName = () => maker.name.join("").trim();
const isNaming = () => view === "certificate" && !maker.ownKeyboard;
const birdAddress = (id, black) =>
  `${CERTIFICATES[id].bird}${black ? "-black" : ""}.webp`;
const sheetFonts = Promise.all([
  document.fonts.load("20px MyanSans", "က"),
  document.fonts.load("20px MonFallback", "ၑ"),
]);

async function loadBird(address) {
  const picture = new Image();
  picture.src = address;
  await Promise.all([picture.decode(), sheetFonts]);
  birds.set(address, picture);
}

function birdFor(id, black, onLoaded) {
  const address = birdAddress(id, black);
  if (!birds.has(address)) {
    birds.set(address, null);
    loadBird(address).then(onLoaded, () => birds.delete(address));
  }
  return birds.get(address);
}

function paintSheet(canvas, width, details) {
  canvas.width = width;
  canvas.height = Math.round((width * SHEET.height) / SHEET.width);
  drawCertificate(canvas.getContext("2d"), width, details);
}

function paintOnScreen(canvas, details) {
  const { width } = canvas.getBoundingClientRect();
  const sharpness = Math.min(SHARPEST_SCREEN, window.devicePixelRatio || 1);
  if (width) paintSheet(canvas, Math.round(width * sharpness), details);
}

const countAtGoal = (stage) => {
  const atGoal = lessonsAtGoal();
  return lessonIds(stage).filter((id) => atGoal.has(id)).length;
};
const earnsStar = (stage) => countAtGoal(stage) === lessonIds(stage).length;

const blankSheet = (stage) => ({
  stage,
  name: "",
  placeholder: t("yourName"),
  date: stageDate(stage, historyRows),
  goal: earnsStar(stage) && GOALS[stage.id],
});

const makerSheet = (onLoaded) => ({
  ...blankSheet(makerStage()),
  name: maker.name.join(""),
  black: maker.black,
  teacher: maker.teacher,
  bird: birdFor(maker.stage, maker.black, onLoaded),
});

function drawSheet() {
  paintOnScreen($("sheet"), { ...makerSheet(drawCertificatePage), caret: true });
  const { name, mon: monName } = makerStage();
  $("sheet").setAttribute(
    "aria-label",
    [TEXT.en.certificate, makerName(), name, monName].filter(Boolean).join(", "),
  );
}

function drawNameKeys() {
  $("board").hidden = maker.ownKeyboard;
  $("leftHand").hidden = $("rightHand").hidden = true;
  setUpBoard();
  drawBoard(boardState(NO_KEY, null));
}

function drawCertificatePage() {
  if (view !== "certificate") return;
  const ready = !!birds.get(birdAddress(maker.stage, maker.black));
  drawSheet();
  drawNameKeys();
  const pressed = maker.ownKeyboard ? "own" : prefs.layout;
  for (const button of $("nameKeys").children)
    button.setAttribute("aria-pressed", button.value === pressed);
  for (const button of $("sheetInk").children)
    button.setAttribute("aria-pressed", (button.value === "black") === maker.black);
  $("teacherLine").setAttribute("aria-pressed", maker.teacher);
  $("nameField").hidden = !maker.ownKeyboard;
  $("printSheet").disabled = $("savePicture").disabled = !ready;
  $("sheetPaper").media = "print";
}

function openCertificate(id) {
  maker.stage = id;
  $("sheetStatus").textContent = "";
  openView("certificate");
}

function addToName(glyph) {
  const name = maker.name.join("");
  if (name.length + glyph.length > LONGEST_NAME) return;
  if (glyph === " " && (!name || name.endsWith(" "))) return;
  tick(true);
  maker.name.push(glyph);
}

function pressForName(code, shifted) {
  latched = false;
  if (code === "Backspace") maker.name.pop();
  else {
    const glyph = glyphOn(code, shifted);
    if (glyph) addToName(glyph);
  }
  $("nameTyped").textContent = makerName();
  drawCertificatePage();
}

function chooseNameKeys(value) {
  maker.ownKeyboard = value === "own";
  if (maker.ownKeyboard) $("nameInput").value = maker.name.join("");
  else {
    prefs.layout = value;
    saveSettings();
  }
  drawAll();
  if (maker.ownKeyboard) $("nameInput").focus();
}

async function pictureFile() {
  const canvas = document.createElement("canvas");
  paintSheet(canvas, PICTURE_WIDTH, makerSheet());
  const picture = await new Promise((done) =>
    canvas.toBlob(done, "image/jpeg", PICTURE_QUALITY),
  );
  return new File([picture], `Mon-Typing-${maker.stage}.jpg`, {
    type: "image/jpeg",
  });
}

async function shareOrDownload(file) {
  if (onTouch() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  download(file);
  say($("sheetStatus"), "pictureSaved");
}

async function saveCertificatePicture() {
  try {
    await shareOrDownload(await pictureFile());
  } catch {
    say($("sheetStatus"), "pictureTrouble");
  }
}

function fillPrintedSheet() {
  if (view === "certificate")
    paintSheet($("printedSheet"), PRINT_WIDTH, makerSheet());
}

function emptyPrintedSheet() {
  $("printedSheet").width = $("printedSheet").height = 0;
}

function goalCount(stage) {
  const atGoal = countAtGoal(stage);
  const all = lessonIds(stage).length;
  return el(
    "p",
    {
      class: `goal-count ${atGoal === all ? "earned" : ""}`,
      title: t("goalReached"),
    },
    svg(
      "svg",
      { viewBox: "0 0 100 100", "aria-hidden": "true" },
      svg("path", { d: STAR_SHAPE }),
    ),
    el("span", { class: "unseen", lang: languageOf("goalReached") }, t("goalReached")),
    `${num(atGoal)} / ${num(all)}`,
  );
}

function shelfSeat(stage) {
  const done = isStageDone(stage, progress);
  const all = lessonIds(stage).length;
  return el(
    "li",
    { class: !done && "later" },
    el("img", {
      src: `${CERTIFICATES[stage.id].bird}-small.webp`,
      alt: "",
      loading: "lazy",
    }),
    el("h2", {}, mon(stage.mon), prefs.language === "en" ? el("small", {}, stage.name) : ""),
    done
      ? el(
          "button",
          {
            type: "button",
            class: "button primary",
            lang: languageOf("certificate"),
            "aria-label": `${t("certificate")}, ${stageName(stage)}`,
            onclick: () => openCertificate(stage.id),
          },
          t("certificate"),
        )
      : el("p", { class: "soft" }, `${num(countDone(stage))} / ${num(all)}`),
    done ? goalCount(stage) : "",
  );
}

function drawCertificateShelf() {
  $("certificateList").replaceChildren(...stages.map(shelfSeat));
}

function hangingBalloon({ x, y }, text) {
  return el(
    "span",
    { class: "hanging-balloon", style: `--x: ${x}%; --y: ${y}%` },
    el("img", { src: balloonArt(text), alt: "", width: 260, height: 360 }),
    mon(text),
  );
}

function hangingString({ x, y }) {
  const end = x < 50 ? 12 : x > 50 ? 88 : 50;
  return svg("path", {
    d: `M${x} ${y + 48}Q${x + Math.sign(x - 50) * 2} 88 ${end} 101`,
    "vector-effect": "non-scaling-stroke",
  });
}

function drawFinishedStage(id) {
  const finished = !!id;
  $("results").classList.toggle("stage-finished", finished);
  for (const name of ["stageNote", "stageSheet", "nameCertificate"])
    $(name).hidden = !finished;
  if (!finished) return;
  const stage = stageById(id);
  const ids = lessonIds(stage);
  $("party").hidden = $("retry").hidden = true;
  say($("resultCheer"), "youFinished");
  $("resultLesson").classList.remove("lengthy");
  $("resultLesson").replaceChildren(
    prefs.language === "en" ? el("span", { lang: "en" }, `${stage.name} `) : "",
    stage.mon,
  );
  say($("lessonsDone"), "allLessonsDone", num(t("allLessonsDone")(ids.length)));
  say($("hongsaNews"), CERTIFICATES[id].grown);
  $("stageStrings").replaceChildren(...HANGING_BALLOONS.map(hangingString));
  const letters = heldItems(ids[0]);
  $("stageBalloons").replaceChildren(
    ...HANGING_BALLOONS.slice(0, letters.length).map((seat, i) =>
      hangingBalloon(seat, letters[i]),
    ),
  );
  paintOnScreen($("hangingSheet"), {
    ...blankSheet(stage),
    bird: birdFor(id, false, drawResults),
  });
}

$("sheetInk").onclick = ({ target }) => {
  if (!target.value) return;
  maker.black = target.value === "black";
  drawCertificatePage();
};
$("teacherLine").onclick = () => {
  maker.teacher = !maker.teacher;
  drawCertificatePage();
};
$("nameKeys").onclick = ({ target }) => {
  if (target.value) chooseNameKeys(target.value);
};
$("nameInput").oninput = ({ target }) => {
  maker.name = [...target.value.replace(/\s+/g, " ").trimStart()];
  drawCertificatePage();
};
$("printSheet").onclick = () => window.print();
$("savePicture").onclick = saveCertificatePicture;
$("allCertificates").onclick = () => openView("certificates");
$("nameCertificate").onclick = () => openCertificate(session.finishedStage);
$("stageSheet").onclick = () => openCertificate(session.finishedStage);
window.addEventListener("beforeprint", fillPrintedSheet);
window.addEventListener("afterprint", emptyPrintedSheet);
window.addEventListener("resize", () => {
  drawCertificatePage();
  if (view === "results") drawResults();
});
