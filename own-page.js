const LEFT_OUT_SHOWN = 24;

let editedId = null;
let offered = null;
let deletingId = null;

const ownText = () => prepareText($("ownText").value);

const shortList = (glyphs) =>
  glyphs.slice(0, LEFT_OUT_SHOWN).join(" ") +
  (glyphs.length > LEFT_OUT_SHOWN ? " …" : "");

function sayOwn(id, key, content) {
  $(id).hidden = !key;
  if (key) say($(id), key, content);
}

function previewLine(line) {
  const doubtful = MARKS_OUT_OF_ORDER.test(line);
  return el("li", { class: doubtful && "doubtful" }, line);
}

function drawPreview() {
  const { lines, leftOut } = ownText();
  const size = lengthOf(lines);
  const tooLong = size > LONGEST_OWN_TEXT;
  const doubtful = lines.filter((line) => MARKS_OUT_OF_ORDER.test(line)).length;
  const typed = $("ownText").value.trim();
  $("ownPreview").hidden = !lines.length;
  $("ownLines").replaceChildren(...lines.map(previewLine));
  say($("ownCount"), "lineCount", num(t("lineCount")(lines.length)));
  sayOwn("ownEmpty", typed && !lines.length && "ownNoMon");
  sayOwn(
    "ownLong",
    tooLong && "ownTooLong",
    num(t("ownTooLong")(size, LONGEST_OWN_TEXT)),
  );
  sayOwn(
    "ownLeftOut",
    leftOut.length && "ownLeftOut",
    t("ownLeftOut")(shortList(leftOut)),
  );
  sayOwn(
    "ownDoubtful",
    doubtful && "ownDoubtful",
    num(t("ownDoubtful")(doubtful)),
  );
  $("ownSave").disabled = $("ownStart").disabled = !lines.length || tooLong;
}

function clearEditor() {
  editedId = null;
  $("ownTitle").value = $("ownText").value = "";
}

function editOwnLesson({ id, title, lines }) {
  editedId = id;
  $("ownTitle").value = title;
  $("ownText").value = lines.join("\n");
  drawOwnPage();
  $("ownEditor").scrollIntoView({ block: "start" });
  $("ownText").focus();
}

function saveFromEditor() {
  const lesson = makeOwnLesson($("ownTitle").value, $("ownText").value);
  const kept = ownLessons.filter(({ id }) => ![editedId, lesson.id].includes(id));
  if (kept.length >= MOST_OWN_LESSONS) {
    sayOwn("ownStatus", "ownFull");
    return null;
  }
  if (editedId && editedId !== lesson.id) forgetProgress(editedId);
  clearEditor();
  keepOwnLessons([lesson, ...kept]);
  sayOwn("ownStatus", "ownSaved");
  return lesson;
}

async function shareOwnLesson(lesson) {
  const link = await linkToOwnLesson(lesson);
  $("ownLink").value = link;
  $("ownLinkBox").hidden = true;
  if (onTouch() && navigator.canShare?.({ url: link })) {
    try {
      await navigator.share({ title: lesson.title, url: link });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(link);
    sayOwn("ownStatus", "linkCopied");
  } catch {
    sayOwn("ownStatus", "linkReady");
    $("ownLinkBox").hidden = false;
    $("ownLink").select();
  }
}

function askToDelete(id) {
  deletingId = id;
  drawOwnList();
  const row = [...$("ownList").children].find(({ dataset }) => dataset.id === id);
  row?.querySelector("[data-first]").focus();
}

function deleteOwnLesson(id) {
  if (editedId === id) clearEditor();
  deletingId = null;
  forgetProgress(id);
  keepOwnLessons(ownLessons.filter((lesson) => lesson.id !== id));
  sayOwn("ownStatus", "ownDeleted");
  $("ownPageTitle").focus();
}

function action(key, onclick, props = {}) {
  return el(
    "button",
    { type: "button", lang: languageOf(key), onclick, ...props },
    t(key),
  );
}

function ownActions(lesson) {
  const named = (key, onclick) =>
    action(key, onclick, { "aria-label": `${t(key)}: ${lesson.title}` });
  if (deletingId === lesson.id)
    return [
      action("keepIt", () => askToDelete(null), { "data-first": true }),
      action("deleteForGood", () => deleteOwnLesson(lesson.id), {
        class: "danger",
      }),
    ];
  return [
    named("copyLink", () => shareOwnLesson(lesson)),
    named("edit", () => editOwnLesson(lesson)),
    named("delete", () => askToDelete(lesson.id)),
  ];
}

function ownRow(lesson) {
  const { id, title, lines } = lesson;
  const best = progress[id];
  const detail = [
    t("lineCount")(lines.length),
    best && `${best.wpm} WPM`,
    !best && saves[id] && t("started"),
  ];
  return el(
    "li",
    { "data-id": id },
    el(
      "button",
      { type: "button", class: "own-open", onclick: () => openLesson(id) },
      mon(title),
      el("small", {}, num(detail.filter(Boolean).join(" · "))),
    ),
    el("span", { class: "own-actions" }, ownActions(lesson)),
  );
}

function drawOwnList() {
  $("ownList").hidden = !ownLessons.length;
  $("ownList").replaceChildren(...ownLessons.map(ownRow));
}

function drawOffer() {
  $("ownOffer").hidden = !offered;
  $("ownEditor").hidden = !!offered;
  if (!offered) return;
  $("offerTitle").textContent = offered.title;
  say($("offerCount"), "lineCount", num(t("lineCount")(offered.lines.length)));
  $("offerLines").replaceChildren(...offered.lines.map(previewLine));
}

function drawOwnPage() {
  drawOffer();
  drawOwnList();
  drawPreview();
  say($("ownEditorTitle"), editedId ? "editLesson" : "newLesson");
  $("ownCancel").hidden = !editedId;
}

function acceptOffer() {
  const lesson = offered;
  offered = null;
  if (!isOwn(lesson.id)) keepOwnLessons([lesson, ...ownLessons]);
  openLesson(lesson.id);
}

async function openSharedLesson(payload) {
  let lesson = null;
  try {
    lesson = await unpackOwnLesson(payload);
  } catch {}
  if (lesson && isOwn(lesson.id)) {
    openLesson(lesson.id);
    return;
  }
  openView(OWN);
  offered = lesson;
  drawOwnPage();
  if (!lesson) sayOwn("ownStatus", "linkBroken");
}

$("ownText").oninput = drawPreview;
$("ownEditor").onsubmit = (event) => {
  event.preventDefault();
  const lesson = saveFromEditor();
  if (lesson) openLesson(lesson.id);
};
$("ownSave").onclick = saveFromEditor;
$("ownCancel").onclick = () => {
  clearEditor();
  drawOwnPage();
};
$("offerStart").onclick = acceptOffer;
$("offerDecline").onclick = () => {
  offered = null;
  drawOwnPage();
};
