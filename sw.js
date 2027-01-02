const BUILD = {"core":"7617a9edec26","pictures":"a7bcfb5979cd","files":["about.html","app.js","app.webmanifest","backup.js","board.js","celebration.css","celebration.js","certificate-page.js","certificate-sheet.js","certificate.css","certificates.js","computer.js","course.js","dates.js","dom.js","download-page.js","download.css","download.html","games-page.js","games.css","games.js","goals.js","index.html","install-motion.js","key-stats.js","keyboard.js","keymaps.js","keys-page.js","labels.js","landing.js","lessons.js","mon-text.js","new-year-scene.js","new-year.css","new-year.html","new-year.js","offline.js","own-lessons.js","own-page.js","phone-keyboard.css","phone-keys.js","practice.css","practice.html","privacy.html","privacy.js","progress-file.js","release.js","scroll.js","site.css","sounds.js","stone.js","store.js","styles.css","terms.html","text.js","theme.js","timed-test.js","tutorials.css","tutorials.html","tutorials.js","typing-guide.js","video.js","visit-source.js","word-parts.js","fonts/MyanSans-Regular.woff2","fonts/NotoSansMyanmar.woff2","images/favicon.png"]};

const NAME = "mon-typing";
const CORE = `${NAME}-core-${BUILD.core}`;
const PICTURES = `${NAME}-pictures-${BUILD.pictures}`;
const SCOPE = new URL(self.registration.scope);
const PICTURE_FOLDER = new URL("images/", SCOPE).href;
const addressOf = (file) => new URL(file, SCOPE).href;
const TUTORIALS_FILE = "tutorials/content.js";

function withoutRedirect(response) {
  if (!response.redirected) return response;
  const { body, status, statusText, headers } = response;
  return new Response(body, { status, statusText, headers });
}

async function save(cache, address, options) {
  const response = await fetch(address, options);
  if (!response.ok) throw new Error(`${response.status} ${address}`);
  await cache.put(address, withoutRedirect(response));
}

async function saveCore() {
  const cache = await caches.open(CORE);
  await Promise.all(
    [...BUILD.files, TUTORIALS_FILE].map((file) =>
      save(cache, addressOf(file), { cache: "no-cache" }),
    ),
  );
}

async function savePictures(addresses) {
  const cache = await caches.open(PICTURES);
  await Promise.allSettled(
    addresses
      .filter((address) => address.startsWith(PICTURE_FOLDER))
      .map(async (address) => {
        if (!(await cache.match(address))) await save(cache, address);
      }),
  );
}

async function deleteOldCopies() {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(NAME) && ![CORE, PICTURES].includes(name))
      .map((name) => caches.delete(name)),
  );
}

const blankPicture = () =>
  new Response('<svg xmlns="http://www.w3.org/2000/svg"/>', {
    headers: { "Content-Type": "image/svg+xml" },
  });

function coreFileAt({ pathname }) {
  const path = pathname.slice(SCOPE.pathname.length) || "index.html";
  return [path, `${path}.html`].find((file) => BUILD.files.includes(file));
}

async function answerFromCore(file, request) {
  const cache = await caches.open(CORE);
  return (await cache.match(addressOf(file))) ?? fetch(request);
}

async function latestTutorials() {
  const cache = await caches.open(CORE);
  const address = addressOf(TUTORIALS_FILE);
  try {
    await save(cache, address, { cache: "no-cache" });
  } catch (error) {
    const previous = await cache.match(address);
    if (previous) return previous;
    throw error;
  }
  return cache.match(address);
}

async function answerWithPicture(request) {
  const cache = await caches.open(PICTURES);
  const saved = await cache.match(request);
  if (saved) return saved;
  try {
    const response = await fetch(request);
    if (response.status === 200) await cache.put(request, response.clone());
    return response;
  } catch {
    return blankPicture();
  }
}

self.addEventListener("install", (event) => event.waitUntil(saveCore()));
self.addEventListener("activate", (event) =>
  event.waitUntil(deleteOldCopies().then(() => self.clients.claim())),
);
self.addEventListener("message", (event) => {
  if (event.data.activate) self.skipWaiting();
  if (event.data.pictures) event.waitUntil(savePictures(event.data.pictures));
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || !url.href.startsWith(SCOPE.href)) return;
  const file = coreFileAt(url);
  if (url.href === addressOf(TUTORIALS_FILE)) event.respondWith(latestTutorials());
  else if (file) event.respondWith(answerFromCore(file, request));
  else if (url.href.startsWith(PICTURE_FOLDER))
    event.respondWith(answerWithPicture(request));
});
