const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];
const TUTOR_PICTURES = {
  light: "images/hongsa-rail.webp",
  dark: "images/hongsa-rail-dark.webp",
};
const { protocol, hostname } = window.location;
const canWorkOffline =
  "serviceWorker" in navigator &&
  window.isSecureContext &&
  protocol.startsWith("http") &&
  !LOCAL_HOSTS.includes(hostname);

function activateWhenSaved(worker) {
  const activate = () => {
    if (worker.state === "installed") worker.postMessage({ activate: true });
  };
  activate();
  worker.addEventListener("statechange", activate);
}

function picturesToSave() {
  const loaded = performance
    .getEntriesByType("resource")
    .map(({ name }) => name);
  return [...loaded, new URL(TUTOR_PICTURES[page.dataset.theme], page.baseURI).href];
}

async function workOffline() {
  const { serviceWorker } = navigator;
  const registration = await serviceWorker.register("sw.js", {
    updateViaCache: "none",
  });
  const pending = registration.installing ?? registration.waiting;
  if (pending) activateWhenSaved(pending);
  registration.addEventListener("updatefound", () =>
    activateWhenSaved(registration.installing),
  );
  const { active } = await serviceWorker.ready;
  active.postMessage({ pictures: picturesToSave() });
  for (const note of document.querySelectorAll("[data-offline-note]"))
    note.hidden = false;
}

if (canWorkOffline)
  window.addEventListener("load", () => workOffline().catch(console.warn));
