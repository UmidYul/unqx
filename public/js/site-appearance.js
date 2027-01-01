(() => {
  const root = document.documentElement;
  const key = "unqx-site-appearance";
  const modes = new Set(["system", "light", "dark"]);
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const mobile = themeColor?.dataset.mobileDark && window.matchMedia("(max-width: 767px)");
  let choice = "system";
  let fadeTimer;

  try {
    const saved = window.localStorage.getItem(key);
    if (modes.has(saved)) choice = saved;
  } catch {
    // The current page can still switch when browser storage is unavailable.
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
    const darkSurface = mobile?.matches ? themeColor.dataset.mobileDark : "#101010";
    themeColor?.setAttribute("content", dark ? darkSurface : "#f5f5f5");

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
