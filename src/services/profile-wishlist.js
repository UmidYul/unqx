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
  const id = String(input.id || "").trim();
  const title = String(input.title || "").trim().slice(0, 140);
  const description = String(input.description || "").trim().slice(0, 600);
  const priceUsd = Number(input.priceUsd ?? input.price_usd);
  const actionLabel = String(input.actionLabel ?? input.action_label ?? "Подарить").trim().slice(0, 48) || "Подарить";
  const contact = normalizeContact(input);
  const isFulfilled = input.isFulfilled === true || input.is_fulfilled === true;
  const fulfilledBy = String(input.fulfilledBy ?? input.fulfilled_by ?? "").trim().slice(0, 120);
  if (!title || !Number.isFinite(priceUsd) || priceUsd < 0 || !contact) return null;
  return { id: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ? id : "", title, description, priceUsd: Math.round(priceUsd * 100) / 100, actionLabel, ...contact, isFulfilled, fulfilledBy: isFulfilled ? fulfilledBy : "", isVisible: input.isVisible !== false };
}

async function listWishlistItems(ownerId, { visibleOnly = false, viewerUserId = "" } = {}) {
  try {
    return await prisma.$queryRawUnsafe(
      `SELECT w.id, w.title, w.description, w.price_usd AS "priceUsd", w.action_label AS "actionLabel", w.contact_platform AS "contactPlatform", w.contact_username AS "contactUsername", w.contact_url AS "contactUrl", w.is_fulfilled AS "isFulfilled", w.fulfilled_by AS "fulfilledBy", w.sort_order AS "sortOrder", w.is_visible AS "isVisible", COUNT(l.user_id)::integer AS "likesCount", BOOL_OR(l.user_id = NULLIF($2, '')::uuid) AS "viewerHasLiked" FROM profile_wishlist_items w LEFT JOIN profile_wishlist_item_likes l ON l.wishlist_item_id = w.id WHERE w.owner_id = $1 ${visibleOnly ? "AND w.is_visible = true" : ""} GROUP BY w.id ORDER BY w.sort_order ASC, w.created_at ASC`,
      ownerId, viewerUserId || "",
    );
  } catch (error) {
    // A rolling deploy must not make public profiles unavailable before this migration reaches the database.
    if (["42P01", "42703"].includes(error?.code)) return [];
    throw error;
  }
}

module.exports = { MAX_WISHLIST_ITEMS, normalizeWishlistItem, listWishlistItems };
