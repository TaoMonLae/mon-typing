const OWN_ID = /^own-[0-9a-z]{1,12}$/;
const LONGEST_OWN_TEXT = 4000;
const LONGEST_OWN_TITLE = 60;
const TITLE_FROM_TEXT = 24;
const MOST_OWN_LESSONS = 100;
const LARGEST_SHARED_LESSON = 60_000;
const SHARE_MARK = "own=";
const PACKED = "z";
const PLAIN = "t";

function fingerprintOf(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const glyph of text) {
    const code = glyph.codePointAt(0);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a ^= b >>> 15;
  b ^= a >>> 13;
  return ((b >>> 0) * 2 ** 20 + ((a >>> 0) % 2 ** 20)).toString(36);
}

const lengthOf = (lines) => lines.join("\n").length;

function titleFor(title, lines) {
  const given = title.replace(/\s+/g, " ").trim().slice(0, LONGEST_OWN_TITLE);
  if (given) return given.replaceAll("\u1004", "ၚ");
  const [first] = lines;
  if (first.length <= TITLE_FROM_TEXT) return first;
  let start = "";
  for (const cluster of clusters(first)) {
    if (start.length + cluster.length > TITLE_FROM_TEXT) break;
    start += cluster;
  }
  return `${start.trim()}…`;
}

function makeOwnLesson(title, text) {
  const { lines } = prepareText(text);
  if (!lines.length || lengthOf(lines) > LONGEST_OWN_TEXT) return null;
  return {
    id: `own-${fingerprintOf(lines.join("\n"))}`,
    title: titleFor(title, lines),
    lines,
  };
}

function usableOwnLesson(entry) {
  const { title, lines } = recordOf(entry);
  const usable =
    typeof title === "string" &&
    Array.isArray(lines) &&
    lines.every((line) => typeof line === "string") &&
    lengthOf(lines) <= LONGEST_OWN_TEXT;
  return usable ? makeOwnLesson(title, lines.join("\n")) : null;
}

function mergeOwnLessons(here, added) {
  const merged = new Map(here.map((lesson) => [lesson.id, lesson]));
  for (const entry of listOf(added)) {
    const lesson = usableOwnLesson(entry);
    if (lesson && !merged.has(lesson.id) && merged.size < MOST_OWN_LESSONS)
      merged.set(lesson.id, lesson);
  }
  return [...merged.values()];
}

function registerOwnLessons(own) {
  for (const id of Object.keys(lessons)) if (isOwn(id)) delete lessons[id];
  for (const { id, title, lines } of own)
    lessons[id] = { stage: OWN, title, lines };
}

const toBase64Url = (bytes) =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
const fromBase64Url = (text) =>
  Uint8Array.from(
    atob(text.replaceAll("-", "+").replaceAll("_", "/")),
    (glyph) => glyph.charCodeAt(0),
  );

async function readLimited(stream) {
  const reader = stream.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return new Blob(parts).text();
    size += value.length;
    if (size > LARGEST_SHARED_LESSON) {
      await reader.cancel();
      throw new Error("The shared lesson is too large");
    }
    parts.push(value);
  }
}

const through = (bytes, transform) =>
  new Blob([bytes]).stream().pipeThrough(transform);

async function packOwnLesson({ title, lines }) {
  const bytes = new TextEncoder().encode(
    JSON.stringify([title, lines.join("\n")]),
  );
  if (!window.CompressionStream) return PLAIN + toBase64Url(bytes);
  const packed = through(bytes, new CompressionStream("deflate-raw"));
  return (
    PACKED +
    toBase64Url(new Uint8Array(await new Response(packed).arrayBuffer()))
  );
}

async function unpackOwnLesson(payload) {
  const bytes = fromBase64Url(payload.slice(1));
  const stream =
    payload[0] === PACKED
      ? through(bytes, new DecompressionStream("deflate-raw"))
      : new Blob([bytes]).stream();
  const [title, text] = JSON.parse(await readLimited(stream));
  const lesson = usableOwnLesson({ title, lines: [text] });
  if (!lesson) throw new Error("The shared lesson is not usable");
  return lesson;
}

async function linkToOwnLesson(lesson) {
  const [address] = window.location.href.split("#");
  return `${address}#${SHARE_MARK}${await packOwnLesson(lesson)}`;
}
