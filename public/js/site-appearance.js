(() => {
  const root = document.documentElement;
  const key = "unqx-site-appearance";
  const modes = new Set(["system", "light", "dark"]);
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  let choice = "system";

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
    root.dataset.siteAppearance = mode;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#11151c" : "#f4f6f9");

    for (const option of document.querySelectorAll('.site-appearance-dialog input[name="site-appearance"]')) {
      option.checked = option.value === choice;
    }
    if (changed) window.dispatchEvent(new Event("unqx:appearancechange"));
  }

  apply();
  system.addEventListener("change", apply);
  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    choice = modes.has(event.newValue) ? event.newValue : "system";
    apply();
  });

  document.addEventListener("DOMContentLoaded", () => {
    const template = document.getElementById("site-appearance-controls");
    if (!template) return;
    const dialog = template.content.querySelector("dialog").cloneNode(true);
    const prototype = template.content.querySelector("button");
    const slots = [...document.querySelectorAll("[data-site-appearance-slot]")];
    if (!slots.length) {
      const floating = document.createElement("div");
      floating.className = "site-appearance-floating";
      document.body.append(floating);
      slots.push(floating);
    }
    document.body.append(dialog);
    for (const slot of slots) {
      const trigger = prototype.cloneNode(true);
      trigger.addEventListener("click", () => {
        dialog.showModal();
        dialog.querySelector("input:checked")?.focus();
      });
      slot.append(trigger);
    }

    dialog.addEventListener("change", event => {
      const value = event.target.value;
      if (!modes.has(value)) return;
      choice = value;
      try {
        window.localStorage.setItem(key, choice);
      } catch { }
      apply();
    });
    apply();
  });
})();
