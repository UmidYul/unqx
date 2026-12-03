(() => {
  "use strict";

  const lastShownKey = "unqx-site-loader-last-shown-at";
  const replayIntervalMs = 60 * 60 * 1000;

  function playBrandIntro() {
    const connection = navigator.connection;
    if (document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches ||
        connection?.saveData || (connection?.effectiveType && connection.effectiveType !== "4g")) return;

    try {
      const now = Date.now();
      const lastShown = Number(localStorage.getItem(lastShownKey));
      if (now - lastShown < replayIntervalMs) return;
      localStorage.setItem(lastShownKey, String(now));
    } catch {
      return;
    }

    const video = document.createElement("video");
    video.className = "unqx-brand-intro";
    video.src = "/brand/unqx-logo-loader.mp4";
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("aria-hidden", "true");
    const timeout = window.setTimeout(finish, 8000);

    function finish() {
      window.clearTimeout(timeout);
      video.classList.remove("is-visible");
      window.setTimeout(() => video.remove(), 240);
    }

    video.addEventListener("playing", () => video.classList.add("is-visible"), { once: true });
    video.addEventListener("ended", finish, { once: true });
    video.addEventListener("error", finish, { once: true });
    document.body.append(video);
    video.play().catch(finish);
  }

  function scheduleIntro() {
    window.setTimeout(() => {
      if (window.requestIdleCallback) window.requestIdleCallback(playBrandIntro);
      else playBrandIntro();
    }, 1200);
  }

  if (document.readyState === "complete") scheduleIntro();
  else window.addEventListener("load", scheduleIntro, { once: true });
})();
