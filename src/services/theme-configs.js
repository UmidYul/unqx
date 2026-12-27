const { prisma } = require("../db/prisma");

const THEME_KEY_RE = /^[a-z][a-z0-9_]{1,79}$/;

function isThemeConfigStorageMissing(error) {
  const message = String(error?.message || "");
  return error?.code === "P2021" || error?.code === "P2022" || /unqx_theme_configs/i.test(message);
}

function normalizeThemeKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}

function normalizeTitle(value, fallback) {
  const title = String(value || "").trim();
  return (title || fallback || "Custom Theme").slice(0, 160);
}

function mapThemeRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id || 0),
    key: String(row.themeKey || row.theme_key || ""),
    title: String(row.title || ""),
    cardBgOverlay: String(row.cardBgOverlay || row.card_bg_overlay || ""),
    config: row.configJson || row.config_json || {},
    overlaySvg: String(row.overlaySvg || row.overlay_svg || ""),
    primaryIconSvg: String(row.primaryIconSvg || row.primary_icon_svg || ""),
    secondaryIconSvg: String(row.secondaryIconSvg || row.secondary_icon_svg || ""),
    status: String(row.status || "active"),
    isActive: row.isActive ?? row.is_active ?? true,
    cacheVersion: Number(row.cacheVersion || row.cache_version || 1) || 1,
    createdAt: row.createdAt || row.created_at || null,
    updatedAt: row.updatedAt || row.updated_at || null,
  };
}

// The catalog only needs a swatch. Large SVGs are loaded for the selected card alone.
async function listThemeConfigs() {
  try {
    const rows = await prisma.$queryRaw`
      SELECT id, theme_key AS key, title, status, is_active AS "isActive", config_json->>'cardBg' AS "cardBg"
      FROM unqx_theme_configs ORDER BY updated_at DESC, id DESC
    `;
    return rows;
  } catch (error) {
    if (isThemeConfigStorageMissing(error)) return [];
    throw error;
  }
}

async function findPublicThemeConfigByKey(themeKey) {
  const key = normalizeThemeKey(themeKey);
  if (!THEME_KEY_RE.test(key)) return null;
  try {
    const rows = await prisma.$queryRaw`
      SELECT id, theme_key AS "themeKey", title, card_bg_overlay AS "cardBgOverlay",
             config_json AS "configJson", overlay_svg AS "overlaySvg",
             primary_icon_svg AS "primaryIconSvg", secondary_icon_svg AS "secondaryIconSvg",
             status, is_active AS "isActive", cache_version AS "cacheVersion",
             created_at AS "createdAt", updated_at AS "updatedAt"
      FROM unqx_theme_configs
      WHERE theme_key = ${key}
        AND status IN ('active', 'public')
        AND NOT EXISTS (
          SELECT 1 FROM unqx_deleted_themes deleted WHERE deleted.theme_key = unqx_theme_configs.theme_key
        )
      LIMIT 1
    `;
    return mapThemeRow(Array.isArray(rows) ? rows[0] : null);
  } catch (error) {
    if (isThemeConfigStorageMissing(error)) return null;
    throw error;
  }
}

async function updateThemeConfigTitle(id, displayName) {
  const numericId = Math.trunc(Number(id || 0));
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
  const title = normalizeTitle(displayName, "");
  const rows = await prisma.$queryRaw`
    UPDATE unqx_theme_configs
    SET title = ${title},
        cache_version = cache_version + 1,
        updated_at = now()
    WHERE id = ${numericId}
      AND NOT EXISTS (
        SELECT 1 FROM unqx_deleted_themes deleted WHERE deleted.theme_key = unqx_theme_configs.theme_key
      )
    RETURNING id, theme_key AS key, title, is_active AS "isActive"
  `;
  return rows[0] || null;
}

async function setThemeConfigActive(id, isActive) {
  const numericId = Math.trunc(Number(id || 0));
  if (!Number.isSafeInteger(numericId) || numericId <= 0) return null;
  const rows = await prisma.$queryRaw`
    UPDATE unqx_theme_configs
    SET is_active = ${Boolean(isActive)},
        cache_version = cache_version + 1,
        updated_at = now()
    WHERE id = ${numericId}
      AND NOT EXISTS (
        SELECT 1 FROM unqx_deleted_themes deleted WHERE deleted.theme_key = unqx_theme_configs.theme_key
      )
    RETURNING id, theme_key AS key, title, is_active AS "isActive"
  `;
  return rows[0] || null;
}

async function listDeletedThemeKeys(db = prisma) {
  try {
    const rows = await db.$queryRaw`SELECT theme_key AS key FROM unqx_deleted_themes`;
    return new Set(rows.map(({ key }) => key));
  } catch (error) {
    // Keep existing editors readable during rollout. A deletion transaction must fail closed.
    if (db === prisma && (error.code === "42P01" || error.meta?.code === "42P01")) return new Set();
    throw error;
  }
}

// A null owner receives the public catalog, never another account's grants.
async function restrictedThemeKeys(ownerId = null) {
  const rows = await prisma.$queryRaw`
    SELECT theme_key AS key FROM unqx_theme_access
    WHERE restricted AND NOT unqx_theme_allowed(theme_key, ${ownerId}::uuid)
  `;
  return new Set(rows.map(row => row.key));
}

async function canUseTheme(key, ownerId, db = prisma) {
  if (!key || key === "default_dark") return true;
  const canonical = key === "royal_ivory" ? "sage_luxe" : key;
  const [row] = await db.$queryRaw`SELECT unqx_theme_allowed(${canonical}, ${ownerId}::uuid) AS allowed`;
  return row?.allowed === true;
}

module.exports = {
  restrictedThemeKeys,
  canUseTheme,
  listDeletedThemeKeys,
  findPublicThemeConfigByKey,
  listThemeConfigs,
  setThemeConfigActive,
  updateThemeConfigTitle,
};
