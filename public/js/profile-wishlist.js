(function initProfileWishlist() {
  const root = document.body;
  const list = document.getElementById("profile-wishlist-list");
  const addButton = document.getElementById("profile-wishlist-add");
  const saveButton = document.getElementById("profile-wishlist-save");
  const note = document.getElementById("profile-wishlist-note");
  const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";
  const LIMIT = 12;

  if (!root || root.getAttribute("data-page") !== "profile-page" || !list || !addButton || !saveButton) return;

  // Keep this tab available even while a visitor has an older cached profile.js.
  const wishlistTab = document.querySelector('[data-tab-target="wishlist"]');
  const wishlistPanel = document.querySelector('[data-tab-panel="wishlist"]');
  const syncWishlistTab = () => {
    if (!wishlistTab || !wishlistPanel || String(window.location.hash || "").toLowerCase() !== "#wishlist") return;
    document.querySelectorAll(".profile-tab-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel !== wishlistPanel);
    });
    document.querySelectorAll(".profile-tab-btn").forEach((tab) => {
      tab.classList.toggle("profile-tab-btn--active", tab === wishlistTab);
    });
  };
  const queueWishlistTabSync = () => window.requestAnimationFrame(syncWishlistTab);
  wishlistTab?.addEventListener("click", (event) => {
    event.preventDefault();
    if (window.location.hash !== "#wishlist") window.location.hash = "wishlist";
    queueWishlistTabSync();
  });
  window.addEventListener("hashchange", queueWishlistTabSync);
  queueWishlistTabSync();

  let items = [];
  const esc = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
  const emptyItem = () => ({ title: "", description: "", priceUsd: "", actionLabel: "Подарить", contactPlatform: "telegram", contactUsername: "", isFulfilled: false, fulfilledBy: "", isVisible: true });
  const normalItem = (item) => ({
    id: String(item?.id || ""),
    title: String(item?.title || ""),
    description: String(item?.description || ""),
    priceUsd: item?.priceUsd === 0 || item?.priceUsd ? String(item.priceUsd) : "",
    actionLabel: String(item?.actionLabel || "Подарить"),
    contactPlatform: String(item?.contactPlatform || "").toLowerCase() === "instagram" ? "instagram" : "telegram",
    contactUsername: String(item?.contactUsername || "").replace(/^@+/, ""),
    isFulfilled: item?.isFulfilled === true,
    fulfilledBy: String(item?.fulfilledBy || ""),
    isVisible: item?.isVisible !== false,
  });

  function setNote(message, type = "neutral") {
    if (!note) return;
    note.textContent = message || "";
    note.className = `mt-4 rounded-xl px-3 py-2 text-sm ${message ? "" : "hidden"} ${type === "error" ? "bg-red-50 text-red-700" : type === "success" ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-600"}`;
  }

  function render() {
    addButton.disabled = items.length >= LIMIT;
    addButton.classList.toggle("opacity-50", items.length >= LIMIT);
    if (!items.length) {
      list.innerHTML = '<div class="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">Добавьте первую хотелку — она появится в публичной визитке.</div>';
      return;
    }
    list.innerHTML = items.map((item, index) => `
      <article class="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4" data-wishlist-item="${index}">
        <div class="flex items-center justify-between gap-3">
          <p class="text-sm font-bold text-neutral-900">Хотелка ${index + 1}</p>
          <button type="button" data-wishlist-remove="${index}" class="interactive-btn min-h-10 rounded-lg px-3 text-sm font-semibold text-red-600 hover:bg-red-50">Удалить</button>
        </div>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <label class="block text-sm font-medium text-neutral-700">Название
            <input data-wishlist-field="title" data-wishlist-index="${index}" value="${esc(item.title)}" maxlength="140" required class="mt-1 block min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900" placeholder="Например, виниловый проигрыватель">
          </label>
          <label class="block text-sm font-medium text-neutral-700">Цена, USD
            <input data-wishlist-field="priceUsd" data-wishlist-index="${index}" value="${esc(item.priceUsd)}" type="number" min="0" step="0.01" inputmode="decimal" required class="mt-1 block min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900" placeholder="120">
          </label>
        </div>
        <label class="mt-3 block text-sm font-medium text-neutral-700">Описание
          <textarea data-wishlist-field="description" data-wishlist-index="${index}" maxlength="600" rows="3" class="mt-1 block w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900" placeholder="Коротко расскажите, почему это важно">${esc(item.description)}</textarea>
        </label>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <label class="block text-sm font-medium text-neutral-700">Текст кнопки
            <input data-wishlist-field="actionLabel" data-wishlist-index="${index}" value="${esc(item.actionLabel)}" maxlength="48" class="mt-1 block min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900" placeholder="Подарить">
          </label>
          <label class="block text-sm font-medium text-neutral-700">Где написать вам
            <select data-wishlist-field="contactPlatform" data-wishlist-index="${index}" class="mt-1 block min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900">
              <option value="telegram" ${item.contactPlatform === "telegram" ? "selected" : ""}>Telegram</option>
              <option value="instagram" ${item.contactPlatform === "instagram" ? "selected" : ""}>Instagram</option>
            </select>
          </label>
          <label class="block text-sm font-medium text-neutral-700">Ваш username
            <div class="mt-1 flex min-h-11 overflow-hidden rounded-xl border border-neutral-300 bg-white focus-within:ring-2 focus-within:ring-neutral-300">
              <span class="flex items-center border-r border-neutral-200 px-3 text-base text-neutral-500">@</span>
              <input data-wishlist-field="contactUsername" data-wishlist-index="${index}" value="${esc(item.contactUsername)}" maxlength="64" autocapitalize="none" autocomplete="off" required class="min-w-0 flex-1 bg-transparent px-3 text-base text-neutral-900 outline-none" placeholder="username">
            </div>
          </label>
        </div>
        <label class="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-neutral-700">
          <input data-wishlist-field="isVisible" data-wishlist-index="${index}" type="checkbox" ${item.isVisible ? "checked" : ""} class="h-4 w-4 rounded border-neutral-300">
          Показывать в моей визитке
        </label>
        <div class="mt-3 grid gap-3 sm:grid-cols-2">
          <label class="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-neutral-700">
            <input data-wishlist-field="isFulfilled" data-wishlist-index="${index}" type="checkbox" ${item.isFulfilled ? "checked" : ""} class="h-4 w-4 rounded border-neutral-300">
            Уже подарено / выполнено
          </label>
          <label class="block text-sm font-medium text-neutral-700">Кто подарил
            <input data-wishlist-field="fulfilledBy" data-wishlist-index="${index}" value="${esc(item.fulfilledBy)}" maxlength="120" class="mt-1 block min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900" placeholder="Имя или @username">
          </label>
        </div>
      </article>`).join("");
  }

  list.addEventListener("input", (event) => {
    const field = event.target?.getAttribute?.("data-wishlist-field");
    const index = Number(event.target?.getAttribute?.("data-wishlist-index"));
    if (!field || !Number.isInteger(index) || !items[index]) return;
    items[index][field] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
  });
  list.addEventListener("change", (event) => {
    const field = event.target?.getAttribute?.("data-wishlist-field");
    const index = Number(event.target?.getAttribute?.("data-wishlist-index"));
    if (!field || !Number.isInteger(index) || !items[index]) return;
    items[index][field] = event.target.type === "checkbox" ? event.target.checked : event.target.value;
  });
  list.addEventListener("click", (event) => {
    const button = event.target?.closest?.("[data-wishlist-remove]");
    if (!button) return;
    const index = Number(button.getAttribute("data-wishlist-remove"));
    if (!Number.isInteger(index)) return;
    items.splice(index, 1);
    render();
  });
  addButton.addEventListener("click", () => {
    if (items.length >= LIMIT) return;
    items.push(emptyItem());
    render();
    list.querySelector(`[data-wishlist-index="${items.length - 1}"][data-wishlist-field="title"]`)?.focus();
  });
  saveButton.addEventListener("click", async () => {
    const invalid = items.some((item) => !String(item.title).trim() || String(item.priceUsd).trim() === "" || Number(item.priceUsd) < 0 || !String(item.contactUsername).trim());
    if (invalid) {
      setNote("Заполните название, цену и username для связи у каждой хотелки.", "error");
      return;
    }
    saveButton.disabled = true;
    saveButton.textContent = "Сохраняем...";
    setNote("");
    try {
      const response = await fetch("/api/profile/wishlist", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "x-csrf-token": csrf },
        body: JSON.stringify({ items }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Не удалось сохранить хотелки.");
      items = Array.isArray(payload.items) ? payload.items.map(normalItem) : items;
      render();
      setNote("Хотелки сохранены и уже отображаются в визитке.", "success");
    } catch (error) {
      setNote(error?.message || "Не удалось сохранить хотелки.", "error");
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Сохранить хотелки";
    }
  });
  (async () => {
    try {
      const response = await fetch("/api/profile/wishlist", { credentials: "same-origin" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Не удалось загрузить хотелки.");
      items = Array.isArray(payload.items) ? payload.items.map(normalItem) : [];
    } catch (error) {
      setNote(error?.message || "Не удалось загрузить хотелки.", "error");
    }
    render();
  })();
})();
