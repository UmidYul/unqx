(() => {
  "use strict";
  if (window.top !== window) return;
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const navigation = window.navigation;
  let active;
  let pending;
  let fallback;
  let revealed = false;

  function returning(activation) {
    if (activation?.navigationType === "traverse" && activation.from && activation.entry) {
      return activation.entry.index < activation.from.index;
    }
    const source = activation?.from?.url || document.referrer;
    if (!source) return false;
    const from = new URL(source);
    return from.origin === location.origin &&
      ((location.pathname === "/" && from.pathname !== "/") ||
       (from.pathname !== location.pathname && from.pathname.startsWith(location.pathname + "/")));
  }

  function stop() {
    fallback?.cancel();
    active?.skipTransition();
    // Another tap may arrive before the browser takes its first snapshot.
    // Commit the previous action exactly once, even when its animation is skipped.
    pending?.();
  }

  function track(transition, scope, back) {
    active = transition;
    root.dataset.motionScope = scope;
    root.dataset.motionDirection = back ? "back" : "forward";
    const clear = () => {
      if (active !== transition) return;
      active = null;
      delete root.dataset.motionScope;
      delete root.dataset.motionDirection;
      document.querySelector("[data-motion-panel]")?.removeAttribute("data-motion-panel");
    };
    transition.finished.then(clear, clear);
  }

  // Keep viewport coordinates across a same-tab document navigation, even after scrolling.
  let openedFromHome;
  const returnKey = "unqx:profile-return";
  const originKey = "unqx:home-tap";
  window.addEventListener("click", event => {
    if (reduced.matches || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target.closest?.('[data-page="public-home"] a[href]');
    if (!link || link.origin !== location.origin || (link.target && link.target !== "_self") ||
        link.hasAttribute("download") || link.pathname === location.pathname) return;
    const box = link.getBoundingClientRect();
    const x = event.detail ? event.clientX : box.left + box.width / 2;
    const y = event.detail ? event.clientY : box.top + box.height / 2;
    try {
      sessionStorage.setItem(originKey, JSON.stringify({ path: link.pathname, x, y, scroll: scrollY, time: Date.now() }));
    } catch { /* Storage is optional. */ }
  });

  function profileOrigin() {
    if (reduced.matches || !document.getElementById("card-view-root")) return false;
    try {
      const tap = JSON.parse(sessionStorage.getItem(originKey));
      sessionStorage.removeItem(originKey);
      if (!tap || tap.path !== location.pathname || Date.now() - tap.time > 12000 ||
          !Number.isFinite(tap.x) || !Number.isFinite(tap.y) ||
          performance.getEntriesByType("navigation")[0]?.type !== "navigate") return false;
      openedFromHome = tap;
      return setProfileOrigin(tap);
    } catch { return false; }
  }

  function setProfileOrigin({ x, y }) {
    x = Math.min(innerWidth, Math.max(0, x));
    y = Math.min(innerHeight, Math.max(0, y));
    root.style.setProperty("--profile-origin", x + "px " + y + "px");
    return true;
  }

  window.addEventListener("pagehide", () => {
    if (!document.getElementById("card-view-root")) return;
    try {
      sessionStorage.setItem(returnKey, JSON.stringify({
        ...openedFromHome, path: location.pathname, time: Date.now(),
      }));
    } catch { /* Keep normal browser navigation. */ }
  });

  function profileReturn() {
    if (location.pathname !== "/" || reduced.matches) return false;
    try {
      const tap = JSON.parse(sessionStorage.getItem(returnKey));
      sessionStorage.removeItem(returnKey);
      const source = navigation?.activation?.from?.url || document.referrer;
      if (!tap || Date.now() - tap.time > 12000 || (source && new URL(source).pathname !== tap.path)) return false;
      if (Number.isFinite(tap.scroll) && !location.hash) scrollTo({ top: tap.scroll, behavior: "instant" });
      // Reveal the restored viewport before its snapshot, without replaying
      // the home page's scroll-in animation behind the profile.
      root.setAttribute("data-profile-restored", "");
      for (const section of document.querySelectorAll("[data-observe-reveal]")) {
        const box = section.getBoundingClientRect();
        if (box.bottom > 0 && box.top < innerHeight) section.classList.add("is-visible");
      }
      requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-profile-restored")));
      return setProfileOrigin(Number.isFinite(tap.x) && Number.isFinite(tap.y)
        ? tap : { x: innerWidth / 2, y: innerHeight / 2 });
    } catch { return false; }
  }

  // Register before the first render. No interception of links, forms or redirects.
  window.addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) return;
    revealed = true;
    if (reduced.matches) event.viewTransition.skipTransition();
    else {
      root.setAttribute("data-motion-arrival", "");
      const back = returning(navigation?.activation);
      const closing = profileReturn();
      const scope = closing ? "profile-return" : !back && profileOrigin() ? "profile" : "page";
      track(event.viewTransition, scope, back || closing);
    }
  });

  function content() {
    return document.querySelector(".profile-workspace-content, .admin-main-inner, main:not(.profile-workspace, .admin-main)");
  }

  function enter(node, back, first = false, homeReturn = false) {
    if (!node?.animate || reduced.matches || document.hidden) return;
    fallback?.cancel();
    if (homeReturn) {
      fallback = node.animate([{ opacity: .45 }, { opacity: 1 }], {
        duration: 540, easing: "cubic-bezier(.22,.68,.22,1)",
      });
      return;
    }
    const offset = first ? "0 9px" : (back ? "-20px 0" : "20px 0");
    // Keep fixed children anchored to the viewport on pages with an embedded header.
    const start = node.querySelector(".site-header, .public-mobile-bar") ? { opacity: 0.55 }
      : { opacity: 0.42, translate: offset };
    fallback = node.animate([start, { opacity: 1, translate: "none" }], {
      duration: first ? 270 : 210, easing: "cubic-bezier(.22,.8,.28,1)",
    });
  }

  window.addEventListener("DOMContentLoaded", () => {
    requestAnimationFrame(() => {
      if (!revealed && profileOrigin()) {
        root.setAttribute("data-motion-arrival", "");
        const main = content();
        main?.classList.add("unqx-profile-reveal");
        main?.addEventListener("animationend", event => {
          if (event.target === main) main.classList.remove("unqx-profile-reveal");
        });
        return;
      }
      if (revealed) return;
      const closing = profileReturn();
      if (closing || !document.querySelector(".unqx-site-loader, #card-view-root.animate-card-enter")) {
        enter(content(), returning(navigation?.activation), !document.referrer, closing);
      }
    });
  }, { once: true });

  if (!("CSSViewTransitionRule" in window)) {
    // Let the old page recede while the next document loads. Never delay navigation
    // or leave a page hidden if a link opens a download or the request is cancelled.
    window.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
          event.altKey || event.shiftKey || reduced.matches) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self") ||
          link.origin !== location.origin || (link.pathname === location.pathname && link.search === location.search)) return;
      const node = content();
      if (!node?.animate) return;
      fallback?.cancel();
      fallback = node.animate([{ opacity: 1 }, { opacity: 0.72, offset: 0.48 }, { opacity: 1 }], 360);
    });
  }

  window.addEventListener("pagehide", () => { revealed = false; stop(); });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && !revealed) enter(content(), true, false, profileReturn());
  });
  reduced.addEventListener("change", () => { if (reduced.matches) stop(); });

  // A panel can be replaced entirely, so resolve it on both sides of the update.
  function change(update, { back = false, panel } = {}) {
    stop();
    const target = () => panel ? document.querySelector(panel) : content();
    if (reduced.matches || document.hidden || !document.startViewTransition || (panel && !target())) {
      update();
      enter(target(), back);
      return;
    }
    const mark = () => target()?.setAttribute("data-motion-panel", "");
    const unmark = () => document.querySelector("[data-motion-panel]")?.removeAttribute("data-motion-panel");
    unmark();
    if (panel) mark();
    const apply = () => {
      if (pending !== apply) return;
      pending = null;
      if (panel) unmark();
      update();
      if (panel) mark();
    };
    pending = apply;
    const transition = document.startViewTransition(apply);
    track(transition, panel ? "panel" : "screen", back);
    return transition.updateCallbackDone;
  }

  function switchPanel(attribute, next, render) {
    const name = "data-" + attribute;
    const panels = Array.from(document.querySelectorAll("[" + name + "]"));
    const current = panels.findIndex(panel => !panel.hidden && !panel.classList.contains("hidden"));
    const index = panels.findIndex(panel => panel.getAttribute(name) === next);
    if (index === current && !pending) return;
    return change(render, { panel: "[" + name + "]:not(.hidden, [hidden])", back: index < current });
  }

  window.UNQMotion = { change, switchPanel };
})();
