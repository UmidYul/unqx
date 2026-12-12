(() => {
  "use strict";

  const root = document.documentElement;
  const shownKey = "unqx-site-loader-last-shown-at";
  const replayIntervalMs = 60 * 60 * 1000;

  const revealPage = () => {
    root.classList.remove("unqx-site-loading");
  };

  const wasShownRecently = () => {
    try {
      const now = Date.now();
      const lastShownAt = Number(window.localStorage.getItem(shownKey) || 0);
      if (Number.isFinite(lastShownAt) && now - lastShownAt < replayIntervalMs) return true;
      window.localStorage.setItem(shownKey, String(now));
    } catch {
      // The loader remains available when local storage is unavailable.
    }
    return false;
  };

  const mount = () => {
    if (!root.classList.contains("unqx-site-loading") || wasShownRecently()) {
      revealPage();
      return;
    }

    const loader = document.createElement("div");
    loader.className = "unqx-site-loader";
    loader.setAttribute("role", "status");
    loader.setAttribute("aria-label", "Загрузка страницы");

    const video = document.createElement("video");
    video.className = "unqx-site-loader__video";
    video.src = "/brand/unqx-logo-loader.mp4";
    video.autoplay = true;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.setAttribute("aria-hidden", "true");

    loader.append(video);
    document.body.prepend(loader);

    let completed = false;
    let fallbackTimer = 0;

    const finish = () => {
      if (completed) return;
      completed = true;
      window.clearTimeout(fallbackTimer);
      loader.classList.add("is-leaving");
      revealPage();
      window.setTimeout(() => loader.remove(), 260);
    };

    video.addEventListener("ended", finish, { once: true });
    video.addEventListener("error", finish, { once: true });
    video.addEventListener("loadeddata", () => {
      video.play().catch(finish);
    }, { once: true });

    // The normal path is always the full video; this only prevents a stuck screen if media cannot play.
    fallbackTimer = window.setTimeout(finish, 12000);
    window.requestAnimationFrame(() => loader.classList.add("is-visible"));
  };

  if (document.body) {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  }
})();
