/**
 * Конфиг «официальных» префиксов UNQ задаётся в админке (platform_settings, группа official_unq)
 * и пробрасывается в window.__UNQ_OFFICIAL_CLIENT_CONFIG из partial order-modal.
 */
(function () {
  function escHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizePrefixes(list) {
    const arr = Array.isArray(list) ? list : [];
    const out = [];
    const seen = new Set();
    for (const item of arr) {
      const L = String(item || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 3);
      if (L.length === 3 && !seen.has(L)) {
        seen.add(L);
        out.push(L);
      }
    }
    return out.length ? out : ["DAV", "PPP", "PAA", "UZB"];
  }

  function buildApi(cfg) {
    const raw = cfg && typeof cfg === "object" ? cfg : {};
    const PREFIXES = normalizePrefixes(raw.prefixes);
    const SET = new Set(PREFIXES);
    const purchaseTitle = String(raw.purchaseNoticeTitle || "Официальная серия");
    const purchaseBody = String(
      raw.purchaseNoticeBody ||
        "Такой UNQ можно приобрести только после согласования с администрацией и руководством UNQX.",
    );

    function normalizeLettersThree(value) {
      return String(value || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 3);
    }

    function isOfficialLetters(letters) {
      const L = normalizeLettersThree(letters);
      return L.length === 3 && SET.has(L);
    }

    function isOfficialSlug(slug) {
      const m = String(slug || "")
        .toUpperCase()
        .replace(/\s/g, "")
        .match(/^([A-Z]{3})[0-9]{3}$/);
      return m ? SET.has(m[1]) : false;
    }

    function renderPurchaseNoticeHtml() {
      return `<div class="official-purchase">
        <span class="official-purchase-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">
            <path d="M2.5 7 12 2.5 21.5 7v1H2.5zM5 11v6m4.67-6v6m4.66-6v6M19 11v6M3.5 19.5h17M2 22h20"/>
          </svg>
        </span>
        <p class="official-purchase-title">${escHtml(purchaseTitle)}</p>
        <p class="official-purchase-copy">${escHtml(purchaseBody)}</p>
      </div>`;
    }

    return {
      PREFIXES: PREFIXES.slice(),
      isOfficialLetters,
      isOfficialSlug,
      renderPurchaseNoticeHtml,
    };
  }

  function applyConfig(cfg) {
    window.UNQOfficialLetters = buildApi(cfg);
  }

  const inline = window.__UNQ_OFFICIAL_CLIENT_CONFIG;
  if (inline != null && typeof inline === "object") {
    applyConfig(inline);
  } else {
    applyConfig(null);
    fetch("/api/cards/official-unq-public-config", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        if (payload && typeof payload === "object") {
          applyConfig(payload);
        }
      })
      .catch(() => {});
  }
})();
