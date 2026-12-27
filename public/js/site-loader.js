(() => {
  "use strict";

  const root = document.documentElement;
  const shownKey = "unqx-site-loader-last-shown-at";
  const replayIntervalMs = 60 * 60 * 1000;
  const introDurationMs = 2025;
  const fadeDurationMs = 220;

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
      // The loader remains available when session storage is unavailable.
    }
    return false;
  };

  const mount = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || wasShownRecently()) {
      revealPage();
      return;
    }

    const loader = document.createElement("div");
    loader.className = "unqx-site-loader";
    loader.style.setProperty("--unqx-loader-fade", `${fadeDurationMs}ms`);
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

    const credit = document.createElement("p");
    credit.className = "unqx-site-loader__credit";
    credit.setAttribute("aria-hidden", "true");
    const author = document.createElement("strong");
    author.textContent = "scxr";
    credit.append("powered by ", author);
    loader.append(video, credit);
    document.body.prepend(loader);

    const viewport = window.visualViewport;
    const positionCredit = () => {
      const viewportBottom = viewport.offsetTop + viewport.height;
      const gap = Math.max(0, Math.ceil(loader.getBoundingClientRect().bottom - viewportBottom));
      loader.style.setProperty("--unqx-loader-viewport-gap", `${gap}px`);
    };
    if (viewport) {
      positionCredit();
      viewport.addEventListener("resize", positionCredit);
      viewport.addEventListener("scroll", positionCredit);
    }

    let creditFrame;
    const revealCredit = () => {
      creditFrame = undefined;
      if (video.currentTime >= 0.56) {
        loader.classList.add("has-credit");
        video.removeEventListener("timeupdate", revealCredit);
      } else if (video.requestVideoFrameCallback) {
        creditFrame = video.requestVideoFrameCallback(revealCredit);
      }
    };
    if (video.requestVideoFrameCallback) revealCredit();
    else video.addEventListener("timeupdate", revealCredit);

    let completed = false;
    let fadeTimer = 0;
    let playbackEnded = false;
    let cleanupTimer = 0;

    const finish = () => {
      if (completed) return;
      completed = true;
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(fadeTimer);
      viewport?.removeEventListener("resize", positionCredit);
      viewport?.removeEventListener("scroll", positionCredit);
      video.removeEventListener("timeupdate", revealCredit);
      if (creditFrame !== undefined) video.cancelVideoFrameCallback(creditFrame);
      loader.classList.add("is-leaving");
      revealPage();
      window.setTimeout(() => {
        // WebKit can deliver the last frame shortly after the fade. The page
        // is already interactive, so allow playback to finish without blocking it.
        if (playbackEnded || video.error || !video.currentTime) return loader.remove();
        loader.setAttribute("aria-hidden", "true");
        cleanupTimer = window.setTimeout(() => loader.remove(), introDurationMs);
      }, fadeDurationMs + 40);
    };

    video.addEventListener("ended", () => {
      playbackEnded = true;
      finish();
      if (cleanupTimer) {
        window.clearTimeout(cleanupTimer);
        loader.remove();
      }
    }, { once: true });
    video.addEventListener("error", finish, { once: true });
    video.addEventListener("loadeddata", () => {
      if (completed) return;
      video.playbackRate = video.duration * 1000 / introDurationMs;
      video.play().catch(finish);
    }, { once: true });

    // Include the fade in the animation and cap the wait if playback starts late or stalls.
    const fallbackTimer = window.setTimeout(finish, introDurationMs);
    video.addEventListener("playing", () => {
      if (completed) return;
      fadeTimer = window.setTimeout(finish, introDurationMs - fadeDurationMs);
    }, { once: true });
    window.requestAnimationFrame(() => loader.classList.add("is-visible"));
  };

  if (document.body) {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  }
})();
