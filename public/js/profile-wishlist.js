(function initProfileWishlist() {
  const panel = document.getElementById("wishlist");
  if (!panel?.matches('[data-tab-panel="wishlist"]')) return;

  const list = document.getElementById("profile-wishlist-list");
  const rowTemplate = document.getElementById("profile-wishlist-row");
  const addButton = document.getElementById("profile-wishlist-add");
  const saveButton = document.getElementById("profile-wishlist-save");
  const retryButton = document.getElementById("profile-wishlist-retry");
  const count = document.getElementById("profile-wishlist-count");
  const note = document.getElementById("profile-wishlist-note");
  const editor = document.getElementById("profile-wishlist-editor");
  const heading = document.getElementById("profile-wishlist-heading");
  const fields = editor.querySelector("[data-wishlist-fields]");
  const donor = editor.querySelector("[data-wishlist-donor]");
  const legacyContact = editor.querySelector("[data-wishlist-legacy-contact]");
  const csrf = document.querySelector('meta[name="csrf-token"]')?.content || "";
  const splitLayout = window.matchMedia("(min-width: 1080px)");
  const formatPrice = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0 });

  let items = [];
  let limit = 12;
  let selected = -1;
  let loaded = false;
  let loading = false;
  let saving = false;

  const emptyItem = () => ({
    id: "", title: "", description: "", priceUsd: "", actionLabel: "Подарить",
    contactPlatform: "telegram", contactUsername: "", contactUrl: "",
    isFulfilled: false, fulfilledBy: "", isVisible: true,
  });

  function normalizeItem(item) {
    return {
      ...emptyItem(),
      id: String(item.id || ""),
      title: String(item.title || ""),
      description: String(item.description || ""),
      priceUsd: item.priceUsd == null ? "" : String(item.priceUsd),
      actionLabel: String(item.actionLabel || "Подарить"),
      contactPlatform: item.contactPlatform === "instagram" ? "instagram" : "telegram",
      contactUsername: String(item.contactUsername || "").replace(/^@+/, ""),
      contactUrl: item.contactUsername ? "" : String(item.contactUrl || ""),
      isFulfilled: item.isFulfilled === true,
      fulfilledBy: String(item.fulfilledBy || ""),
      isVisible: item.isVisible !== false,
    };
  }

  function setNote(message, error = false) {
    note.textContent = message;
    note.classList.toggle("is-error", error);
    note.hidden = !message;
  }

  function setControls() {
    addButton.disabled = !loaded || saving || items.length >= limit;
    saveButton.disabled = !loaded || saving;
    saveButton.textContent = saving ? "Сохраняем…" : "Сохранить";
    fields.disabled = saving;
    list.inert = saving;
    list.setAttribute("aria-busy", String(loading || saving));
  }

  function renderRows() {
    count.textContent = loaded ? items.length + " из " + limit : "";
    const rows = items.map((item, index) => {
      const row = rowTemplate.content.firstElementChild.cloneNode(true);
      row.dataset.wishlistIndex = index;
      row.setAttribute("aria-expanded", String(index === selected));
      row.querySelector("strong").textContent = item.title.trim() || "Новое желание";
      row.querySelector("small").textContent = !item.isVisible ? "Скрыто" : item.isFulfilled ? "Подарено" : "В визитке";
      row.querySelector(".profile-wishlist-row-price").textContent = item.priceUsd === "" ? "" : formatPrice.format(Number(item.priceUsd));
      return row;
    });
    list.replaceChildren(...rows);
    if (loaded && !items.length) {
      const empty = document.createElement("p");
      empty.className = "profile-wishlist-empty";
      empty.textContent = "Добавьте первое желание.";
      list.append(empty);
    }
    setControls();
  }

  function updateEditorDetails(item) {
    donor.hidden = !item.isFulfilled;
    legacyContact.hidden = !item.contactUrl || Boolean(item.contactUsername.trim());
    editor.elements.contactUsername.required = !item.contactUrl;
  }

  const move = window.UNQMotion?.change || ((update) => update());
  function openEditor(index, focus = true, newItem = false) {
    if (!focus) return showEditor(index, focus, newItem);
    move(() => showEditor(index, focus, newItem), splitLayout.matches ? { panel: "#profile-wishlist-editor" } : {});
  }

  function showEditor(index, focus, newItem) {
    const item = items[index];
    if (!item) return;
    selected = index;
    Array.from(fields.elements).forEach((field) => {
      if (!field.name) return;
      if (field.type === "checkbox") field.checked = item[field.name];
      else field.value = item[field.name];
    });
    updateEditorDetails(item);
    heading.textContent = newItem ? "Новое желание" : "Редактировать желание";
    editor.hidden = false;
    panel.classList.toggle("is-editing", focus);
    renderRows();
    if (focus) {
      if (!splitLayout.matches) editor.scrollIntoView({ block: "start", behavior: "instant" });
      (newItem ? editor.elements.title : heading).focus({ preventScroll: true });
    }
  }

  function closeEditor(index = selected) {
    move(() => {
      selected = -1;
      editor.hidden = true;
      panel.classList.remove("is-editing");
      renderRows();
      (list.children[index]?.matches("button") ? list.children[index] : addButton).focus();
    }, { back: true, panel: splitLayout.matches ? ".profile-wishlist-layout" : null });
  }

  function validItem(item) {
    const hasUsername = /^[A-Za-z0-9._]+$/.test(item.contactUsername.trim().replace(/^@+/, ""));
    return Boolean(item.title.trim() && item.priceUsd !== "" && Number.isFinite(Number(item.priceUsd)) &&
      Number(item.priceUsd) >= 0 && (hasUsername || (!item.contactUsername.trim() && item.contactUrl)));
  }

  async function wishlistRequest(options) {
    const response = await fetch("/api/profile/wishlist", { credentials: "same-origin", ...options });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || (options ? "Не удалось сохранить желания." : "Не удалось загрузить желания."));
    return data;
  }

  async function loadWishlist() {
    if (loaded || loading) return;
    loading = true;
    retryButton.hidden = true;
    setNote("Загружаем желания…");
    setControls();
    try {
      const data = await wishlistRequest();
      items = Array.isArray(data.items) ? data.items.map(normalizeItem) : [];
      if (Number.isInteger(data.limit) && data.limit > 0) limit = data.limit;
      loaded = true;
      setNote("");
      if (items.length && splitLayout.matches) openEditor(0, false);
      else renderRows();
    } catch (error) {
      setNote(error.message, true);
      retryButton.hidden = false;
    } finally {
      loading = false;
      setControls();
    }
  }

  panel.addEventListener("unqx:wishlist-open", loadWishlist);
  retryButton.addEventListener("click", loadWishlist);

  list.addEventListener("click", (event) => {
    const row = event.target.closest("[data-wishlist-index]");
    if (!row || saving) return;
    openEditor(Number(row.dataset.wishlistIndex));
  });

  editor.addEventListener("input", (event) => {
    const field = event.target;
    const item = items[selected];
    if (!item || !field.name || saving) return;
    item[field.name] = field.type === "checkbox" ? field.checked : field.value;
    if (field.name === "contactPlatform") item.contactUrl = "";
    updateEditorDetails(item);
  });

  editor.addEventListener("submit", (event) => {
    event.preventDefault();
    if (saving || !items[selected]) return;
    if (!validItem(items[selected])) {
      setNote("Проверьте название, цену и имя пользователя для связи.", true);
      return;
    }
    setNote("");
    closeEditor();
  });

  panel.addEventListener("unqx:section-back", event => {
    if (splitLayout.matches || !panel.classList.contains("is-editing")) return;
    event.preventDefault();
    if (!saving) closeEditor();
  });

  editor.querySelector("[data-wishlist-remove]").addEventListener("click", () => {
    if (saving || selected < 0) return;
    const removed = selected;
    items.splice(removed, 1);
    setNote("");
    closeEditor(Math.min(removed, items.length - 1));
  });

  addButton.addEventListener("click", () => {
    if (addButton.disabled) return;
    items.push(emptyItem());
    setNote("");
    openEditor(items.length - 1, true, true);
  });

  saveButton.addEventListener("click", async () => {
    if (saveButton.disabled) return;
    const invalidIndex = items.findIndex((item) => !validItem(item));
    if (invalidIndex >= 0) {
      openEditor(invalidIndex);
      setNote("Заполните название, цену и имя пользователя для связи.", true);
      return;
    }
    saving = true;
    setNote("");
    setControls();
    try {
      const data = await wishlistRequest({
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrf },
        body: JSON.stringify({ items }),
      });
      if (Array.isArray(data.items)) items = data.items.map(normalizeItem);
      renderRows();
      setNote("Список желаний сохранён.");
    } catch (error) {
      setNote(error.message, true);
    } finally {
      saving = false;
      setControls();
    }
  });
})();
