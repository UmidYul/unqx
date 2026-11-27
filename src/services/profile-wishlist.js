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

function normalizeContact(input = {}) {
  const requestedPlatform = String(input.contactPlatform ?? input.contact_platform ?? "").trim().toLowerCase();
  const contactPlatform = requestedPlatform === "instagram" ? "instagram" : "telegram";
  const rawUsername = String(input.contactUsername ?? input.contact_username ?? "").trim().replace(/^@+/, "");
  const contactUsername = rawUsername.replace(/[^a-zA-Z0-9._]/g, "").slice(0, 64);
  if (contactUsername) {
    return {
      contactPlatform,
      contactUsername,
      contactUrl: contactPlatform === "instagram"
        ? `https://instagram.com/${contactUsername}`
        : `https://t.me/${contactUsername}`,
    };
  }
  const contactUrl = normalizeUrl(input.contactUrl ?? input.contact_url);
  return contactUrl ? { contactPlatform, contactUsername: "", contactUrl } : null;
}

function normalizeWishlistItem(input = {}) {
  const title = String(input.title || "").trim().slice(0, 140);
  const description = String(input.description || "").trim().slice(0, 600);
  const priceUsd = Number(input.priceUsd ?? input.price_usd);
  const actionLabel = String(input.actionLabel ?? input.action_label ?? "Подарить").trim().slice(0, 48) || "Подарить";
  const contact = normalizeContact(input);
  if (!title || !Number.isFinite(priceUsd) || priceUsd < 0 || !contact) return null;
  return { title, description, priceUsd: Math.round(priceUsd * 100) / 100, actionLabel, ...contact, isVisible: input.isVisible !== false };
}

async function listWishlistItems(ownerId, { visibleOnly = false } = {}) {
  try {
    return await prisma.$queryRawUnsafe(
      `SELECT id, title, description, price_usd AS "priceUsd", action_label AS "actionLabel", contact_platform AS "contactPlatform", contact_username AS "contactUsername", contact_url AS "contactUrl", sort_order AS "sortOrder", is_visible AS "isVisible" FROM profile_wishlist_items WHERE owner_id = $1 ${visibleOnly ? "AND is_visible = true" : ""} ORDER BY sort_order ASC, created_at ASC`,
      ownerId,
    );
  } catch (error) {
    // A rolling deploy must not make public profiles unavailable before this migration reaches the database.
    if (error?.code === "42P01" || /profile_wishlist_items/.test(String(error?.message || ""))) return [];
    throw error;
  }
}

module.exports = { MAX_WISHLIST_ITEMS, normalizeWishlistItem, listWishlistItems };
