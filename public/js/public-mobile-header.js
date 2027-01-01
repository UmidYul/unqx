(() => {
  const header = document.querySelector("[data-public-mobile-header]");
  const toggle = header?.querySelector("[data-menu-toggle]");
  const menu = header?.querySelector("[data-mobile-menu]");
  if (!toggle || !menu) return;

  // Safari exposes one root canvas at both scroll boundaries. Keep the
  // header tint at the top and use the page colour below the footer.
  function syncScrollEdge() {
    document.documentElement.toggleAttribute("data-page-scrolled", window.scrollY > 0);
  }
  syncScrollEdge();
  window.addEventListener("pageshow", syncScrollEdge);
  window.addEventListener("scroll", syncScrollEdge, { passive: true });

  function setOpen(open) {
    menu.inert = !open;
    menu.toggleAttribute("data-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  }

  toggle.addEventListener("click", () => setOpen(menu.inert));
  menu.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (!menu.inert && !header.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || menu.inert) return;
    setOpen(false);
    toggle.focus();
  });
  window.matchMedia("(min-width: 768px)").addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
})();
