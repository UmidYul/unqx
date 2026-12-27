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

  // Register before the first render. No interception of links, forms or redirects.
  window.addEventListener("pagereveal", (event) => {
    if (!event.viewTransition) return;
    revealed = true;
    if (reduced.matches) event.viewTransition.skipTransition();
    else {
      root.setAttribute("data-motion-arrival", "");
      track(event.viewTransition, "page", returning(navigation?.activation));
    }
  });

  function content() {
    return document.querySelector(".profile-workspace-content, .admin-main-inner, main:not(.profile-workspace, .admin-main)");
  }

  function enter(node, back, first = false) {
    if (!node?.animate || reduced.matches || document.hidden) return;
    fallback?.cancel();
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
      if (!revealed && !document.querySelector(".unqx-site-loader, #card-view-root.animate-card-enter")) {
        enter(content(), returning(navigation?.activation), !document.referrer);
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
    if (event.persisted && !revealed) enter(content(), true);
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
