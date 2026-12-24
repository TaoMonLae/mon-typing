const COUNT_ADDRESS = "download-count.php";
const KEY_TIME = 150;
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
  countKeys.setAttribute("aria-label", `${grouped(total)} downloads`);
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

async function askCount(options) {
  const response = await fetch(COUNT_ADDRESS, { cache: "no-store", ...options });
  if (!response.ok) throw new Error(`${response.status} ${COUNT_ADDRESS}`);
  return response.json();
}

async function showCount() {
  try {
    await typeKeys(drawCount(await askCount()));
  } catch (error) {
    console.warn(error);
  }
}

async function countDownload() {
  $("downloadStatus").textContent = "Thank you. Your download has started.";
  try {
    const keys = drawCount(await askCount({ method: "POST", keepalive: true }));
    await press(keys.at(-1));
  } catch (error) {
    console.warn(error);
  }
}

function showRelease({ file, version, size }) {
  fillIn("version", version);
  fillIn("size", size);
  for (const link of document.querySelectorAll("[data-download]")) {
    link.href = file;
    link.addEventListener("click", countDownload);
  }
  showCount();
}

if (MAC_RELEASE.file) showRelease(MAC_RELEASE);
