(function initLeaderboard() {
  const filters = document.querySelector(".leaderboard-controls");
  filters?.addEventListener("change", () => filters.requestSubmit());

  const buttons = Array.from(document.querySelectorAll("[data-share-slug]"));
  if (!buttons.length) return;

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    }
  }

  buttons.forEach((button) => {
    button.addEventListener("click", async () => {
      const slug = button.getAttribute("data-share-slug") || "UNQ";
      const rank = button.getAttribute("data-share-rank") || "?";
      const text = `Я на #${rank} в лидерборде по просмотрам.\nМоя визитка: unqx.uz/${slug}`;
      const ok = await copyText(text);
      window.UNQToast.show(ok ? "Скопировано в буфер обмена" : "Не удалось скопировать текст", ok ? "success" : "error");
    });
  });
})();
