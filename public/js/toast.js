(() => {
  const toast = document.querySelector("[data-toast]");
  const message = toast.querySelector(".unqx-toast-message");
  const close = toast.querySelector("button");
  const motion = matchMedia("(prefers-reduced-motion: no-preference)");
  let timer;
  let duration;
  let hovered = false;

  // Leave space for the keyboard and for controls at the bottom of the visible screen.
  function position() {
    const viewport = window.visualViewport;
    const bottom = viewport ? viewport.offsetTop + viewport.height : innerHeight;
    const rect = toast.getBoundingClientRect();
    let clearance = innerHeight - bottom + 16;
    const controls = document.querySelectorAll(
      ".profile-card-editor-savebar, [data-save-button], .profile-wall-sheet-reply, .posts-comment-form, #order-modal-quickpay"
    );
    for (const control of controls) {
      const box = control.getBoundingClientRect();
      if (box.right <= rect.left || box.left >= rect.right || box.top >= bottom) continue;
      if (box.bottom > bottom - rect.height - 32) clearance = Math.max(clearance, innerHeight - box.top + 12);
    }
    toast.style.setProperty("--toast-clearance", clearance + "px");
  }

  function dismiss() {
    clearTimeout(timer);
    toast.classList.remove("is-visible");
    if (document.activeElement === close) close.blur();
    window.removeEventListener("resize", position);
    window.removeEventListener("scroll", position);
    window.visualViewport?.removeEventListener("resize", position);
    hovered = false;
  }

  function schedule() {
    clearTimeout(timer);
    if (hovered || document.activeElement === close || !toast.classList.contains("is-visible")) return;
    timer = setTimeout(dismiss, duration);
  }

  function show(text, tone = "success") {
    const value = String(text || "").trim();
    if (!value) return;
    const replacing = toast.classList.contains("is-visible") && message.textContent !== value;
    toast.dataset.tone = tone === "error" || tone === "success" ? tone : "info";
    message.textContent = value;
    position();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, { passive: true });
    window.visualViewport?.addEventListener("resize", position);
    toast.classList.add("is-visible");
    if (replacing && motion.matches) {
      message.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 150 });
    }
    duration = Math.min(9000, Math.max(tone === "error" ? 5200 : 3200, value.length * 65));
    schedule();
  }

  close.addEventListener("click", dismiss);
  close.addEventListener("focus", () => clearTimeout(timer));
  close.addEventListener("blur", schedule);
  toast.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hovered = true;
    clearTimeout(timer);
  });
  toast.addEventListener("pointerleave", () => {
    if (!hovered) return;
    hovered = false;
    schedule();
  });
  window.addEventListener("pagehide", dismiss);
  window.UNQToast = { show };
})();
