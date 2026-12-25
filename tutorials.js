const tutorialList = $("tutorialList");
const tutorialPicker = $("tutorialPicker");
const tutorial = $("tutorialBody");
const tutorialLayouts = $("tutorialLayouts");
let tutorialLayout = linkedLayout(read(STORAGE.settings, {}).layout);
let tutorialPlayback;

function tutorialVideo(guide) {
  const layoutName = tutorialLayout === "a1" ? "Mon A1" : "Mon Anonta";
  const video = el("video", {
    controls: true,
    playsinline: true,
    preload: "none",
    "aria-label": guide.a1 ? guide.title + " · " + layoutName : guide.title,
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
  function showError() {
    const retry = el("button", { type: "button", class: "button" }, "Try again");
    const message = el("div", { class: "video-error", role: "alert" },
      "Video unavailable. Check your connection.", retry);
    video.replaceWith(message);
    retry.onclick = () => {
      message.replaceWith(video);
      tutorialPlayback = prepareVideo(video, guide.video, showError);
      video.focus();
      tutorialPlayback.play();
    };
  }
  tutorialPlayback = prepareVideo(video, guide.video, showError);
  return video;
}

function tutorialStep(step) {
  const parts = step.split(/\[([^\]]+)\]/g);
  return el("li", {}, parts.map((part, i) => i % 2 ? el("kbd", {}, part) : part));
}

function tutorialAction(guide) {
  const link = el("a", { class: "button primary", href: guide.link }, guide.action);
  if (guide.a1) {
    const url = new URL(link.href);
    url.searchParams.set("layout", tutorialLayout);
    link.href = url.href;
  }
  return link;
}

function showTutorial() {
  const id = location.hash.slice(1);
  const base = TUTORIALS.find((item) => item.id === id) || TUTORIALS[0];
  const next = TUTORIALS[TUTORIALS.indexOf(base) + 1];
  const guide = tutorialLayout === "a1" && base.a1 ? { ...base, ...base.a1 } : base;
  document.title = guide.title + " · Tutorials · Mon Typing";
  $("tutorialTitle").textContent = guide.title;
  tutorialLayouts.hidden = !guide.a1;
  if (guide.a1) drawLayoutChoices(tutorialLayouts, tutorialLayout, guide.example);
  tutorialPicker.value = guide.id;
  for (const link of tutorialList.children) {
    if (link.hash === "#" + guide.id) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }

  tutorialPlayback?.dispose();
  tutorialPlayback = null;
  tutorial.replaceChildren();
  if (guide.video) tutorial.append(tutorialVideo(guide));
  if (guide.steps?.length) tutorial.append(el("ol", {}, guide.steps.map(tutorialStep)));
  if (guide.link) tutorial.append(tutorialAction(guide));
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
  for (const button of tutorialLayouts.children) {
    button.onclick = () => {
      if (tutorialLayout === button.value) return;
      tutorialLayout = button.value;
      const url = new URL(location.href);
      url.searchParams.set("layout", tutorialLayout);
      if (location.protocol !== "file:") history.replaceState(null, "", url);
      showTutorial();
    };
  }
  window.addEventListener("hashchange", () => {
    showTutorial();
    if (document.activeElement !== tutorialPicker)
      $("tutorialTitle").focus({ preventScroll: true });
    const layout = document.querySelector(".tutorial-layout");
    if (layout.getBoundingClientRect().top < 0) layout.scrollIntoView();
  });
  showTutorial();
}
