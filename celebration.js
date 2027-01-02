const STAR_SHAPE =
  "M50 6 62 36 94 38.5 69.5 59 77.5 91 50 73.5 22.5 91 30.5 59 6 38.5 38 36Z";
const STAR_SHADE =
  "M50 52L50 6 62 36ZM50 52L94 38.5 69.5 59ZM50 52L77.5 91 50 73.5ZM50 52L22.5 91 30.5 59ZM50 52L6 38.5 38 36Z";
const STAR_LINES =
  "M50.0 34.5L53.4 43.1M50.0 26.2L55.0 38.8M50.0 18.0L56.7 34.6M66.7 46.9L59.7 52.7M74.6 44.4L64.3 53.0M82.6 42.0L69.0 53.4M60.5 66.8L52.6 61.8M65.4 73.8L53.9 66.5M70.3 80.9L55.1 71.1M39.5 66.8L41.8 57.7M34.6 73.8L38.0 60.4M29.6 80.9L34.1 63.1M33.3 46.9L42.4 46.2M25.4 44.4L38.8 43.4M17.4 42.0L35.2 40.6";
const STAR_NOTES = [523, 659, 784];
const FIRST_STAR = 1.5;
const STAR_GAP = 0.3;
const DANCE_GAP = 0.13;
const LONG_TITLE = 14;
const CONSONANT = /^[က-အၐ-ၝ]/u;
const SEATS = [
  { x: 41, y: 6 },
  { x: 61, y: 0 },
  { x: 81, y: 6 },
  { x: 92, y: 27 },
  { x: 70, y: 24 },
];
const WING = { x: 64, y: 77 };

const isCelebrated = (level) => isLesson(level);

function heldItems(level) {
  const known = roundItems(level);
  const words = lessons[level].lines.join(" ").split(/\s+/);
  const initials = words
    .filter((word) => CONSONANT.test(word))
    .map((word) => word[0]);
  return [...new Set([...known, ...initials])].slice(0, SEATS.length);
}

function heldBalloon(text, i) {
  const { x, y } = SEATS[i];
  return el(
    "span",
    {
      class: `held ${sizeOf(text)}`,
      style: `--x: ${x}; --y: ${y}; --delay: -${i * 0.7}s`,
    },
    el("img", { src: balloonArt(text), alt: "", width: 260, height: 360 }),
    el("span", { class: "carried", lang: "mnw" }, text),
  );
}

function heldString({ x, y }) {
  const bend = x + (WING.x - x) * 0.2;
  return svg("path", {
    d: `M${x} ${y + 25.5}Q${bend} ${y + 42} ${WING.x} ${WING.y}`,
  });
}

function starLabel({ key, earned }, goal, { wpm, acc }) {
  if (key === "finished") return ["done", t("done")];
  if (key === "accuracy")
    return earned
      ? ["right", `${acc}% ${t("right")}`]
      : ["getAccuracy", t("getAccuracy")(goal.accuracy)];
  return earned
    ? ["reachSpeed", `${wpm} WPM`]
    : ["reachSpeed", t("reachSpeed")(goal.wpm)];
}

function starItem(star, i, goal, result) {
  const [key, label] = starLabel(star, goal, result);
  return el(
    "li",
    { class: star.earned && "earned", style: `--turn: ${i}` },
    svg(
      "svg",
      { viewBox: "0 0 100 100", "aria-hidden": "true" },
      svg("path", { d: STAR_SHAPE, class: "star-shape" }),
      svg("path", { d: STAR_SHADE, class: "star-shade" }),
      svg("path", { d: STAR_LINES, class: "star-lines" }),
    ),
    el("span", { lang: languageOf(key) }, num(label)),
  );
}

const earnedStars = ({ level, result }) => {
  const goal = goalOf(level);
  return goal
    ? starsFor(goal, { wpm: result.wpm, accuracy: result.acc })
    : [];
};

function drawStars() {
  const stars = earnedStars(session);
  const count = stars.filter(({ earned }) => earned).length;
  $("stars").hidden = !stars.length;
  $("stars").setAttribute(
    "aria-label",
    num(t("starCount")(count, stars.length)),
  );
  $("stars").replaceChildren(
    ...stars.map((star, i) =>
      starItem(star, i, goalOf(session.level), session.result),
    ),
  );
}

function drawParty() {
  const held = heldItems(session.level);
  $("partyStrings").replaceChildren(
    ...SEATS.slice(0, held.length).map(heldString),
  );
  $("partyBalloons").replaceChildren(...held.map(heldBalloon));
}

function drawCelebration() {
  const { level, popped } = session;
  const title = lessonTitle(level);
  if (popped) sayValue($("resultCheer"), "youPopped", popped);
  else say($("resultCheer"), "youFinished");
  $("resultLesson").textContent = title;
  $("resultLesson").classList.toggle("lengthy", title.length > LONG_TITLE);
  $("popLetters").hidden = !roundItems(level).length;
  say($("popLetters"), popped ? "popAgain" : "popLetters");
  drawStars();
  drawParty();
}

function dance() {
  const party = $("party");
  $("results").classList.remove("arriving");
  party.classList.toggle("hop", !party.classList.contains("hop"));
  party.classList.toggle("hop-again", !party.classList.contains("hop"));
  STAR_NOTES.forEach((note, i) => sound(note, note, i * DANCE_GAP));
}

function celebrate() {
  show("results");
  if (!isCelebrated(session.level)) return;
  $("party").classList.remove("hop", "hop-again");
  $("results").classList.add("arriving");
  const first = lessMotion.matches ? 0 : FIRST_STAR;
  const stars = session.finishedStage
    ? STAR_NOTES.map(() => ({ earned: true }))
    : earnedStars(session);
  stars.forEach(({ earned }, i) => {
    if (earned) sound(STAR_NOTES[i], STAR_NOTES[i], first + i * STAR_GAP);
  });
}

function openRound() {
  const { level } = session;
  startGame("balloons", lessons[level].stage, roundItems(level), {
    limit: ROUND_TIME,
  });
}

function finishRound() {
  saveKeys();
  session.popped = Math.max(game.score, session.popped ?? 0);
  show("results");
  dance();
}

$("party").onclick = dance;
$("popLetters").onclick = openRound;
