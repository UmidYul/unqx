(() => {
  const root = document.getElementById("tab-subscriptions");
  if (!root) return;

  const byId = name => document.getElementById("subscriptions-" + name);
  const labels = { active: "Активна", expiring: "Скоро истекает", expired: "Истекла", revoked: "Аннулирована" };
  const zones = { timeZone: "Asia/Tashkent" };
  const dates = new Intl.DateTimeFormat("ru-RU", { ...zones, day: "2-digit", month: "short", year: "numeric" });
  const times = new Intl.DateTimeFormat("ru-RU", { ...zones, dateStyle: "short", timeStyle: "short" });
  const numbers = new Intl.NumberFormat("ru-RU");
  const daysFormat = new Intl.PluralRules("ru-RU");
  const form = byId("search");
  const dialog = byId("dialog");
  const content = byId("dialog-content");
  const dialogStatus = byId("dialog-status");
  const footer = byId("dialog-actions");
  let filter = "all";
  let page = 1;
  let revision = 0;
  let busy = false;
  let dialogRevision = 0;
  let visible = [];
  let loading = false;
  const selected = new Map();
  const selectionLimit = 100;
  const selectPage = byId("select-page");

  const node = (type, value = "", className = "") => {
    const element = document.createElement(type);
    element.textContent = value;
    element.className = className;
    return element;
  };
  const button = (label, action, style = "") => {
    const element = node("button", label, "admin-workspace-button " + style);
    element.type = "button";
    element.addEventListener("click", action);
    return element;
  };
  const field = (label, value) => {
    const element = node("div", "", "admin-subscription-field");
    element.append(node("span", label), node("strong", value));
    return element;
  };
  const date = (value, fallback = "—") => value ? dates.format(new Date(value)) : fallback;
  const active = user => ["active", "expiring"].includes(user.state);
  const deadline = user => date(user.expiresAt, active(user) ? "Без срока" : "—");
  const term = item => {
    const days = item.purchasedDays;
    if (!days) return item.hasPurchase ? "Срок не записан" : item.grantedMonths ? "Ручная выдача" : "—";
    if (days === 30) return "1 месяц";
    if (days === 365) return "12 месяцев";
    return days + " " + ({ one: "день", few: "дня", many: "дней" }[daysFormat.select(days)] || "дней");
  };
  const person = user => {
    const element = node("div", "", "admin-record-person");
    const initials = user.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
    const text = node("div");
    text.append(node("strong", user.name), node("small", user.login ? "@" + user.login : ""));
    element.append(node("span", initials, "admin-record-avatar"), text);
    return element;
  };
  const info = (title, text, danger = false) => {
    const element = node("div", "", "admin-subscription-info" + (danger ? " is-danger" : ""));
    element.append(node("strong", title), node("p", text));
    return element;
  };

  async function request(path = "", payload) {
    const response = await fetch("/api/admin/subscriptions" + path, payload ? {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]')?.content || "" },
      body: JSON.stringify(payload),
    } : {});
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const message = response.status === 500 ? null : data?.error;
      throw Object.assign(new Error(message || (payload ? "Не удалось выполнить действие с подпиской." : "Не удалось загрузить подписки. Повторите попытку.")), { status: response.status });
    }
    return data;
  }

  function syncSelection() {
    const eligible = visible.filter(active);
    const checked = eligible.filter(item => selected.has(item.id)).length;
    selectPage.checked = Boolean(eligible.length) && checked === eligible.length;
    selectPage.indeterminate = checked > 0 && checked < eligible.length;
    selectPage.disabled = loading || !eligible.length || (selected.size >= selectionLimit && !checked);
    byId("selection").hidden = !selected.size;
    byId("selected-count").textContent = "Выбрано: " + numbers.format(selected.size);
    for (const checkbox of byId("rows").querySelectorAll("[data-subscription-pick]")) {
      checkbox.checked = selected.has(checkbox.dataset.subscriptionPick);
      checkbox.disabled = loading || (!checkbox.checked && selected.size >= selectionLimit);
      checkbox.closest("li").classList.toggle("is-selected", checkbox.checked);
    }
  }

  function buildRow(item) {
    const row = node("li", "", "admin-subscription-columns");
    const state = node("span", labels[item.state], "admin-subscription-chip is-" + item.state);
    const detail = button("›", () => showDetails(item), "admin-record-open");
    detail.setAttribute("aria-label", "Открыть подписку " + item.name);
    const pick = node("span", "", "admin-subscription-pick");
    if (active(item)) {
      const checkbox = node("input");
      checkbox.type = "checkbox";
      checkbox.dataset.subscriptionPick = item.id;
      checkbox.setAttribute("aria-label", "Выбрать подписку " + item.name + (item.slug ? ", " + item.slug : ""));
      checkbox.addEventListener("change", () => {
        if (!checkbox.checked) selected.delete(item.id);
        else if (selected.size < selectionLimit) selected.set(item.id, item);
        syncSelection();
      });
      pick.append(checkbox);
    }
    row.append(
      pick,
      person(item),
      node("span", item.slug || "—", "admin-subscription-slug"),
      node("span", term(item), "admin-subscription-term"),
      node("span", date(item.startedAt), "admin-subscription-start"),
      node("strong", deadline(item), "admin-subscription-end"),
      state,
      detail,
    );
    return row;
  }

  async function load() {
    const current = ++revision;
    const status = byId("status");
    loading = true;
    syncSelection();
    status.textContent = "Загрузка подписок…";
    try {
      const query = new URLSearchParams({ page, q: form.elements.q.value.trim(), status: filter });
      const data = await request("?" + query);
      if (current !== revision) return;
      if (!data.items.length && page > 1) {
        page = 1;
        return load();
      }
      visible = data.items;
      for (const item of visible) {
        if (!active(item)) selected.delete(item.id);
      }
      byId("rows").replaceChildren(...visible.map(buildRow));
      for (const key of ["active", "expiring", "ended"]) {
        root.querySelector('[data-subscription-count="' + key + '"]').textContent = numbers.format(data.summary[key]);
      }
      const from = data.items.length ? (page - 1) * data.size + 1 : 0;
      const to = from ? from + data.items.length - 1 : 0;
      byId("count").textContent = from ? from + "–" + to + " из " + numbers.format(data.summary.total) : "0 подписок";
      byId("page").textContent = String(page);
      byId("prev").disabled = page === 1;
      byId("next").disabled = page * data.size >= data.summary.total;
      status.textContent = data.items.length ? "" : "Подписки не найдены.";
    } catch (error) {
      if (current === revision) status.textContent = error.message;
    } finally {
      if (current === revision) {
        loading = false;
        syncSelection();
      }
    }
  }

  function show(title, children = [], actions = []) {
    dialogRevision += 1;
    byId("dialog-title").textContent = title;
    content.replaceChildren(...children);
    dialogStatus.textContent = "";
    footer.replaceChildren(...actions);
    if (!dialog.open) dialog.showModal();
    return dialogRevision;
  }
  const cancel = () => button("Отмена", () => { if (!busy) dialog.close(); });

  function confirmAction(label, payload, style = "is-primary", resultLabel, path = "/actions") {
    const id = crypto.randomUUID();
    const submit = button(label, async () => {
      if (busy) return;
      busy = true;
      submit.disabled = true;
      dialogStatus.textContent = "Сохраняем…";
      try {
        const data = await request(path, { ...payload(), id });
        dialog.close();
        await load();
        byId("status").textContent = resultLabel(data);
      } catch (error) {
        dialogStatus.textContent = error.message;
        if (path === "/revoke-batch" && error.status === 409) {
          footer.replaceChildren(cancel(), button("Обновить список", () => {
            selected.clear();
            dialog.close();
            void load();
          }, "is-primary"));
        }
      } finally {
        busy = false;
        submit.disabled = false;
      }
    }, style);
    return submit;
  }

  function showDetails(item) {
    const details = [
      person(item),
      field("Номер UNQ", item.slug || "—"),
      field("Статус", labels[item.state]),
      field("Начало подписки", date(item.startedAt)),
      field("Действует до", deadline(item)),
      field("Последняя покупка", term(item) + (item.purchasedAt ? " · " + date(item.purchasedAt) : "")),
    ];
    const actions = [cancel()];
    if (active(item)) actions.push(button("Аннулировать", () => showRevoke(item), "is-danger-text"));
    if (!active(item) || item.expiresAt) {
      actions.push(button(active(item) ? "Продлить" : "Выдать премиум", () => showGrant(item), "is-primary"));
    }
    show("Подписка пользователя", details, actions);
  }

  function showLookup() {
    const input = node("input");
    input.type = "search";
    input.required = true;
    input.maxLength = 120;
    input.id = "subscriptions-lookup";
    input.placeholder = "Например, aminak или AKR240";
    const label = node("label", "Логин или номер UNQ");
    label.htmlFor = input.id;
    const lookup = node("form", "", "admin-subscription-lookup");
    const submit = node("button", "Найти", "admin-workspace-button");
    submit.type = "submit";
    const results = node("div", "", "admin-subscription-results");
    lookup.append(label, input, submit);
    const view = show("Выдать премиум", [lookup, results], [cancel()]);
    let lookupRevision = 0;
    lookup.addEventListener("submit", async event => {
      event.preventDefault();
      const current = ++lookupRevision;
      results.replaceChildren();
      dialogStatus.textContent = "Ищем пользователя…";
      try {
        const data = await request("/lookup?" + new URLSearchParams({ q: input.value }));
        if (view !== dialogRevision || current !== lookupRevision || !dialog.open) return;
        for (const user of data.users) {
          results.append(button(
            user.name + [user.login ? "@" + user.login : "", user.slug].filter(Boolean).map(x => " · " + x).join(""),
            () => active(user) && !user.expiresAt
              ? show("Премиум уже активен", [person(user), field("Действует до", "Без срока")], [cancel()])
              : showGrant(user),
          ));
        }
        dialogStatus.textContent = data.users.length ? "Выберите получателя." : "Пользователь не найден.";
      } catch (error) {
        if (view === dialogRevision && dialog.open) dialogStatus.textContent = error.message;
      }
    });
    input.focus();
  }

  function showGrant(item) {
    const renewing = active(item);
    let months = 1;
    const options = node("div", "", "admin-segments");
    options.setAttribute("role", "group");
    options.setAttribute("aria-label", "Срок подписки");
    const estimate = node("div");
    const monthLabel = value => value + (value === 1 ? " месяц" : value === 3 ? " месяца" : " месяцев");
    const submit = confirmAction("", () => ({
      action: "grant", userId: item.id, months, expectedEnd: item.expiresAt || null,
    }), "is-primary", data => "Премиум действует до " + times.format(new Date(data.expiresAt)) + ".");
    const update = () => {
      for (const option of options.children) option.setAttribute("aria-pressed", String(Number(option.dataset.months) === months));
      const start = renewing ? Math.max(Date.now(), Date.parse(item.expiresAt)) : Date.now();
      const end = new Date(start + (months === 12 ? 365 : months * 30) * 86400000);
      estimate.replaceChildren(field(renewing ? "Новый срок до" : "Действует до", date(end)));
      submit.textContent = (renewing ? "Продлить на " : "Выдать на ") + monthLabel(months);
    };
    for (const duration of [1, 3, 6, 12]) {
      const option = button(monthLabel(duration), () => { months = duration; update(); });
      option.dataset.months = String(duration);
      options.append(option);
    }
    update();
    show(renewing ? "Продлить премиум" : "Выдать премиум", [
      person(item), field("Номер UNQ", item.slug || "—"),
      ...(renewing ? [field("Текущий срок до", deadline(item))] : []),
      node("strong", renewing ? "Добавить к сроку" : "Срок подписки"), options, estimate,
      renewing
        ? info("Оставшиеся дни сохранятся", "Новый период начнётся после окончания текущего.")
        : info("Доступ к темам откроется", "Пользователь сможет выбрать тему в редакторе визитки."),
    ], [cancel(), submit]);
  }

  function showRevoke(item) {
    show("Аннулировать премиум", [
      person(item), field("Номер UNQ", item.slug || "—"), field("Текущий срок до", deadline(item)),
      info("Подписка завершится сразу", "Визитка переключится на базовую тему. Премиум-темы в редакторе будут недоступны.", true),
    ], [cancel(), confirmAction("Аннулировать", () => ({
      action: "revoke", userId: item.id, expectedEnd: item.expiresAt || null,
    }), "is-danger", () => "Подписка аннулирована.")]);
  }

  function showBatchRevoke() {
    const users = [...selected.values()];
    if (!users.length) return;
    const list = node("ul", "", "admin-subscription-batch-list");
    for (const user of users) {
      const row = node("li");
      row.append(person(user), node("span", user.slug || "—", "admin-subscription-slug"));
      list.append(row);
    }
    const items = users.map(user => ({
      id: crypto.randomUUID(), userId: user.id, expectedEnd: user.expiresAt || null,
    }));
    show("Аннулировать выбранные подписки", [
      info("Подписки завершатся сразу", "Визитки переключатся на базовую тему.", true),
      list,
    ], [cancel(), confirmAction("Аннулировать (" + numbers.format(items.length) + ")", () => ({ items }), "is-danger", data => {
      selected.clear();
      syncSelection();
      return "Аннулировано подписок: " + numbers.format(data.revoked) + ".";
    }, "/revoke-batch")]);
  }

  async function showReset() {
    const view = show("Сбросить темы", [node("p", "Проверяем визитки…")], [cancel()]);
    try {
      const { count } = await request("/theme-reset");
      if (view !== dialogRevision || !dialog.open) return;
      const submit = confirmAction("Сбросить темы (" + numbers.format(count) + ")", () => ({ action: "reset_themes", expectedCount: count }),
        "is-primary", data => "Темы сброшены. Обновлено визиток: " + numbers.format(data.themesReset) + ".");
      show("Сбросить темы", [
        info(numbers.format(count) + " · визитки без премиума", "У этих визиток сохранено оформление, доступное с активным премиумом."),
        field("Новая тема", "Базовая"),
        info("Изменится только оформление", "Аватары, контакты и ссылки сохранятся."),
      ], count ? [cancel(), submit] : [button("Закрыть", () => dialog.close(), "is-primary")]);
    } catch (error) {
      if (view === dialogRevision && dialog.open) dialogStatus.textContent = error.message;
    }
  }

  let searchTimer;
  form.elements.q.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { page = 1; void load(); }, 220);
  });
  form.addEventListener("submit", event => { event.preventDefault(); clearTimeout(searchTimer); page = 1; void load(); });
  const filters = root.querySelectorAll("[data-subscription-filter]");
  for (const option of filters) option.addEventListener("click", () => {
    filter = option.dataset.subscriptionFilter;
    for (const item of filters) item.setAttribute("aria-pressed", String(item === option));
    page = 1;
    void load();
  });
  byId("prev").addEventListener("click", () => { page -= 1; void load(); });
  byId("next").addEventListener("click", () => { page += 1; void load(); });
  selectPage.addEventListener("change", () => {
    const checked = selectPage.checked;
    for (const item of visible.filter(active)) {
      if (!checked) selected.delete(item.id);
      else if (!selected.has(item.id) && selected.size < selectionLimit) selected.set(item.id, item);
    }
    syncSelection();
  });
  byId("clear-selection").addEventListener("click", () => { selected.clear(); syncSelection(); });
  byId("revoke-selected").addEventListener("click", showBatchRevoke);
  byId("grant").addEventListener("click", showLookup);
  byId("reset").addEventListener("click", showReset);
  dialog.querySelector("[data-subscription-dismiss]").addEventListener("click", () => { if (!busy) dialog.close(); });
  dialog.addEventListener("cancel", event => { if (busy) event.preventDefault(); });
  void load();
})();
