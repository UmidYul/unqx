(() => {
  const search = document.querySelector("[data-p2p-search]");
  search?.elements.namedItem("sort")?.addEventListener("change", () => search.requestSubmit());

  const sale = document.querySelector("[data-p2p-sell]");
  if (!sale) return;
  const price = sale.elements.namedItem("price");
  const payout = sale.elements.namedItem("payout");
  const money = new Intl.NumberFormat("ru-RU");
  const updatePayout = () => {
    const value = price.value.trim().replace(/\s/g, "");
    const amount = /^\d{1,13}$/.test(value) ? BigInt(value) : 0n;
    payout.value = amount > 0n && amount <= 9_000_000_000_000n
      ? money.format(amount) + " сум"
      : "Укажите цену";
  };
  price.addEventListener("input", updatePayout);
  updatePayout();
})();
