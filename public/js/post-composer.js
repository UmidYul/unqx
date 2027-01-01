// Feed and Studio keep their own submission flow and share editing controls.
function createPostComposer(form) {
  const sheet = form.closest(".post-sheet");
  const input = form.elements.content;
  const submit = form.querySelector('[type="submit"]');
  const counter = form.querySelector("#profile-wall-counter");
  const preview = form.querySelector(".writer-preview");
  const rendered = form.querySelector(".writer-rendered");
  const emoji = form.querySelector("#writer-emoji");
  const toggle = form.querySelector('[aria-controls="writer-emoji"]');
  const paragraph = form.querySelector(".writer-paragraph");
  const body = form.querySelector(".writer-body");
  const viewport = window.visualViewport;

  const mobile = matchMedia("(max-width: 650px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let drag = null;
  let rebound = null;
  let slide = null;
  let closing = false;

  function slideSheet(out) {
    const start = out ? getComputedStyle(sheet).translate : "0 100%";
    slide?.cancel();
    slide = sheet.animate(
      [{ translate: start }, { translate: out ? "0 100%" : "none" }],
      {
        id: out ? "writer-exit" : "writer-enter",
        duration: out ? 340 : 390,
        easing: out ? "cubic-bezier(.32,0,.67,.2)" : "cubic-bezier(.2,.78,.2,1)",
        fill: out ? "forwards" : "none",
      },
    );
    return slide;
  }

  async function dismiss() {
    if (closing) return false;
    closing = true;
    if (mobile.matches && !reduced.matches && sheet.animate) {
      sheet.classList.add("is-closing");
      const exit = slideSheet(true);
      // Keep the footer in place while the keyboard retracts.
      form.inert = true;
      await exit.finished.catch(() => {});
      if (slide !== exit) return false;
    }
    return true;
  }

  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const distance = drag.distance;
    drag = null;
    sheet.style.removeProperty("transform");
    if (!distance || reduced.matches) return;
    rebound = sheet.animate([
      { transform: `translateY(${distance}px)`, easing: "cubic-bezier(.22,.7,.26,1)" },
      { transform: "translateY(-2px)", offset: .78, easing: "ease-out" },
      { transform: "translateY(0)" },
    ], { duration: 310 });
  }

  // Keep focus in the textarea. Text selection, buttons and scrolling use
  // native gestures; only the title bar and unused space move the sheet.
  form.addEventListener("pointerdown", event => {
    if (closing || !mobile.matches || !event.isPrimary || event.button !== 0 ||
        !event.target.closest(".writer-bar, .writer-space") || event.target.closest("button")) return;
    event.preventDefault();
    const offset = new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;
    rebound?.cancel();
    drag = { id: event.pointerId, start: event.clientY - offset, distance: offset, limit: form.clientHeight * .72 };
    form.setPointerCapture(event.pointerId);
  });
  form.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const delta = Math.max(0, event.clientY - drag.start);
    drag.distance = Math.min(delta, drag.limit);
    sheet.style.transform = `translateY(${drag.distance}px)`;
  });
  form.addEventListener("lostpointercapture", release);
  form.addEventListener("pointerup", release);
  form.addEventListener("pointercancel", release);

  function fitText() {
    if (input.offsetWidth === 0) return;
    const scroll = body.scrollTop;
    const caretAtEnd = input.selectionEnd === input.value.length;
    input.style.height = "auto";
    input.style.height = input.scrollHeight + "px";
    body.scrollTop = scroll;
    if (caretAtEnd && document.activeElement === input) {
      input.scrollTop = input.scrollHeight;
      const overlap = input.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom;
      if (overlap > 0) body.scrollTop += overlap + 6;
    }
  }

  function fitSheet() {
    if (closing) return;
    if (viewport) {
      sheet.classList.toggle("has-keyboard", window.innerHeight - viewport.height > 100);
      sheet.style.setProperty("--writer-viewport", viewport.height + "px");
      sheet.style.setProperty("--writer-top", viewport.offsetTop + "px");
    }
    fitText();
  }

  function sync() {
    const empty = !input.value.trim();
    counter.textContent = input.value.length + "/" + input.maxLength;
    counter.classList.toggle("is-full", input.value.length === input.maxLength);
    preview.disabled = empty || input.disabled;
    if (form.dataset.kind === "post") submit.disabled = empty || input.disabled;
    rendered.textContent = input.value.trim();
    paragraph.disabled = empty || input.disabled;
    fitText();
  }

  function showEmoji(open) {
    emoji.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) emoji.scrollIntoView({ block: "nearest" });
  }

  function showPreview(open) {
    showEmoji(false);
    form.classList.toggle("is-preview", open);
    rendered.hidden = !open;
    preview.setAttribute("aria-pressed", String(open));
    preview.title = open ? "Вернуться к тексту" : "Предпросмотр";
    preview.setAttribute("aria-label", preview.title);
    body.scrollTop = 0;
    if (!open) {
      fitText();
      input.focus({ preventScroll: true });
    }
  }

  preview.addEventListener("click", () => showPreview(rendered.hidden));
  toggle.addEventListener("click", () => showEmoji(emoji.hidden));
  if (form.dataset.kind === "post") input.addEventListener("input", sync);
  form.addEventListener("pointerdown", event => {
    if (event.target.closest("[data-insert], [aria-controls='writer-emoji']")) event.preventDefault();
  });
  form.addEventListener("click", event => {
    const button = event.target.closest("[data-insert]");
    if (!button || input.disabled) return;
    const action = button.dataset.insert;
    const start = action === "paragraph" ? input.value.length : input.selectionStart;
    const end = action === "paragraph" ? start : input.selectionEnd;
    let text = action;
    if (action === "paragraph") text = input.value.endsWith("\n") ? "\n" : "\n\n";
    if (action === "bullet") text = (start && input.value[start - 1] !== "\n" ? "\n" : "") + "• ";
    if (input.value.length - (end - start) + text.length > input.maxLength) {
      input.setCustomValidity("Недостаточно места. Сократите текст поста.");
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }
    input.setRangeText(text, start, end, "end");
    showEmoji(false);
    input.focus({ preventScroll: true });
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (input.selectionEnd === input.value.length) input.scrollIntoView({ block: "nearest" });
  });

  return {
    dismiss,
    open() {
      closing = false;
      form.inert = false;
      sheet.classList.remove("is-closing");
      fitSheet();
      sync();
      showPreview(false);
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollTop = input.scrollHeight;
      if (mobile.matches && !reduced.matches && sheet.animate) slideSheet(false);
      viewport?.addEventListener("resize", fitSheet);
      viewport?.addEventListener("scroll", fitSheet);
      window.addEventListener("resize", fitSheet);
    },
    close() {
      slide?.cancel();
      slide = null;
      closing = false;
      form.inert = false;
      sheet.classList.remove("is-closing");
      drag = null;
      rebound?.cancel();
      sheet.style.removeProperty("transform");
      viewport?.removeEventListener("resize", fitSheet);
      viewport?.removeEventListener("scroll", fitSheet);
      window.removeEventListener("resize", fitSheet);
    },
    sync,
  };
}
