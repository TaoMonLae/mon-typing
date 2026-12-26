const COUNT_ADDRESS = "download-count.php";
const KEY_TIME = 150;
const REFRESH_TIME = 10000;
const LONGEST_WAIT = 300000;
const FIRST_MON_DIGIT = 0x1040;
const countSection = $("count");
const countKeys = $("countKeys");
const grouped = (number) => number.toLocaleString("en");
const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

function fillIn(name, text) {
  for (const place of document.querySelectorAll(`[data-fill="${name}"]`))
    place.textContent = text;
}

function digitKey(digit) {
  const monDigit = String.fromCodePoint(FIRST_MON_DIGIT + Number(digit));
  const finger = window.CODE_TO_FINGER[`Digit${digit}`];
  return el(
    "span",
    { class: `key count-key finger-${finger}` },
    el("span", { class: "count-digit" }, digit),
    mon(monDigit),
  );
}

function drawKeys(total) {
  const signs = [...grouped(total)];
  countKeys.style.setProperty("--places", String(total).length);
  countKeys.replaceChildren(
    ...signs.map((sign) =>
      sign === "," ? el("span", { class: "count-comma" }, sign) : digitKey(sign),
    ),
  );
  return [...countKeys.querySelectorAll(".count-key")];
}

async function press(key) {
  key.classList.remove("waiting");
  key.classList.add("down");
  await wait(KEY_TIME);
  key.classList.remove("down");
}

function isSeen(section) {
  return new Promise((resolve) => {
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (!isIntersecting) return;
        observer.disconnect();
        resolve();
      },
      { threshold: 0.4 },
    );
    observer.observe(section);
  });
}

async function typeKeys(keys) {
  if (lessMotion.matches) return;
  for (const key of keys) key.classList.add("waiting");
  await isSeen(countSection);
  for (const key of keys) await press(key);
}

function drawCount({ total, recent }) {
  const noun = total === 1 ? "download" : "downloads";
  countKeys.setAttribute("aria-label", `${grouped(total)} ${noun}`);
  fillIn("total", grouped(total));
  fillIn("noun", noun);
  fillIn("heading", `${noun} so far`);
  fillIn(
    "recent",
    recent === total
      ? "All in the last 30 days."
      : `${grouped(recent)} of them in the last 30 days.`,
  );
  for (const part of document.querySelectorAll("[data-needs-count]"))
    part.hidden = false;
  return drawKeys(total);
}

function dropArrow(link) {
  const arrow = link.querySelector(".arrow");
  if (!arrow || lessMotion.matches) return;
  arrow.animate(
    [
      { transform: "none", opacity: 1, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
      { transform: "translateY(9px)", opacity: 0, offset: 0.4 },
      { transform: "translateY(-9px)", opacity: 0, offset: 0.41, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      { transform: "none", opacity: 1 },
    ],
    { duration: 650 },
  );
}

async function askCount(options) {
  const response = await fetch(COUNT_ADDRESS, { cache: "no-store", ...options });
  if (!response.ok) throw new Error(`${response.status} ${COUNT_ADDRESS}`);
  return response.json();
}

async function pressChanged(before, after, keys) {
  if (lessMotion.matches) return;
  const digits = String(after);
  const previous = String(before).padStart(digits.length);
  for (const [i, key] of keys.entries())
    if (digits[i] !== previous[i]) await press(key);
}

let latest;
async function updateCount(answer) {
  const previous = latest;
  if (previous && answer.total < previous.total) return;
  latest = answer;
  if (previous?.total === answer.total && previous.recent === answer.recent) return;
  const keys = drawCount(answer);
  if (previous) await pressChanged(previous.total, answer.total, keys);
  else await typeKeys(keys);
}

function keepCountFresh() {
  let onScreen = false;
  let checked = Date.now();
  let delay = REFRESH_TIME;
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (!onScreen || document.hidden) return;
    timer = setTimeout(refresh, Math.max(0, checked + delay - Date.now()));
  }
  async function refresh() {
    checked = Date.now();
    try {
      updateCount(await askCount());
      delay = REFRESH_TIME;
    } catch (error) {
      console.warn(error);
      delay = Math.min(delay * 2, LONGEST_WAIT);
    }
    schedule();
  }

  new IntersectionObserver(([{ isIntersecting }]) => {
    onScreen = isIntersecting;
    schedule();
  }).observe(countSection);
  document.addEventListener("visibilitychange", schedule);
}

async function showCount() {
  keepCountFresh();
  try {
    await updateCount(await askCount());
  } catch (error) {
    console.warn(error);
  }
}

const APPS = {
  mac: { release: MAC_RELEASE, guide: "#install", next: "put it on your Mac" },
  windows: { release: WINDOWS_RELEASE, guide: "#install-windows", next: "install it on Windows" },
  linux: { release: LINUX_RELEASE, guide: "#install-linux", next: "install it on Linux" },
};

function showGuide(app) {
  page.dataset.install = app;
  layOutInstall();
}

const downloadDetails = (app) =>
  JSON.stringify({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    source: cameFrom,
    app,
  });

async function countDownload({ currentTarget }) {
  const app = currentTarget.dataset.download;
  const { guide, next } = APPS[app];
  dropArrow(currentTarget);
  showGuide(app);
  $("downloadStatus").replaceChildren(
    "Thank you. Your download has started. Next, ",
    el("a", { href: guide }, next),
    ".",
  );
  try {
    await updateCount(await askCount({ method: "POST", keepalive: true, body: downloadDetails(app) }));
  } catch (error) {
    console.warn(error);
  }
}

function showRelease(app, { file, version, size }) {
  fillIn(`${app}-version`, version.replace("-beta.", " beta "));
  fillIn(`${app}-size`, size);
  for (const link of document.querySelectorAll(`[data-download="${app}"]`)) {
    link.href = file;
    link.addEventListener("click", countDownload);
  }
}

async function copyCommand() {
  const command = $("installCommand");
  try {
    await navigator.clipboard.writeText(command.textContent);
    $("copyStatus").textContent = "Copied. Paste it in Terminal with Ctrl+Shift+V.";
  } catch {
    getSelection().selectAllChildren(command);
    $("copyStatus").textContent = "The command is selected. Press Ctrl+C to copy it.";
  }
}

if (MAC_RELEASE.file) {
  for (const [app, { release }] of Object.entries(APPS)) showRelease(app, release);
  fillIn("linux-file", LINUX_RELEASE.file.split("/").pop());
  $("copyCommand").addEventListener("click", copyCommand);
  showCount();
}
