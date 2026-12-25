const tutorialList = $("tutorialList");
const tutorialPicker = $("tutorialPicker");
const tutorial = $("tutorial");

function tutorialVideo(guide) {
  const video = el("video", {
    controls: true,
    playsinline: true,
    preload: "none",
    src: guide.video,
    "aria-label": guide.title,
  });
  if (guide.poster) video.poster = guide.poster;
  if (guide.captions) {
    video.append(el("track", {
      kind: "captions",
      src: guide.captions,
      srclang: guide.language || "en",
      label: guide.captionLabel || "English",
    }));
  }
  video.onerror = () => {
    const retry = el("button", { type: "button", class: "button" }, "Try again");
    const message = el("div", { class: "video-error", role: "alert" },
      "Video unavailable. Check your connection.", retry);
    video.replaceWith(message);
    retry.onclick = () => {
      message.replaceWith(video);
      video.load();
      video.focus();
    };
  };
  return video;
}

function tutorialStep(step) {
  const parts = step.split(/\[([^\]]+)\]/g);
  return el("li", {}, parts.map((part, i) => i % 2 ? el("kbd", {}, part) : part));
}

function showTutorial() {
  const id = location.hash.slice(1);
  const guide = TUTORIALS.find((item) => item.id === id) || TUTORIALS[0];
  const next = TUTORIALS[TUTORIALS.indexOf(guide) + 1];
  document.title = guide.title + " · Tutorials · Mon Typing";
  tutorialPicker.value = guide.id;
  for (const link of tutorialList.children) {
    if (link.hash === "#" + guide.id) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }

  tutorial.querySelector("video")?.pause();
  const heading = el("h2", { id: "tutorialTitle", tabindex: "-1" }, guide.title);
  tutorial.replaceChildren();
  if (guide.video) tutorial.append(tutorialVideo(guide));
  tutorial.append(heading);
  if (guide.steps?.length) tutorial.append(el("ol", {}, guide.steps.map(tutorialStep)));
  if (guide.link) tutorial.append(el("a", { class: "button primary", href: guide.link }, guide.action));
  if (next) {
    tutorial.append(el("a", { class: "next-tutorial", href: "#" + next.id },
      "Next tutorial", el("span", {}, next.title, " →")));
  }
}

if (typeof TUTORIALS !== "undefined" && TUTORIALS.length) {
  for (const guide of TUTORIALS) {
    const chevron = svg("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": true },
      svg("path", { d: "m9 5 7 7-7 7" }));
    tutorialList.append(el("a", { href: "#" + guide.id }, guide.title, chevron));
    tutorialPicker.append(el("option", { value: guide.id }, guide.title));
  }
  tutorialPicker.hidden = false;
  tutorialPicker.onchange = () => { location.hash = tutorialPicker.value; };
  window.addEventListener("hashchange", () => {
    showTutorial();
    if (document.activeElement !== tutorialPicker)
      $("tutorialTitle").focus({ preventScroll: true });
    const layout = document.querySelector(".tutorial-layout");
    if (layout.getBoundingClientRect().top < 0) layout.scrollIntoView();
  });
  showTutorial();
}
