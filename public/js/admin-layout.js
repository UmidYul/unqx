(function initAdminLayout() {
  if (document.body.dataset.adminLayout !== "1") return;

  const select = (id) => document.getElementById(id);
  const dialog = select("admin-navigation");
  const search = select("admin-nav-search-input");
  const groups = Array.from(dialog?.querySelectorAll("[data-admin-nav-group]") || []);
  const notifyButton = select("admin-notify-toggle");
  const notifyMenu = select("admin-notify-menu");
  const notifyList = select("admin-notify-list");
  const notifyDot = select("admin-notify-dot");
  const desktop = window.matchMedia("(min-width: 768px)");
  let navOpener = null;

  function filterNavigation() {
    const words = (search?.value || "").toLocaleLowerCase("ru").trim().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const [index, group] of groups.entries()) {
      let visible = 0;
      for (const item of group.querySelectorAll("[data-admin-nav-item]")) {
        const keys = (item.dataset.adminNavKeywords || "").toLocaleLowerCase("ru");
        item.hidden = !words.every(word => keys.includes(word));
        if (!item.hidden) visible += 1;
      }
      count += visible;
      group.hidden = visible === 0;
      group.open = desktop.matches || words.length > 0 || index === 0 || !!group.querySelector('[aria-current="page"]');
    }
    const empty = select("admin-nav-empty");
    if (empty) empty.hidden = count > 0;
  }

  function openNavigation(opener, focusSearch = false) {
    if (!dialog || dialog.open) return;
    navOpener = opener;
    if (search) search.value = "";
    filterNavigation();
    dialog.showModal();
    if (focusSearch || desktop.matches) search?.focus();
  }

  dialog?.addEventListener("close", () => {
    if (navOpener instanceof HTMLElement && document.contains(navOpener)) navOpener.focus();
    navOpener = null;
  });
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  search?.addEventListener("input", filterNavigation);
  search?.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const first = dialog.querySelector("[data-admin-nav-item]:not([hidden]) a");
    if (first) first.click();
  });
  desktop.addEventListener("change", filterNavigation);
  document.querySelectorAll("[data-open-admin-nav]").forEach((button) => {
    button.addEventListener("click", () => openNavigation(button, button.classList.contains("admin-nav-search")));
  });

  function setNotifyOpen(open) {
    notifyMenu?.classList.toggle("is-hidden", !open);
    notifyButton?.setAttribute("aria-expanded", String(open));
  }

  notifyButton?.addEventListener("click", () => setNotifyOpen(notifyMenu.classList.contains("is-hidden")));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setNotifyOpen(false);
      if (dialog?.open) {
        event.preventDefault();
        dialog.close();
      }
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      openNavigation(document.querySelector(".admin-nav-search"), true);
    }
  });
  document.addEventListener("click", (event) => {
    if (notifyMenu && !notifyMenu.contains(event.target) && !notifyButton?.contains(event.target)) setNotifyOpen(false);
  });

  const time = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" });
  async function loadNavigationMeta() {
    try {
      const response = await fetch("/api/admin/navigation-summary");
      if (!response.ok) return;
      const { badges = {}, events = [] } = await response.json();
      document.querySelectorAll(".js-nav-badge").forEach((node) => {
        const value = badges[node.dataset.badgeType];
        node.textContent = Number.isFinite(value) ? value.toLocaleString("ru-RU") : "";
        node.classList.toggle("is-hidden", !Number.isFinite(value) || (!node.hasAttribute("data-keep-zero") && value === 0));
      });
      if (!notifyList || !events.length) return;
      const items = events.slice(0, 5).flatMap((event) => {
        const href = new URL(event.href || "/admin/dashboard", location.origin);
        if (href.origin !== location.origin) return [];
        const node = document.createElement("a");
        node.className = "admin-notify-item";
        node.href = href.href;
        const date = new Date(event.at);
        node.textContent = [event.title, event.slug, Number.isFinite(date.getTime()) ? time.format(date) : ""].filter(Boolean).join(" · ");
        return [node];
      });
      if (items.length) {
        notifyList.replaceChildren(...items);
        notifyDot?.classList.remove("is-hidden");
      }
    } catch {
      // Navigation and shortcuts stay available if the counts cannot load.
    }
  }

  function adaptTables(main) {
    const pending = new Set();
    const process = () => {
      for (const table of pending) {
        if (!main.contains(table) || !table.tHead || table.tHead.rows.length !== 1) continue;
        const headers = Array.from(table.tHead.rows[0].cells);
        if (headers.some(cell => cell.colSpan > 1)) continue;
        table.classList.add("admin-adaptive-table");
        if (!table.hasAttribute("role")) table.setAttribute("role", "table");
        for (const row of table.rows) {
          for (const cell of row.cells) {
            if (cell.colSpan === 1 && cell.tagName === "TD") cell.dataset.columnLabel = headers[cell.cellIndex]?.textContent.trim() || "";
          }
        }
      }
      pending.clear();
    };
    const schedule = (root) => {
      const table = root.closest?.("table");
      if (table) pending.add(table);
      for (const child of root.querySelectorAll?.("table") || []) pending.add(child);
    };
    schedule(main);
    process();
    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.target instanceof Element && mutation.target.closest("table")) schedule(mutation.target);
        for (const node of mutation.addedNodes) if (node instanceof Element) schedule(node);
      }
      process();
    }).observe(main, { childList: true, subtree: true });
  }

  const main = document.querySelector(".admin-main");
  if (main) adaptTables(main);
  filterNavigation();
  void loadNavigationMeta();
})();
