(() => {
  const section = document.getElementById("tab-directory");
  if (!section) return;

  const pick = (suffix) => document.getElementById(`admin-directory-${suffix}`);
  const form = pick("search");
  const status = pick("status");
  const tbody = pick("rows");
  const count = pick("count");
  const prev = pick("prev");
  const next = pick("next");
  const filters = section.querySelectorAll("[data-directory-visibility]");
  const labels = { business: "Бизнес", education: "Образование", creative: "Творчество", design: "Дизайн", services: "Услуги", technology: "Технологии", health: "Здоровье" };
  let page = 1;
  let visibility = "all";
  let q = "";
  let revision = 0;

  function appendCell(row, value) {
    const cell = row.insertCell();
    cell.textContent = value;
    return cell;
  }

  async function load() {
    const request = ++revision;
    status.textContent = "Загрузка каталога…";
    prev.disabled = next.disabled = true;
    try {
      const query = new URLSearchParams({ q, visibility, page });
      const response = await fetch("/api/admin/directory-entries?" + query);
      if (request !== revision) return;
      if (!response.ok) throw new Error("Не удалось загрузить каталог.");
      const data = await response.json();
      if (request !== revision) return;
      if (!data.items.length && page > 1) {
        page -= 1;
        await load();
        return;
      }
      tbody.replaceChildren();
      for (const item of data.items) {
        const row = tbody.insertRow();
        row.className = "admin-table-row border-t";
        appendCell(row, item.name);
        const link = document.createElement("a");
        link.href = "/" + encodeURIComponent(item.slug);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.className = "font-mono underline";
        link.textContent = item.slug;
        appendCell(row, "").append(link);
        appendCell(row, labels[item.sector] || item.sector || "—");
        const state = appendCell(row, "");
        const pill = document.createElement("span");
        pill.className = `admin-directory-pill ${item.excluded ? "is-excluded" : ""}`;
        pill.textContent = item.excluded ? "Исключён" : "В каталоге";
        state.append(pill);
        if (item.reason) {
          const reason = document.createElement("small");
          reason.textContent = item.reason;
          reason.className = "block text-neutral-500";
          state.append(reason);
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "admin-workspace-button";
        button.textContent = item.excluded ? "Вернуть" : "Исключить";
        button.addEventListener("click", () => toggle(item, button));
        appendCell(row, "").append(button);
      }
      status.textContent = data.items.length ? "" : "Визитки не найдены.";
      count.textContent = `${data.pagination.total.toLocaleString("ru-RU")} · Стр. ${page} из ${data.pagination.totalPages}`;
      prev.disabled = page <= 1;
      next.disabled = page >= data.pagination.totalPages;
    } catch (error) {
      if (request !== revision) return;
      status.textContent = error.message;
    }
  }

  async function toggle(item, button) {
    const label = item.excluded ? "Вернуть в каталог" : "Исключить из каталога";
    if (!await window.UNQAdminDialog.confirm(`${label} номер ${item.slug}?`)) return;
    button.disabled = true;
    try {
      const token = document.querySelector('meta[name="csrf-token"]')?.content || "";
      const response = await fetch("/api/admin/directory-exclusions" + (item.excluded ? "/" + encodeURIComponent(item.slug) : ""), {
        method: item.excluded ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: item.excluded ? undefined : JSON.stringify({ slug: item.slug }),
      });
      if (!response.ok) throw new Error("Не удалось обновить каталог.");
      await load();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    q = form.elements.q.value.trim();
    page = 1;
    void load();
  });
  for (const button of filters) button.addEventListener("click", () => {
    visibility = button.dataset.directoryVisibility;
    filters.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    page = 1;
    void load();
  });
  prev.addEventListener("click", () => { page -= 1; void load(); });
  next.addEventListener("click", () => { page += 1; void load(); });
  void load();
})();
