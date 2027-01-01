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

  // Read the same millisecond token as the CSS transition on the followers dialog.
  function timing() {
    const styles = getComputedStyle(root);
    return {
      duration: parseFloat(styles.getPropertyValue("--unqx-motion-screen")) || 270,
      easing: styles.getPropertyValue("--unqx-motion-ease").trim() || "cubic-bezier(.22,.8,.28,1)",
    };
  }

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
  let profileEntry;
  const returnKey = "unqx:profile-return";
  const originKey = "unqx:profile-tap";
  const listKey = () => location.pathname === "/" ? "/" : location.pathname + location.search;
  window.addEventListener("click", event => {
    if (reduced.matches || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target.closest?.(':is([data-page="public-home"], .leaderboard-page-shell) a[href]');
    if (!link || link.origin !== location.origin || (link.target && link.target !== "_self") ||
        link.hasAttribute("download") || link.pathname === location.pathname) return;
    const box = link.getBoundingClientRect();
    const x = event.detail ? event.clientX : box.left + box.width / 2;
    const y = event.detail ? event.clientY : box.top + box.height / 2;
    const section = link.closest("[data-observe-reveal][id]");
    try {
      sessionStorage.setItem(originKey, JSON.stringify({
        path: link.pathname, x, y, scroll: scrollY, time: Date.now(),
        from: listKey(),
        section: section?.id, top: section?.getBoundingClientRect().top,
      }));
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
      profileEntry = tap;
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
        ...profileEntry, path: location.pathname, time: Date.now(),
      }));
    } catch { /* Keep normal browser navigation. */ }
  });

  function restoreListPosition(tap, transition) {
    if (!Number.isFinite(tap.scroll) || location.hash) return;
    const section = tap.section && document.getElementById(tap.section);
    // WebKit can restore its own history position after the initial snapshot.
    // Also compensate for live counters loading above the home feed.
    if (section) section.classList.add("is-visible");
    function align() {
      const delta = section && Number.isFinite(tap.top)
        ? section.getBoundingClientRect().top - tap.top
        : tap.scroll - scrollY;
      if (Math.abs(delta) >= 1) scrollTo({ top: scrollY + delta, behavior: "instant" });
    }
    align();
    const observer = section && window.ResizeObserver ? new ResizeObserver(align) : null;
    observer?.observe(document.body);
    const inputs = new AbortController();
    const stopTracking = () => {
      observer?.disconnect();
      inputs.abort();
      clearTimeout(timer);
    };
    const timer = setTimeout(stopTracking, 1200);
    transition?.finished.then(() => {
      if (!inputs.signal.aborted) align();
    }, stopTracking);
    for (const type of ["pointerdown", "wheel", "keydown", "pagehide"]) {
      window.addEventListener(type, stopTracking, { signal: inputs.signal, passive: true });
    }
  }

  function profileReturn(restored = false, transition) {
    const home = location.pathname === "/";
    if (reduced.matches || (!home && document.body?.dataset.page !== "leaderboard")) return false;
    try {
      const tap = JSON.parse(sessionStorage.getItem(returnKey));
      sessionStorage.removeItem(returnKey);
      // A cached document's referrer belongs to its first visit, not this traversal.
      const source = navigation?.activation?.from?.url || (!restored && document.referrer);
      if (!tap || Date.now() - tap.time > 12000 || (source && new URL(source).pathname !== tap.path)) return false;
      // Never transfer a ranking's scroll offset to home or a different set of filters.
      const sameList = tap.from === listKey();
      if (!home && !sameList) return false;
      // Reveal the restored viewport before its snapshot, without replaying
      // the home page's scroll-in animation behind the profile.
      root.setAttribute("data-profile-restored", "");
      if (sameList) restoreListPosition(tap, transition);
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
      const closing = profileReturn(navigation?.activation?.navigationType === "traverse", event.viewTransition);
      const scope = closing ? "profile-return" : !back && profileOrigin() ? "profile" : "page";
      track(event.viewTransition, scope, back || closing);
    }
  });

  function content() {
    return document.querySelector(".profile-workspace-content, .admin-main-inner, main:not(.profile-workspace, .admin-main)");
  }

  function enter(node, back, first = false, listReturn = false) {
    if (!node?.animate || reduced.matches || document.hidden) return;
    fallback?.cancel();
    if (listReturn) {
      fallback = node.animate([{ opacity: .45 }, { opacity: 1 }], timing());
      return;
    }
    const offset = first ? "0 9px" : (back ? "-20px 0" : "20px 0");
    // Keep fixed children anchored to the viewport on pages with an embedded header.
    const start = node.querySelector(".site-header, .public-mobile-bar") ? { opacity: 0.55 }
      : { opacity: 0.42, translate: offset };
    fallback = node.animate([start, { opacity: 1, translate: "none" }], timing());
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
      if (closing || !document.querySelector(".animate-card-enter")) {
        root.setAttribute("data-motion-arrival", "");
        enter(content(), returning(navigation?.activation), !document.referrer, closing);
      }
    });
  }, { once: true });

  window.addEventListener("pagehide", () => { revealed = false; stop(); });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && !revealed) enter(content(), true, false, profileReturn(true));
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

  const reactions = {
    heart: [
      { scale: "1" }, { scale: ".8", offset: .16 },
      { scale: "1.34", offset: .45 }, { scale: ".96", offset: .78 }, { scale: "1" },
    ],
    unlike: [
      { scale: "1", opacity: 1 }, { scale: ".67", opacity: .52, offset: .32 },
      { scale: "1.06", opacity: 1, offset: .76 }, { scale: "1", opacity: 1 },
    ],
    count: [
      { opacity: 0, translate: "0 5px", scale: ".78" },
      { opacity: 1, translate: "0 -1px", scale: "1.1", offset: .65 },
      { opacity: 1, translate: "none", scale: "1" },
    ],
    comment: [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "none" }],
  };

  function react(node, kind) {
    if (!node?.animate || reduced.matches || document.hidden) return;
    const pulse = kind === "heart" || kind === "unlike";
    for (const animation of node.getAnimations()) {
      if (animation.id === "post-" + kind || (pulse && ["post-heart", "post-unlike"].includes(animation.id))) animation.cancel();
    }
    return node.animate(reactions[kind], {
      id: "post-" + kind,
      duration: kind === "heart" ? 410 : 300,
      easing: pulse ? "ease-in-out" : "cubic-bezier(.22,.76,.3,1)",
    });
  }

  window.UNQMotion = { change, switchPanel, timing, react };
})();
