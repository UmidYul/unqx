(() => {
  "use strict";

  const root = document.documentElement;
  const shownKey = "unqx-site-loader-shown";

  const revealPage = () => {
    root.classList.remove("unqx-site-loading");
  };

  const wasShown = () => {
    try {
      if (window.sessionStorage.getItem(shownKey) === "1") return true;
      window.sessionStorage.setItem(shownKey, "1");
    } catch {
      // The loader remains available when session storage is unavailable.
    }
    return false;
  };

  const mount = () => {
    if (wasShown()) {
      revealPage();
      return;
    }

    const loader = document.createElement("div");
    loader.className = "unqx-site-loader";
    loader.setAttribute("role", "status");
    loader.setAttribute("aria-label", "Загрузка страницы");

    const video = document.createElement("video");
    video.className = "unqx-site-loader__video";
    video.src = "/brand/unqx-logo-loader.webm";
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

    fallbackTimer = window.setTimeout(finish, 8000);
    window.requestAnimationFrame(() => loader.classList.add("is-visible"));
  };

  if (document.body) {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  }
})();
