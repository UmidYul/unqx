const { prisma } = require("../db/prisma");

const MAX_WISHLIST_ITEMS = 12;

function normalizeUrl(value) {
  const raw = String(value || "").trim();
  try {
    const url = new URL(raw);
    return ["https:", "http:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

function normalizeWishlistItem(input = {}) {
  const title = String(input.title || "").trim().slice(0, 140);
  const description = String(input.description || "").trim().slice(0, 600);
  const priceUsd = Number(input.priceUsd ?? input.price_usd);
  const actionLabel = String(input.actionLabel ?? input.action_label ?? "Подарить").trim().slice(0, 48) || "Подарить";
  const contactUrl = normalizeUrl(input.contactUrl ?? input.contact_url);
  if (!title || !Number.isFinite(priceUsd) || priceUsd < 0 || !contactUrl) return null;
  return { title, description, priceUsd: Math.round(priceUsd * 100) / 100, actionLabel, contactUrl, isVisible: input.isVisible !== false };
}

async function listWishlistItems(ownerId, { visibleOnly = false } = {}) {
  try {
    return await prisma.$queryRawUnsafe(
      `SELECT id, title, description, price_usd AS "priceUsd", action_label AS "actionLabel", contact_url AS "contactUrl", sort_order AS "sortOrder", is_visible AS "isVisible" FROM profile_wishlist_items WHERE owner_id = $1 ${visibleOnly ? "AND is_visible = true" : ""} ORDER BY sort_order ASC, created_at ASC`,
      ownerId,
    );
  } catch (error) {
    // A rolling deploy must not make public profiles unavailable before this migration reaches the database.
    if (error?.code === "42P01" || /profile_wishlist_items/.test(String(error?.message || ""))) return [];
    throw error;
  }
}

module.exports = { MAX_WISHLIST_ITEMS, normalizeWishlistItem, listWishlistItems };
