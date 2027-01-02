(() => {
  const root = document.documentElement;
  const key = "unqx-site-appearance";
  const modes = new Set(["system", "light", "dark"]);
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const mobile = themeColor?.dataset.mobileDark && window.matchMedia("(max-width: 767px)");
  const narrow = window.matchMedia("(max-width: 850px)");
  let orderModal;
  let choice = "system";
  let fadeTimer;

  try {
    const saved = window.localStorage.getItem(key);
    if (modes.has(saved)) choice = saved;
  } catch {
    // The current page can still switch when browser storage is unavailable.
  }

  function syncBrowserColor() {
    if (!themeColor) return;
    const dark = root.dataset.siteAppearance === "dark";
    const darkSurface = mobile?.matches ? themeColor.dataset.mobileDark : "#101010";
    let color = dark ? darkSurface : "#f5f5f5";
    const dimmed = narrow.matches && orderModal?.classList.contains("is-open");
    if (dimmed) {
      // Safari paints the status bar outside the fixed checkout backdrop.
      const header = document.querySelector(".profile-workspace-top, [data-public-mobile-header]");
      const surface = header?.offsetHeight ? getComputedStyle(header).backgroundColor : "";
      const channels = surface.match(/^rgb\((\d+), (\d+), (\d+)\)$/)?.slice(1)
        || color.slice(1).match(/../g).map(hex => parseInt(hex, 16));
      const shade = Number(getComputedStyle(root).getPropertyValue("--order-shade")) || .5;
      color = "#" + channels.map(c => Math.round(c * (1 - shade)).toString(16).padStart(2, "0")).join("");
      root.style.setProperty("--order-edge", color);
    } else {
      root.style.removeProperty("--order-edge");
    }
    themeColor.content = color;
  }

  function apply() {
    const dark = choice === "dark" || (choice === "system" && system.matches);
    const mode = dark ? "dark" : "light";
    const changed = root.dataset.siteAppearance !== mode;
    // Never fade the initial paint or a restored background tab.
    if (changed && root.dataset.siteAppearance && document.body && !document.hidden &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("site-appearance-changing");
      clearTimeout(fadeTimer);
      const duration = window.UNQMotion?.timing().duration ?? 270;
      fadeTimer = setTimeout(() => root.classList.remove("site-appearance-changing"), duration + 40);
    }
    root.dataset.siteAppearance = mode;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", mode);
    syncBrowserColor();

    for (const button of document.querySelectorAll(".site-appearance-trigger")) {
      button.setAttribute("aria-pressed", String(dark));
    }
    if (changed) window.dispatchEvent(new Event("unqx:appearancechange"));
  }

  apply();
  system.addEventListener("change", apply);
  mobile?.addEventListener("change", apply);
  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    choice = modes.has(event.newValue) ? event.newValue : "system";
    apply();
  });

  document.addEventListener("DOMContentLoaded", () => {
    orderModal = document.getElementById("order-modal-root");
    if (orderModal) {
      new MutationObserver(syncBrowserColor).observe(orderModal, { attributeFilter: ["class"] });
      narrow.addEventListener("change", syncBrowserColor);
      syncBrowserColor();
    }
    const template = document.getElementById("site-appearance-controls");
    if (!template) return;
    const prototype = template.content.querySelector("button");
    const slots = [...document.querySelectorAll("[data-site-appearance-slot]")];
    if (!slots.length) {
      const floating = document.createElement("div");
      floating.className = "site-appearance-floating";
      document.body.append(floating);
      slots.push(floating);
    }
    for (const slot of slots) {
      const trigger = prototype.cloneNode(true);
      trigger.addEventListener("click", () => {
        choice = root.dataset.siteAppearance === "dark" ? "light" : "dark";
        apply();
        try {
          window.localStorage.setItem(key, choice);
        } catch { }
      });
      slot.append(trigger);
    }
    apply();
  });
})();
