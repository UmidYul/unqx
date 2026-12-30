(() => {
  const panel = document.getElementById("tab-broadcasts");
  if (!panel) return;

  const get = (id) => document.getElementById(id);
  const base = "/api/admin/notification-broadcasts";
  const form = get("broadcast-compose");
  const fields = form.elements;
  const status = get("broadcast-status");
  const audienceCount = get("broadcast-count");
  const dialog = get("broadcast-confirm");
  const review = get("broadcast-review");
  const send = get("broadcast-send");
  const cancel = get("broadcast-cancel");
  const history = get("broadcast-history");
  const push = get("broadcast-push");
  const historyRows = get("broadcast-history-rows");
  const historyPrev = get("broadcast-history-prev");
  const historyNext = get("broadcast-history-next");
  const sections = panel.querySelectorAll("[data-broadcast-section]");
  const dateFormat = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "medium", timeStyle: "short" });
  const clock = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", hour: "2-digit", minute: "2-digit" });
  const countFormat = new Intl.NumberFormat("ru-RU");
  let draftId = crypto.randomUUID();
  let revision = 0;
  let confirmedCount = 0;
  let currentCount = null;
  let estimateVersion = 0;
  let historyVersion = 0;
  let page = 1;
  let busy = false;

  const request = async (path = "", data) => {
    const options = { cache: "no-store" };
    if (data) {
      options.method = "POST";
      options.body = JSON.stringify(data);
      options.headers = {
        "Content-Type": "application/json",
        "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]')?.content || "",
      };
    }
    const response = await fetch(base + path, options);
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || "Запрос не выполнен. Попробуйте ещё раз.");
      error.payload = payload;
      throw error;
    }
    return payload;
  };

  const renderPreview = () => {
    get("broadcast-preview-title").textContent = fields.title.value.trim() || "Заголовок";
    get("broadcast-preview-body").textContent = fields.body.value.trim() || "Текст уведомления";
    get("broadcast-preview-time").textContent = clock.format(new Date());
    get("broadcast-preview-target").textContent = fields.target.selectedOptions[0].textContent;
    for (const name of ["title", "body"]) {
      panel.querySelector(`[data-broadcast-count="${name}"]`).textContent = `${fields[name].value.length}/${fields[name].maxLength}`;
    }
  };

  const formData = () => Object.fromEntries(new FormData(form));
  const setCount = (count) => {
    currentCount = count;
    audienceCount.textContent = count === null ? "—" : countFormat.format(count);
    review.disabled = count === null || count === 0 || busy;
  };
  const estimate = async () => {
    const version = ++estimateVersion;
    const { plan, status: accountStatus } = formData();
    setCount(null);
    try {
      const { count } = await request(`/estimate?${new URLSearchParams({ plan, status: accountStatus })}`);
      if (version === estimateVersion) setCount(count);
    } catch (error) {
      if (version === estimateVersion) status.textContent = error.message;
    }
  };

  const switchSection = (section) => {
    sections.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.broadcastSection === section)));
    form.hidden = section !== "compose";
    history.hidden = section !== "history";
    push.hidden = section !== "push";
  };

  const openDraft = (draft) => {
    draftId = draft.id;
    revision = draft.revision;
    for (const key of ["title", "body", "target", "plan", "status"]) fields[key].value = draft[key];
    switchSection("compose");
    status.textContent = "Черновик открыт.";
    renderPreview();
    void estimate();
    fields.title.focus();
  };

  const loadHistory = async (nextPage = 1) => {
    const version = ++historyVersion;
    historyPrev.disabled = historyNext.disabled = true;
    try {
      const { items, hasMore } = await request(`?page=${nextPage}`);
      if (version !== historyVersion) return;
      page = nextPage;
      historyRows.replaceChildren();
      for (const item of items) {
        const row = historyRows.insertRow();
        const message = row.insertCell();
        if (item.sentAt) {
          const title = document.createElement("strong");
          title.textContent = item.title;
          message.append(title);
        } else {
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.editBroadcast = item.id;
          button.textContent = item.title;
          button.addEventListener("click", () => openDraft(item));
          message.append(button);
        }
        const date = document.createElement("time");
        date.dateTime = item.sentAt || item.updatedAt;
        date.textContent = dateFormat.format(new Date(date.dateTime));
        message.append(date);
        row.insertCell().textContent = item.sentAt ? countFormat.format(item.recipientCount) : "—";
        const pill = document.createElement("span");
        pill.className = item.sentAt ? "broadcast-pill is-sent" : "broadcast-pill";
        pill.textContent = item.sentAt ? "Отправлено" : "Черновик";
        row.insertCell().append(pill);
      }
      if (!items.length) {
        const empty = historyRows.insertRow().insertCell();
        empty.colSpan = 3;
        empty.textContent = "Рассылок пока нет.";
      }
      historyPrev.hidden = page <= 1;
      historyNext.hidden = !hasMore;
    } catch (error) {
      if (version === historyVersion) status.textContent = error.message;
    } finally {
      if (version === historyVersion) historyPrev.disabled = historyNext.disabled = false;
    }
  };

  sections.forEach((button) => button.addEventListener("click", () => {
    if (busy) return;
    const section = button.dataset.broadcastSection;
    status.textContent = "";
    switchSection(section);
    if (section === "history") void loadHistory();
    const url = new URL(location.href);
    if (section === "push" || section === "history") url.searchParams.set("channel", section);
    else url.searchParams.delete("channel");
    window.history.replaceState(null, "", url);

  }));
  historyPrev.addEventListener("click", () => void loadHistory(page - 1));
  historyNext.addEventListener("click", () => void loadHistory(page + 1));
  form.addEventListener("input", renderPreview);
  form.addEventListener("change", (event) => {
    if (event.target === fields.plan || event.target === fields.status) void estimate();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const reviewing = event.submitter?.value === "review";
    const draftButton = form.querySelector('[value="draft"]');
    if (reviewing && !currentCount) return;
    confirmedCount = currentCount;
    const data = { ...formData(), id: draftId, revision };
    busy = true;
    status.textContent = "";
    const controls = Array.from(form.querySelectorAll("input, select, textarea, button"));
    if (!reviewing) draftButton?.setAttribute("aria-busy", "true");
    controls.forEach((control) => { control.disabled = true; });
    try {
      const saved = await request("", data);
      revision = saved.revision;
      if (reviewing) {
        get("broadcast-confirm-title").textContent = data.title.trim();
        get("broadcast-confirm-count").textContent = countFormat.format(confirmedCount);
        get("broadcast-confirm-error").textContent = "";
        send.disabled = false;
        dialog.showModal();
      } else {
        status.textContent = "Черновик сохранён.";
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      draftButton?.removeAttribute("aria-busy");
      controls.forEach((control) => { control.disabled = false; });
      setCount(currentCount);
    }
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  send.addEventListener("click", async () => {
    if (busy || !confirmedCount) return;
    busy = true;
    cancel.disabled = send.disabled = true;
    const feedback = get("broadcast-confirm-error");
    feedback.textContent = "";
    try {
      const result = await request(`/${encodeURIComponent(draftId)}/send`, { revision, count: confirmedCount });
      dialog.close();
      form.reset();
      draftId = crypto.randomUUID();
      revision = 0;
      renderPreview();
      void estimate();
      switchSection("history");
      await loadHistory();
      status.textContent = `Рассылка отправлена. Получатели: ${countFormat.format(result.count)}.`;
      panel.querySelector('[data-broadcast-section="history"]').focus();
    } catch (error) {
      feedback.textContent = error.message;
      if (Number.isInteger(error.payload?.count)) {
        confirmedCount = error.payload.count;
        setCount(confirmedCount);
        get("broadcast-confirm-count").textContent = countFormat.format(confirmedCount);
      }
    } finally {
      busy = false;
      cancel.disabled = false;
      send.disabled = !confirmedCount;
      setCount(currentCount);
    }
  });

  const initialSection = new URLSearchParams(location.search).get("channel");
  switchSection(["history","push"].includes(initialSection) ? initialSection : "compose");
  if (initialSection === "history") void loadHistory();
  renderPreview();
  void estimate();
})();
