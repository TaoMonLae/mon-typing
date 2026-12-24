const TYPING_START = 0.94;
const TYPING_END = 0.5;
const ORDER_MARGIN = 80;
const BROWSER_BAR = 160;
const ORDER_CAPTIONS = [
  "W types တ",
  "Shift R adds ၟ below it",
  "A types ေ, and it moves to the front",
  "I types ၚ",
  "F adds ်",
];
const orderSection = document.querySelector(".order-section");
const orderWord = document.querySelector(".order-word");
const orderKeys = [...document.querySelectorAll(".order-example li")];
const orderCaption = document.querySelector(".order-caption");
const orderText = orderWord.textContent;
const heroArt = document.querySelectorAll(".hero-art");
const macShot = document.querySelector(".mac-shot");
const closingLetter = document.querySelector(".closing h2 [lang]");
const clamp = (value) => Math.min(1, Math.max(0, value));

function splitSyllables(line) {
  const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (texts.nextNode()) nodes.push(texts.currentNode);
  return nodes.flatMap((node) => {
    if (!node.textContent.trim()) return [];
    const parts = clusters(node.textContent).map((cluster) =>
      cluster.trim() ? el("span", { class: "syllable" }, cluster) : cluster,
    );
    node.replaceWith(...parts);
    return parts.filter((part) => part instanceof Element);
  });
}

const typedLines = [...document.querySelectorAll("[data-typed]")].map(
  (line) => ({ line, syllables: splitSyllables(line), count: -1 }),
);

function drawTypedLine(typed) {
  const { line, syllables } = typed;
  const { top, height } = line.getBoundingClientRect();
  const middle = (top + height / 2) / window.innerHeight;
  const progress = (TYPING_START - middle) / (TYPING_START - TYPING_END);
  const count = lessMotion.matches
    ? syllables.length
    : Math.round(clamp(progress) * syllables.length);
  if (count === typed.count) return;
  typed.count = count;
  syllables.forEach((syllable, i) => {
    syllable.classList.toggle("ahead", i >= count);
    syllable.classList.toggle("next", i === count && count > 0);
  });
}

function orderFits() {
  const text = orderSection.querySelector(".order-text");
  const example = orderSection.querySelector(".order-example");
  const boxes = [text, example].map((part) => part.getBoundingClientRect());
  const top = Math.min(...boxes.map((box) => box.top));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return bottom - top < window.innerHeight - ORDER_MARGIN;
}

const measured = { width: 0, height: 0 };
function pinOrder() {
  measured.width = window.innerWidth;
  measured.height = window.innerHeight;
  orderSection.classList.toggle("pinned", !lessMotion.matches && orderFits());
}

let orderStep = -1;
function drawOrder() {
  const { top, height } = orderSection.getBoundingClientRect();
  const distance = height - window.innerHeight;
  const pinned = orderSection.classList.contains("pinned");
  const step = pinned
    ? Math.min(4, Math.floor(clamp(-top / distance) * 5))
    : null;
  if (step === orderStep) return;
  orderStep = step;
  orderCaption.hidden = !pinned;
  orderWord.textContent = pinned ? orderText.slice(0, step + 1) : orderText;
  if (pinned) orderCaption.textContent = ORDER_CAPTIONS[step];
  orderKeys.forEach((key, i) => {
    key.classList.toggle("active", i === (pinned ? step : 2));
    key.classList.toggle("ahead", pinned && i > step);
  });
}

function drawPictures() {
  const still = lessMotion.matches;
  const passed = clamp(window.scrollY / window.innerHeight);
  for (const art of heroArt)
    art.style.translate = still ? "" : `0 ${passed * 22}%`;
  const { top } = macShot.parentElement.getBoundingClientRect();
  const arrived = clamp((window.innerHeight - top) / (window.innerHeight * 0.8));
  macShot.style.translate = still ? "" : `0 ${(1 - arrived) * 70}%`;
  const letter = closingLetter.getBoundingClientRect();
  closingLetter.classList.toggle(
    "cue",
    letter.bottom < window.innerHeight * 0.92,
  );
}

let waiting = false;
function drawScroll() {
  waiting = false;
  page.classList.toggle("scrolls", !lessMotion.matches);
  typedLines.forEach(drawTypedLine);
  drawOrder();
  drawPictures();
}
function requestDraw() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(drawScroll);
}

window.addEventListener("scroll", requestDraw, { passive: true });
function layOut() {
  pinOrder();
  requestDraw();
}

window.addEventListener("resize", () => {
  const resized = Math.abs(window.innerHeight - measured.height) > BROWSER_BAR;
  if (resized || window.innerWidth !== measured.width) layOut();
  else requestDraw();
});
lessMotion.addEventListener("change", layOut);
document.fonts.ready.then(layOut);
pinOrder();
drawScroll();
