const WORD = "မန်";
const DEMO_ROWS = window.ROWS.slice(1, 4);
const FINGER_LABELS = { P: "little", R: "ring", M: "middle", I: "index" };
const LAYOUT_NOTES = {
  anonta: "The default. က is on U.",
  a1: "Letters follow English sounds, so က is on K.",
};
const demo = { layout: linkedLayout(read(STORAGE.settings, {}).layout), typed: 0, wrong: "" };
const introDialog = $("introDialog");
const introPlayer = $("introPlayer");
const introLayouts = $("introLayouts");
const orderLayouts = $("orderLayouts");
let previewLayout = demo.layout;

function stopIntro() {
  const video = introPlayer.querySelector("video");
  if (!video) return;
  video.onended = video.onplay = video.onerror = null;
  video.pause();
  video.removeAttribute("src");
  video.load();
  video.remove();
}

function playIntro() {
  const choice = introLayouts.querySelector(`[value="${previewLayout}"]`);
  drawLayoutChoices(introLayouts, previewLayout, WORD);
  const previous = introPlayer.querySelector("video");
  const autoplay = !previous || previous.hidden || previous.ended || !previous.paused;
  const focusPlayer = !previous || document.activeElement === $("introRetry");
  $("introNext").hidden = true;
  $("introError").hidden = true;
  $("introRetry").hidden = true;
  const video = previous || $("introMedia").content.querySelector("video").cloneNode(true);
  video.hidden = false;
  video.setAttribute("aria-labelledby", "introTitle " + choice.id);
  video.poster = choice.dataset.poster;
  video.src = choice.dataset.video;
  video.onended = () => {
    if (!video.ended) return;
    $("introNext").hidden = false;
    $("introDemo").focus();
  };
  video.onplay = () => {
    $("introNext").hidden = true;
  };
  function showError() {
    if (!video.isConnected || video.hidden || video.onerror !== showError) return;
    video.hidden = true;
    $("introNext").hidden = false;
    $("introError").hidden = false;
    $("introRetry").hidden = false;
    $("introRetry").focus();
  }
  video.onerror = showError;
  if (!previous) introPlayer.append(video);
  if (focusPlayer) video.focus();
  if (!autoplay) return;
  video.play().catch((error) => {
    if (error.name !== "NotAllowedError" && error.name !== "AbortError")
      showError();
  });
}

$("watchIntro").hidden = !introDialog.showModal;
$("watchIntro").onclick = () => {
  introDialog.showModal();
  playIntro();
};
for (const button of introLayouts.children)
  button.onclick = () => {
    if (button.value === previewLayout) return;
    previewLayout = button.value;
    playIntro();
  };
$("introRetry").onclick = playIntro;
$("closeIntro").onclick = () => introDialog.close();
introDialog.onclose = stopIntro;
$("introDemo").onclick = () => {
  introDialog.close();
  demo.layout = previewLayout;
  restartDemo();
};

const demoKeys = DEMO_ROWS.map((codes) =>
  codes.map((code) =>
    el("button", {
      type: "button",
      tabindex: "-1",
      class: `key finger-${fingerOf(code)}`,
      onclick: () => pressDemo(code),
    }),
  ),
);
$("demoKeyboard").append(
  ...demoKeys.map((keys) => el("div", { class: "demo-row" }, keys)),
);

function hintText(next) {
  if (!next) return "You typed Mon in Mon.";
  const name = keyName(next.code);
  if (demo.wrong) {
    const typed = layouts[demo.layout][demo.wrong][0];
    return `That typed ${typed}. Press ${name} for ${WORD[demo.typed]}.`;
  }
  const finger = fingerOf(next.code);
  const side = isLeft(finger) ? "Left" : "Right";
  return `${side} ${FINGER_LABELS[finger[1]]} finger on ${name}`;
}

function drawDemo() {
  const finished = demo.typed === WORD.length;
  const next = finished ? null : findKey(demo.layout, WORD[demo.typed]);
  demoKeys.flat().forEach((button, i) => {
    const code = DEMO_ROWS.flat()[i];
    const glyph = layouts[demo.layout][code][0];
    button.replaceChildren(
      el("span", { class: "key-name" }, keyName(code)),
      mon(glyph, { class: "key-glyph" }),
    );
    button.setAttribute("aria-label", `${keyName(code)} ${glyph}`);
    button.classList.toggle("active", code === next?.code);
    button.classList.toggle("miss", code === demo.wrong);
  });
  $("demoWord").replaceChildren(
    el("span", { class: "typed" }, WORD.slice(0, demo.typed)),
    el("span", { class: demo.typed ? "waiting" : "" }, WORD.slice(demo.typed)),
  );
  $("demoPlate").classList.toggle("finished", finished);
  $("demoHint").textContent = hintText(next);
  $("demoHint").classList.toggle("error", !!demo.wrong);
  $("demoAgain").hidden = !finished;
  $("layoutNote").textContent = LAYOUT_NOTES[demo.layout];
  for (const button of $("demoLayouts").children)
    button.setAttribute("aria-pressed", button.value === demo.layout);
}

function pressDemo(code) {
  if (demo.typed === WORD.length) return;
  const right = layouts[demo.layout][code][0] === WORD[demo.typed];
  demo.wrong = right ? "" : code;
  if (right) demo.typed++;
  drawDemo();
}

function restartDemo() {
  demo.typed = 0;
  demo.wrong = "";
  drawDemo();
}

$("demoAgain").onclick = restartDemo;
for (const button of $("demoLayouts").children)
  button.onclick = () => {
    demo.layout = button.value;
    previewLayout = demo.layout;
    restartDemo();
  };

for (const button of orderLayouts.children)
  button.onclick = () => {
    previewLayout = button.value;
    if (!demo.typed && !demo.wrong) {
      demo.layout = previewLayout;
      drawDemo();
    }
  };

let demoVisible = false;
new IntersectionObserver(([entry]) => {
  demoVisible = entry.isIntersecting;
}, { threshold: 0.4 }).observe($("demo"));

document.addEventListener("keydown", (event) => {
  const modified =
    event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
  if (introDialog.open || !demoVisible || modified || event.repeat) return;
  if (!DEMO_ROWS.flat().includes(event.code)) return;
  event.preventDefault();
  pressDemo(event.code);
});

drawDemo();
