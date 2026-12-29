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
    if (viewport) {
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
    open() {
      fitSheet();
      sync();
      showPreview(false);
      input.setSelectionRange(input.value.length, input.value.length);
      input.scrollTop = input.scrollHeight;
      viewport?.addEventListener("resize", fitSheet);
      viewport?.addEventListener("scroll", fitSheet);
      window.addEventListener("resize", fitSheet);
    },
    close() {
      viewport?.removeEventListener("resize", fitSheet);
      viewport?.removeEventListener("scroll", fitSheet);
      window.removeEventListener("resize", fitSheet);
    },
    sync,
  };
}
