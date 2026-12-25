const VIEW_START = 0.8;
const VIEW_LENGTH = 0.75;
const STEP_STARTS = [0, 0.3, 0.64];
const KEY_PRESS = 0.93;
const BROWSER_BAR = 160;
const SCENES = {
  open: [0.02, 0.2],
  reach: [0.22, 0.33],
  drag: [0.34, 0.56],
  drop: [0.54, 0.6],
  launch: [0.66, 0.82],
  key: [0.8, 0.9],
};
const installSection = $("install");
const installStage = $("installStage");
const installWindow = $("installWindow");
const openedApp = $("openedApp");
const installSteps = [...$("installSteps").children];
const limit = (value) => Math.min(1, Math.max(0, value));
const smooth = (value) => value * value * (3 - 2 * value);
const between = (from, to, amount) => from + (to - from) * amount;

function setVariables(node, values) {
  for (const [name, value] of Object.entries(values))
    node.style.setProperty(`--${name}`, value);
}

function middleOf(node, frame) {
  const box = node.getBoundingClientRect();
  return {
    x: box.left + box.width / 2 - frame.left,
    y: box.top + box.height / 2 - frame.top,
  };
}

function setOrigin(node, { x, y }) {
  node.style.transformOrigin = `${x - node.offsetLeft}px ${y - node.offsetTop}px`;
}

let places;
function measurePlaces() {
  setVariables(installStage, { open: 1, reach: 0, drag: 0, drop: 0, launch: 0, key: 0 });
  const frame = installStage.getBoundingClientRect();
  places = {
    file: middleOf($("diskFile"), frame),
    icon: middleOf($("appIcon"), frame),
    folder: middleOf($("appsFolder"), frame),
  };
  setOrigin(installWindow, places.file);
  setOrigin(openedApp, places.folder);
  installStage.style.setProperty("--distance", `${places.folder.x - places.icon.x}px`);
}

function scrollProgress() {
  if (installSection.classList.contains("pinned")) {
    const { top, height } = installSection.getBoundingClientRect();
    return limit(-top / (height - window.innerHeight));
  }
  const { top } = installStage.getBoundingClientRect();
  const height = window.innerHeight;
  return limit((height * VIEW_START - top) / (height * VIEW_LENGTH));
}

function pointerPlace({ reach, drag }) {
  const { file, icon, folder } = places;
  if (drag > 0) {
    const lift = Math.sin(drag * Math.PI) * (folder.x - icon.x) * 0.16;
    return { x: between(icon.x, folder.x, drag), y: between(icon.y, folder.y, drag) - lift };
  }
  return { x: between(file.x, icon.x, reach), y: between(file.y, icon.y, reach) };
}

let drawnProgress;
function drawInstall() {
  const progress = scrollProgress();
  if (progress === drawnProgress) return;
  drawnProgress = progress;
  const scene = Object.fromEntries(
    Object.entries(SCENES).map(([name, [start, end]]) => [
      name,
      smooth(limit((progress - start) / (end - start))),
    ]),
  );
  const { x, y } = pointerPlace(scene);
  setVariables(installStage, { ...scene, "pointer-x": `${x}px`, "pointer-y": `${y}px` });
  installStage.classList.toggle("pressed", progress >= KEY_PRESS);
  const current = STEP_STARTS.findLastIndex((start) => progress >= start);
  installSteps.forEach((step, i) => step.classList.toggle("current", i === current));
}

const measured = { width: 0, height: 0 };
function layOutInstall() {
  measured.width = window.innerWidth;
  measured.height = window.innerHeight;
  const moving = !lessMotion.matches && installSection.offsetParent !== null;
  installSection.classList.toggle("moving", moving);
  installSection.classList.remove("pinned");
  if (!moving) return;
  installSection.classList.add("pinned");
  const tooTall = installSection.firstElementChild.offsetHeight > window.innerHeight;
  if (tooTall) installSection.classList.remove("pinned");
  measurePlaces();
  drawnProgress = undefined;
  drawInstall();
}

let drawRequested = false;
function requestInstall() {
  if (drawRequested || !installSection.classList.contains("moving")) return;
  drawRequested = true;
  requestAnimationFrame(() => {
    drawRequested = false;
    drawInstall();
  });
}

window.addEventListener("scroll", requestInstall, { passive: true });
window.addEventListener("resize", () => {
  const resized = Math.abs(window.innerHeight - measured.height) > BROWSER_BAR;
  if (resized || window.innerWidth !== measured.width) layOutInstall();
  else requestInstall();
});
lessMotion.addEventListener("change", layOutInstall);
document.fonts.ready.then(layOutInstall);
layOutInstall();
