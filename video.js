function videoError(source, retry) {
  return el("div", { class: "video-error" },
    el("p", { role: "alert" }, "The video couldn’t play on this page."),
    el("a", { class: "button primary", href: source }, "Open video directly"),
    el("button", { class: "button", type: "button", onclick: retry }, "Try again"),
  );
}

function prepareVideo(video, source, showError) {
  const url = new URL(source, document.baseURI);
  const controller = new AbortController();
  const { signal } = controller;
  let loading = false;
  let localSource;

  function dispose() {
    if (signal.aborted) return;
    controller.abort();
    video.onerror = video.onloadedmetadata = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (localSource) URL.revokeObjectURL(localSource);
  }

  function failed() {
    if (signal.aborted) return;
    dispose();
    showError(url.href);
  }

  function play() {
    const current = video.src;
    video.play().catch((error) => {
      if (signal.aborted || current !== video.src) return;
      if (error.name !== "NotAllowedError" && error.name !== "AbortError") recover();
    });
  }

  async function recover() {
    if (signal.aborted || loading) return;
    if (localSource || !/^https?:$/.test(url.protocol) || url.origin !== location.origin)
      return failed();

    loading = true;
    const position = video.currentTime;
    try {
      const response = await fetch(url, { signal, cache: "no-store" });
      if (response.status !== 200) return failed();
      const file = await response.blob();
      if (signal.aborted) return;
      if (!file.size || file.type.startsWith("text/")) return failed();
      const mp4 = url.pathname.endsWith(".mp4") && file.type !== "video/mp4";
      localSource = URL.createObjectURL(mp4 ? file.slice(0, file.size, "video/mp4") : file);
      if (position > 0) {
        video.onloadedmetadata = () => {
          video.onloadedmetadata = null;
          video.currentTime = position;
        };
      }
      video.src = localSource;
      video.load();
      play();
    } catch {
      failed();
    } finally {
      loading = false;
    }
  }

  video.onerror = recover;
  video.src = url.href;
  return { play, dispose };
}
