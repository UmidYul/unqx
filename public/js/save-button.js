(() => {
  function setBusy(button, busy) {
    if (!button) return;
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
  }

  async function run(button, task) {
    if (button?.disabled || button?.getAttribute("aria-busy") === "true") return;
    setBusy(button, true);
    try {
      return await task();
    } finally {
      setBusy(button, false);
    }
  }

  function submit(handler) {
    return (event) => {
      event.preventDefault();
      const button = event.submitter || event.currentTarget.querySelector("[data-save-button]");
      return run(button, () => handler(event));
    };
  }

  // Native POST buttons must remain successful form controls so their name/value is sent.
  document.addEventListener("submit", (event) => {
    const button = event.submitter;
    if (event.defaultPrevented || !button?.matches('[data-save-button="native"]')) return;
    if (button.getAttribute("aria-busy") === "true") {
      event.preventDefault();
      return;
    }
    button.setAttribute("aria-busy", "true");
    window.addEventListener("pageshow", () => button.removeAttribute("aria-busy"), { once: true });
  });

  window.UNQSave = { setBusy, run, submit };
})();
