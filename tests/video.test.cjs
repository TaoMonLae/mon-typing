const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");
const { setImmediate } = require("node:timers/promises");

const source = readFileSync(join(__dirname, "..", "video.js"), "utf8");
const origin = "https://montypingtutor.com";
const movie = () => new Response(new Uint8Array([1, 2, 3]), {
  headers: { "Content-Type": "video/mp4" },
});

function player(t, respond = movie) {
  const fetch = t.mock.fn(respond);
  const error = t.mock.fn();
  const video = {
    currentTime: 0,
    play: t.mock.fn(async () => {}),
    pause() {},
    load() { this.currentTime = 0; },
    removeAttribute(name) { delete this[name]; },
  };
  const prepare = runInNewContext(source + "\nprepareVideo", {
    URL, AbortController, fetch, location: { origin }, document: { baseURI: origin + "/" },
  });
  const open = (file) => prepare(video, "media/" + file, error);
  const playback = open("introduction.mp4");
  t.after(playback.dispose);
  return { video, fetch, error, open, playback };
}

test("normal playback, autoplay denial and cancellation never download the full file", async (t) => {
  const { video, fetch, error, playback } = player(t);
  assert.equal(video.src, origin + "/media/introduction.mp4");
  assert.equal(video.play.mock.callCount(), 0);
  playback.play();
  for (const name of ["NotAllowedError", "AbortError"]) {
    video.play.mock.mockImplementationOnce(async () => { throw new DOMException("", name); });
    playback.play();
  }
  await setImmediate();
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(error.mock.callCount(), 0);
});

test("a failed stream recovers once, resumes and releases its temporary URL", async (t) => {
  const { video, fetch, error, playback } = player(t);
  video.currentTime = 18;
  await Promise.all([video.onerror(), video.onerror()]);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[0].href, origin + "/media/introduction.mp4");
  assert.equal(video.play.mock.callCount(), 1);
  const local = video.src;
  assert.match(local, /^blob:/);
  video.onloadedmetadata();
  assert.equal(video.currentTime, 18);
  assert.equal(error.mock.callCount(), 0);
  playback.dispose();
  await assert.rejects(globalThis.fetch(local));
});

test("switching to Mon A1 cancels pending Mon Anonta recovery", async (t) => {
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const { video, fetch, error, open, playback } = player(t, () => pending);
  const recovered = video.onerror();
  playback.dispose();
  const next = open("introduction-a1.mp4");
  t.after(next.dispose);
  assert.ok(fetch.mock.calls[0].arguments[1].signal.aborted);
  finish(movie());
  await recovered;
  assert.equal(video.src, origin + "/media/introduction-a1.mp4");
  assert.equal(video.play.mock.callCount(), 0);
  assert.equal(error.mock.callCount(), 0);
});

test("a bad download or unplayable blob offers retry without a request loop", async (t) => {
  for (const respond of [
    () => new Response(null, { status: 503 }),
    () => new Response("Partial", { status: 206 }),
    () => new Response("Not a movie"),
    () => new Response(null),
    movie,
  ]) {
    const { video, error, fetch } = player(t, respond);
    await video.onerror();
    if (respond === movie) await video.onerror();
    assert.equal(error.mock.callCount(), 1);
    assert.equal(error.mock.calls[0].arguments[0], origin + "/media/introduction.mp4");
    assert.equal(fetch.mock.callCount(), 1);
  }
});

test("Mon A1 recovery links to the original MP4 even after a blob fails", async (t) => {
  const { video, error, open, playback } = player(t);
  playback.dispose();
  const next = open("introduction-a1.mp4");
  t.after(next.dispose);
  await video.onerror();
  assert.match(video.src, /^blob:/);
  await video.onerror();
  const direct = error.mock.calls[0].arguments[0];
  assert.equal(direct, origin + "/media/introduction-a1.mp4");
  const retry = t.mock.fn();
  const render = runInNewContext(source + "\nvideoError", {
    el: (tag, props, ...children) => ({ tag, props, children }),
  });
  const { children } = render(direct, retry);
  assert.equal(children.find((node) => node.tag === "a").props.href, direct);
  children.find((node) => node.tag === "button").props.onclick();
  assert.equal(retry.mock.callCount(), 1);
});
