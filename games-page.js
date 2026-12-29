const GAME_VIEWS = ["games", "game", "gameOver"];
const BALLOON_ART = {
  P: "little",
  R: "ring",
  M: "middle",
  LI: "left-index",
  RI: "right-index",
};
const LONGEST_FRAME = 100;
const CALM_STEP = 0.07;
const GAME_DRILL_REPEATS = 5;
const RECENT_RESULTS = 5;
const SLAB_SHIFTS = 5;
const SHARD = "M-9 -3C-5 -10 5 -11 9 -5C6 -4 4 0 6 5C0 3 -6 4 -9 -3Z";
const SHARDS = [
  { turn: 4, reach: 50, size: 1.5 },
  { turn: 38, reach: 34, size: 1 },
  { turn: 71, reach: 56, size: 1.25 },
  { turn: 108, reach: 38, size: 1.6 },
  { turn: 140, reach: 54, size: 0.9 },
  { turn: 172, reach: 44, size: 1.35 },
  { turn: 209, reach: 58, size: 1.1 },
  { turn: 243, reach: 36, size: 1.45 },
  { turn: 276, reach: 52, size: 1 },
  { turn: 309, reach: 42, size: 1.6 },
  { turn: 338, reach: 60, size: 0.85 },
];
const STRING = "M30 0C22 12 38 20 30 32 26 38 32 43 30 48";
const SMALL_BALLOON =
  "M12 2C6 2 2.5 6.6 2.5 11.4 2.5 17 7.6 21.4 12 23 16.4 21.4 21.5 17 21.5 11.4 21.5 6.6 18 2 12 2ZM12 23l-2.2 3.4h4.4Z";

let game = null;
let gameBests = mergeGames({}, read(STORAGE.games, {}));
let gameFrame = 0;
let lastFrame = 0;
let flyerX = 0;
const balloonNodes = new Map();

const isGameView = () => GAME_VIEWS.includes(view);
const isPlaying = () => game?.phase === "playing";
const bestOf = ({ kind, level }) => gameBests[kind]?.[level] ?? 0;
const levelOf = (kind) =>
  GAMES[kind].includes(prefs[kind]) ? prefs[kind] : GAMES[kind][0];
const levelName = (kind, level) =>
  kind === "stack" ? t(level) : stageName(stageById(level));
const levelLanguage = (kind, level) =>
  kind === "stack" ? languageOf(level) : prefs.language;
const scoreUnit = ({ kind, score }) =>
  kind === "balloons" ? "popped" : score === 1 ? "word" : "words";

function recentSpeed() {
  const speeds = historyRows.slice(-RECENT_RESULTS).map(({ wpm }) => wpm);
  return speeds.length
    ? speeds.reduce((sum, wpm) => sum + wpm, 0) / speeds.length
    : 0;
}

function openGame(kind) {
  const level = levelOf(kind);
  const weak = weakestKeys(layoutTallies()).map(({ glyph }) => glyph);
  if (session) leaveSession();
  closeGame();
  clearSky();
  game = newGame(kind, level, dealer(gameItems(kind, level), weak), {
    wpm: recentSpeed(),
    narrow: phone.matches,
  });
  show("game");
}

function chooseLevel(kind, level) {
  prefs[kind] = level;
  saveSettings();
  openGame(kind);
}

function saveScore() {
  game.previous = bestOf(game);
  gameBests = mergeGames(gameBests, {
    [game.kind]: { [game.level]: game.score },
  });
  write(STORAGE.games, gameBests);
  saveKeys();
}

function finishGame(full) {
  if (game.phase !== "over") endGame(game, full);
  saveScore();
  show("gameOver");
}

function closeGame() {
  if (isPlaying()) {
    endGame(game);
    saveScore();
  }
  stopFrames();
}

function pauseGame() {
  if (!isPlaying() || game.paused) return;
  game.paused = true;
  stopFrames();
  saveKeys();
  drawGame();
}

function resumeGame() {
  game.paused = false;
  drawGame();
  startFrames();
}

function stopFrames() {
  cancelAnimationFrame(gameFrame);
  gameFrame = 0;
}

function startFrames() {
  if (gameFrame) return;
  lastFrame = performance.now();
  gameFrame = requestAnimationFrame(onGameFrame);
}

function onGameFrame(now) {
  gameFrame = 0;
  if (view !== "game" || !isPlaying() || game.paused) return;
  const target = targetText(game);
  const changed = passTime(game, Math.min(LONGEST_FRAME, now - lastFrame));
  lastFrame = now;
  if (game.phase === "over") {
    finishGame(true);
    return;
  }
  if (changed || target !== targetText(game)) drawGame();
  else if (game.kind === "balloons") moveBalloons();
  gameFrame = requestAnimationFrame(onGameFrame);
}

function pressInGame(code, shifted) {
  if (code === "Shift") {
    latched = !latched;
    drawGameKeys();
    return;
  }
  if (code === "Backspace") {
    eraseInGame(game);
    latched = false;
    drawGame();
    return;
  }
  const glyph = layouts[prefs.layout][code]?.[Number(shifted)];
  if (!glyph) return;
  latched = false;
  const { correct, wanted, popped, finished } = typeInGame(game, glyph);
  if (wanted) {
    countKey(layoutTallies(), wanted, correct ? wanted : glyph);
    keysChanged = true;
  }
  if (!correct) game.wrong = { code, glyph };
  if (popped) popSound();
  else tick(correct);
  if (popped) burst(popped);
  if (finished && game.kind === "stack") settlePile();
  drawGame();
  startFrames();
}

const riseTo = (height) =>
  lessMotion.matches ? Math.floor(height / CALM_STEP) * CALM_STEP : height;

function place(node, { x, height }) {
  node.style.setProperty("--x", x);
  node.style.setProperty("--height", riseTo(height).toFixed(4));
}

function clearSky() {
  balloonNodes.clear();
  $("sky").replaceChildren();
  flyTo({ x: 44, height: 0.44 }, true);
}

function flyTo(spot, facesRight = spot.x >= flyerX) {
  flyerX = spot.x;
  place($("flyer"), spot);
  $("flyer").classList.toggle("left", !facesRight);
}

const balloonArt = (text) => {
  const finger = fingerOf(findKey(prefs.layout, text[0]).code);
  return `images/balloon-${BALLOON_ART[finger] ?? BALLOON_ART[finger[1]]}.webp`;
};

function burst(balloon) {
  const node = balloonNodes.get(balloon.id);
  const art = node?.querySelector("img").getAttribute("src") ?? "";
  node?.remove();
  balloonNodes.delete(balloon.id);
  flyTo(balloon);
  if (lessMotion.matches) return;
  const pieces = svg(
    "svg",
    { viewBox: "-75 -75 150 150" },
    ...SHARDS.map(({ turn, reach, size }) =>
      svg(
        "g",
        { transform: `rotate(${turn})` },
        svg("path", { d: SHARD, style: `--reach: ${-reach}px; --scale: ${size}` }),
      ),
    ),
  );
  const box = el(
    "div",
    { class: `burst ${art.replace(/.*balloon-(.*)\.webp/, "$1")}` },
    pieces,
  );
  place(box, balloon);
  box.onanimationend = () => box.remove();
  $("sky").append(box);
}

function markedText(text, at) {
  const { from, to, cluster } = syllableAt(text, at);
  return [
    el("span", { class: "typed" }, text.slice(0, from)),
    el("mark", {}, cluster),
    text.slice(to),
  ];
}

function sizeOf(text) {
  const length = clusters(text).length;
  if (length > 2) return "small";
  if (length > 1) return "medium";
  return text.length > 1 ? "large" : "largest";
}

function balloonNode(balloon) {
  const node = el(
    "div",
    { class: `balloon ${sizeOf(balloon.text)}` },
    el(
      "div",
      { class: "sway", style: `--delay: -${(balloon.x * 37) % 34}` },
      svg("svg", { viewBox: "0 0 60 50" }, svg("path", { d: STRING })),
      el("img", { alt: "", width: 260, height: 360 }),
      el("span", { class: "carried", lang: "mnw" }),
    ),
  );
  balloonNodes.set(balloon.id, node);
  return node;
}

function moveBalloons() {
  for (const balloon of game.flying)
    place(balloonNodes.get(balloon.id), balloon);
}

function drawBalloons() {
  const target = targetBalloon(game);
  for (const [id, node] of balloonNodes) {
    if (game.flying.some((balloon) => balloon.id === id)) continue;
    node.remove();
    balloonNodes.delete(id);
  }
  for (const balloon of game.flying) {
    const known = balloonNodes.get(balloon.id);
    const node = known ?? balloonNode(balloon);
    const image = node.querySelector("img");
    const art = balloonArt(balloon.text);
    if (image.getAttribute("src") !== art) image.src = art;
    const aimed = balloon === target;
    node
      .querySelector(".carried")
      .replaceChildren(
        ...(aimed
          ? markedText(balloon.text, balloon.id === game.locked ? game.pos : 0)
          : [balloon.text]),
      );
    if (!known) $("sky").append(node);
  }
  moveBalloons();
  drawAway();
}

function drawAway() {
  const count = game.away.length;
  const marks = () =>
    el(
      "span",
      { class: "away-marks", "aria-hidden": "true" },
      Array.from({ length: MOST_AWAY }, (_, i) =>
        svg(
          "svg",
          { viewBox: "0 0 24 28", class: i < count ? "gone" : "" },
          svg("path", { d: SMALL_BALLOON }),
        ),
      ),
    );
  const label = (key, content) =>
    el("span", { lang: languageOf(key) }, num(content));
  $("awayCount").replaceChildren(
    marks(),
    label("gotAway", t("gotAway")(count, MOST_AWAY)),
  );
  $("awayShort").replaceChildren(
    marks(),
    label("gotAwayShort", t("gotAwayShort")(count)),
  );
}

const slabShift = (word) =>
  ([...word].reduce((sum, glyph) => sum + glyph.codePointAt(0), 0) %
    SLAB_SHIFTS) -
  Math.floor(SLAB_SHIFTS / 2);

function drawPile() {
  const [word, ...waiting] = game.words;
  const room = roomLeft(game);
  const playing = isPlaying();
  const slabs = $("pileWords");
  while (slabs.children.length > waiting.length) slabs.lastChild.remove();
  waiting.forEach((each, i) => {
    const slab =
      slabs.children[i] ?? slabs.appendChild(el("span", { class: "slab" }));
    const finger = fingerOf(findKey(prefs.layout, each[0]).code);
    slab.className = `slab finger-${finger}`;
    slab.style.setProperty("--length", each.length);
    slab.style.setProperty("--shift", slabShift(each));
    slab.textContent = each;
  });
  $("pileWord").replaceChildren(...markedText(word, game.pos));
  $("pileWord").classList.toggle("lengthy", word.length > 6);
  $("pileLimit").classList.toggle("warning", playing && room <= WARN_ROOM);
  if (!playing) say($("pileLimit"), "pileLimit");
  else if (!room) say($("pileLimit"), "pileNoRoom");
  else say($("pileLimit"), "pileRoom", num(t("pileRoom")(room)));
}

function settlePile() {
  if (lessMotion.matches) return;
  const settle = { duration: 220, easing: "cubic-bezier(.22, 1, .36, 1)" };
  $("pileWords").animate(
    { translate: ["0 calc(-1 * var(--slab))", "0 0"] },
    settle,
  );
  for (const bird of $("hongsas").children)
    bird.animate(
      { translate: ["0 0", "0 -9px", "0 0"] },
      { ...settle, duration: 340 },
    );
}

const nextGameKey = () => {
  const text = targetText(game);
  return { text, ...findKey(prefs.layout, text[game.pos]) };
};

function drawGameKeys() {
  drawKeySequence($("gameSequence"), targetText(game), game.pos);
  drawGameHint();
  drawBoard({
    layout: prefs.layout,
    next: nextGameKey(),
    wrongCode: game.wrong?.code,
    wrongGlyph: game.wrong?.glyph,
    upper: upperCase(),
    showUpper: prefs.upper,
    spaceLabel: t("space"),
  });
}

function drawGameHint() {
  const { text, code, shifted } = nextGameKey();
  const name = keyName(code);
  const hint = $("gameHint");
  hint.classList.toggle("error", !!game.wrong && !game.paused);
  if (game.paused) say(hint, "resume");
  else if (game.wrong) {
    const key =
      game.kind === "balloons" && game.locked === null ? "noBalloon" : "wrong";
    const { glyph: typed } = game.wrong;
    say(hint, key, t(key)({ typed, wanted: text[game.pos], name, shifted }));
  } else
    say(hint, "hint", t("hint")({ finger: fingerOf(code), name, shifted }));
}

function drawScore() {
  const { score, kind } = game;
  const unit = scoreUnit(game);
  const best = bestOf(game);
  $("score").textContent = $("gameScoreShort").textContent = num(score);
  say($("scoreUnit"), unit);
  say($("gameUnitShort"), unit);
  if (!best) say($("scoreBest"), "notPlayed", "");
  else if (score > best) say($("scoreBest"), "newBestScore");
  else say($("scoreBest"), "best", num(t("best")(best)));
  $("gameSpeed").hidden = kind !== "stack";
  $("gameSpeed").firstElementChild.textContent = num(gameSpeed(game));
  $("gameAccuracy").textContent = `${num(gameAccuracy(game))}%`;
}

function drawIntro() {
  const { kind, level } = game;
  const best = bestOf(game);
  const how = `${kind}How`;
  say($("gameHow"), how);
  $("gameLevels").replaceChildren(
    ...GAMES[kind].map((id) =>
      el(
        "button",
        {
          type: "button",
          lang: levelLanguage(kind, id),
          "aria-pressed": String(id === level),
          onclick: () => chooseLevel(kind, id),
        },
        levelName(kind, id),
      ),
    ),
  );
  if (best) say($("gameLevelBest"), "levelBest", num(t("levelBest")(best)));
  else say($("gameLevelBest"), "notPlayed");
}

function drawGame() {
  const { kind, phase, paused, wrong } = game;
  const ready = phase === "ready";
  $("stage").className =
    `stage ${kind === "balloons" ? "sky" : "crimson"} ${game.level}`;
  $("stage").classList.toggle("wrong", !!wrong);
  $("stage").classList.toggle("still", ready || paused);
  $("game").classList.toggle("ready", ready);
  $("balloonField").hidden = $("awayShort").hidden = kind !== "balloons";
  $("awayCount").hidden = kind !== "balloons" || ready;
  $("stackField").hidden = kind !== "stack";
  $("gameIntro").hidden = !ready;
  $("gameScore").hidden = ready;
  $("gameStats").hidden = ready;
  $("endGame").hidden = $("pauseGame").hidden = ready;
  say($("pauseGame"), paused ? "resumeGame" : "pause");
  $("board").hidden = !prefs.gameKeyboard;
  $("game").classList.toggle("without-keyboard", !prefs.gameKeyboard);
  say(
    $("toggleGameKeyboard"),
    prefs.gameKeyboard ? "hideKeyboard" : "showKeyboard",
  );
  $("toggleGameKeyboard").setAttribute("aria-expanded", prefs.gameKeyboard);
  if (ready) drawIntro();
  if (kind === "balloons") drawBalloons();
  else drawPile();
  drawScore();
  drawGameKeys();
}

function drawGameBar() {
  const gaming = isGameView();
  const kind = game?.kind;
  if (gaming && view !== "games") document.body.dataset.game = kind;
  else delete document.body.dataset.game;
  $("gameCrumb").hidden = !gaming;
  $("lesson").hidden = gaming;
  $("gameStats").hidden = view !== "game";
  $("allGames").disabled = view === "games";
  $("gameName").hidden = view === "games";
  if (kind) {
    say($("gameName"), kind);
    say($("gameTitle"), kind);
  }
}

function drawGamesPage() {
  for (const kind of Object.keys(GAMES)) {
    const best = Math.max(0, ...Object.values(gameBests[kind] ?? {}));
    const node = $(`${kind}Best`);
    if (best) say(node, "best", num(t("best")(best)));
    else say(node, "notPlayed");
  }
}

function typedItem({ text, missed }) {
  if (!Array.isArray(missed))
    return el("li", {}, el("span", { class: missed && "missed" }, text));
  const starts = new Set(missed.map((at) => syllableAt(text, at).from));
  let at = 0;
  return el(
    "li",
    {},
    clusters(text).map((cluster) => {
      const hit = starts.has(at);
      at += cluster.length;
      return hit ? el("span", { class: "missed" }, cluster) : cluster;
    }),
  );
}

function awayItem(text) {
  return el(
    "li",
    {},
    el(
      "span",
      { class: `kept-balloon ${sizeOf(text)}` },
      el("img", { src: balloonArt(text), alt: "", width: 260, height: 360 }),
      mon(text),
    ),
    el(
      "small",
      {},
      [...text].map((glyph) => pressName(prefs.layout, glyph)).join(", "),
    ),
  );
}

function drawGameOver() {
  const { kind, level, score, previous, typed, away = [], full, ms } = game;
  const slips = typed.some(missedIn);
  say($("overTitle"), full ? `${kind}Full` : "gameEnded");
  $("overSentence").lang = levelLanguage(kind, level);
  $("overSentence").textContent = num(
    t("gameLasted")(levelName(kind, level), duration(ms)),
  );
  $("overScore").textContent = num(score);
  say($("overUnit"), scoreUnit(game));
  if (!previous) say($("overRecord"), "firstScore");
  else {
    const key = score > previous ? "beatScore" : "bestScore";
    say($("overRecord"), key, num(t(key)(previous)));
  }
  const speedText = kind === "stack" ? `${gameSpeed(game)} WPM · ` : "";
  $("overStats").lang = prefs.language;
  $("overStats").textContent = num(
    `${speedText}${gameAccuracy(game)}% ${t("right")}`,
  );
  $("gameDrill").hidden = !itemsToPractise(game).length;
  $("overAway").hidden = kind !== "balloons";
  say($("awayHeading"), away.length ? "awayKeys" : "noneAway");
  $("awayList").replaceChildren(...away.map(awayItem));
  if (kind === "balloons")
    say($("overHeading"), slips ? "poppedMissed" : "poppedClean");
  else say($("overHeading"), slips ? "missed" : "noSlips");
  $("overTyped").replaceChildren(...typed.map(typedItem));
}

function startGameDrill() {
  prepareDrill(
    itemsToPractise(game)
      .slice(0, DRILL_WORDS)
      .map((item) => Array(GAME_DRILL_REPEATS).fill(item).join(" ")),
  );
  openLesson(PRACTICE, true);
}

function onGameEscape() {
  if (view === "games") backToLesson();
  else if (!isPlaying()) openView("games");
  else if (game.paused) resumeGame();
  else pauseGame();
}

$("allGames").onclick = () => openView("games");
$("games").onclick = ({ target }) => {
  if (target.value) openGame(target.value);
};
$("endGame").onclick = () => finishGame(false);
$("pauseGame").onclick = () => (game.paused ? resumeGame() : pauseGame());
$("toggleGameKeyboard").onclick = () => {
  prefs.gameKeyboard = !prefs.gameKeyboard;
  saveSettings();
  drawGame();
};
$("playAgain").onclick = () => openGame(game.kind);
$("gameDrill").onclick = startGameDrill;
