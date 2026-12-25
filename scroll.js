const TYPING_START = 0.94;
const TYPING_END = 0.5;
const ORDER_MARGIN = 80;
const BROWSER_BAR = 160;
const ORDER_ACTIONS = [
  "types တ",
  "adds ၟ below တ",
  "places ေ on the left",
  "types ၚ",
  "adds ်",
];
const orderSection = document.querySelector(".order-section");
const orderWord = document.querySelector(".order-word");
const orderList = $("orderKeys");
const orderKeys = [...orderList.children];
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
  orderCaption.hidden = false;
  const pinned = !lessMotion.matches && orderFits();
  orderSection.classList.toggle("pinned", pinned);
  orderCaption.hidden = !pinned;
}

let orderLayout;
let orderLabels;
function drawOrderLayout() {
  orderLayout = previewLayout;
  for (const button of orderLayouts.children) {
    const selected = button.value === orderLayout;
    button.setAttribute("aria-pressed", selected);
    if (selected)
      orderList.setAttribute("aria-label", `Keys for ${orderText} on ${button.textContent}`);
  }
  orderLabels = keySteps(orderText).map(({ glyph, at }) => {
    const { code, shifted } = findKey(orderLayout, glyph);
    const label = (shifted ? "Shift " : "") + keyName(code);
    const key = orderKeys[at];
    key.className = "key finger-" + fingerOf(code);
    key.replaceChildren(label + " ", mon(glyph));
    return label;
  });
}

let orderStep = -1;
function drawOrder() {
  const { top, height } = orderSection.getBoundingClientRect();
  const distance = height - window.innerHeight;
  const pinned = orderSection.classList.contains("pinned");
  const count = orderKeys.length;
  const step = pinned ? Math.min(count - 1, Math.floor(clamp(-top / distance) * count)) : null;
  if (step === orderStep && orderLayout === previewLayout) return;
  if (orderLayout !== previewLayout) drawOrderLayout();
  orderStep = step;
  orderWord.textContent = pinned ? orderText.slice(0, step + 1) : orderText;
  if (pinned) orderCaption.textContent = orderLabels[step] + " " + ORDER_ACTIONS[step];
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
for (const group of [introLayouts, $("demoLayouts"), orderLayouts])
  group.addEventListener("click", requestDraw);
orderLayouts.hidden = false;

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
