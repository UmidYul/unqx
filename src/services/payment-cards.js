// Requisite pages (/payment/<publicSlug>): rules shared by the admin API, the profile API
// and the public page.

const MAX_PAYMENT_METHODS = 12;

// Methods backfilled from the old buttons column may keep the requisite in href or url.
function getPaymentMethodValue(method) {
  const source = method && typeof method === "object" ? method : {};
  return String(source.value || source.requisite || source.href || source.url || "").trim().slice(0, 240);
}

function normalizePaymentCardMethods(rawMethods) {
  const source = Array.isArray(rawMethods) ? rawMethods : [];
  const out = [];
  for (const item of source) {
    if (out.length >= MAX_PAYMENT_METHODS) break;
    const obj = item && typeof item === "object" ? item : {};
    const label = String(obj.label || "").trim().slice(0, 80);
    const value = getPaymentMethodValue(obj);
    const note = String(obj.note || "").trim().slice(0, 240);
    if (!label && !value && !note) continue;
    out.push({
      id: String(obj.id || `${Date.now()}_${Math.random()}`).slice(0, 60),
      type: String(obj.type || "other").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "other",
      label: label || "Реквизит",
      value,
      note,
      isActive: obj.isActive === false ? false : true,
    });
  }
  return out;
}

module.exports = {
  MAX_PAYMENT_METHODS,
  getPaymentMethodValue,
  normalizePaymentCardMethods,
};
