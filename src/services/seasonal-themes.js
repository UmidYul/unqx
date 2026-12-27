const { Prisma } = require("@prisma/client");
const { prisma } = require("../db/prisma");
const { canUseTheme } = require("./theme-configs");

const SEASONAL_THEMES = new Map([
  ["doomsday_2026", Object.freeze({
    key: "doomsday_2026",
    title: "Doomsday 2026",
    description: "Доктор Дум, зелёный плащ и свет витража.",
    coverUrl: "/assets/themes/doomsday-2026/cover.png",
  })],
  ["winter_2027", Object.freeze({
    key: "winter_2027",
    title: "Зима 2027",
    description: "Красная палитра и плавный снег.",
    coverUrl: "/assets/themes/winter-2027/cover.png",
  })],
]);

function getSeasonalTheme(key) {
  return SEASONAL_THEMES.get(key) || null;
}

function isSeasonalTheme(key) {
  return SEASONAL_THEMES.has(key);
}

function isMissingSeasonalThemeStorage(error) {
  return error?.code === "42P01" || error?.meta?.code === "42P01";
}

async function listSeasonalThemes({ ownerId = null, includeInactive = false } = {}) {
  try {
    const rows = await prisma.$queryRaw`
      SELECT theme.theme_key AS key, theme.active,
        NOT unqx_theme_allowed(theme.theme_key, NULL) AS restricted,
        selection.theme_key IS NOT NULL AS selected
      FROM seasonal_themes theme
      LEFT JOIN profile_seasonal_themes selection
        ON selection.theme_key = theme.theme_key AND selection.owner_id = ${ownerId}::uuid
      WHERE ${includeInactive} OR (theme.active AND unqx_theme_allowed(theme.theme_key, ${ownerId}::uuid))
      ORDER BY theme.theme_key
    `;
    return rows.filter(({ key }) => isSeasonalTheme(key)).map((row) => ({
      ...SEASONAL_THEMES.get(row.key), active: row.active, selected: row.selected,
      ...(includeInactive ? { restricted: row.restricted } : {}),
    }));
  } catch (error) {
    if (!includeInactive && isMissingSeasonalThemeStorage(error)) return [];
    throw error;
  }
}

async function findActiveSeasonalTheme(ownerId, previewKey = null) {
  if (!ownerId || (previewKey && !isSeasonalTheme(previewKey))) return null;
  const selection = previewKey
    ? Prisma.sql`theme_key = ${previewKey}`
    : Prisma.sql`theme_key = (SELECT theme_key FROM profile_seasonal_themes WHERE owner_id = ${ownerId}::uuid)`;
  try {
    const [row] = await prisma.$queryRaw`
      SELECT theme_key AS key FROM seasonal_themes WHERE active AND ${selection} AND unqx_theme_allowed(theme_key, ${ownerId}::uuid)
    `;
    return SEASONAL_THEMES.get(row?.key) || null;
  } catch (error) {
    if (isMissingSeasonalThemeStorage(error)) return null;
    throw error;
  }
}

function clearProfileSeasonalTheme(db, ownerId) {
  return db.$executeRaw`DELETE FROM profile_seasonal_themes WHERE owner_id = ${ownerId}::uuid`;
}

async function setProfileSeasonalTheme(ownerId, key) {
  return prisma.$transaction(async (tx) => {
    // Use the same lock as the card editor when a regular theme is published.
    const [owner] = await tx.$queryRaw`
      SELECT id FROM users WHERE id = ${ownerId}::uuid AND status = 'active' FOR UPDATE
    `;
    if (!owner) return "account-unavailable";
    if (key === null) {
      await clearProfileSeasonalTheme(tx, ownerId);
      return "applied";
    }

    const [theme] = await tx.$queryRaw`
      SELECT active FROM seasonal_themes WHERE theme_key = ${key} FOR SHARE
    `;
    if (!theme?.active) return "season-ended";
    if (!await canUseTheme(key, ownerId, tx)) return "theme-restricted";
    const count = await tx.$executeRaw`
      INSERT INTO profile_seasonal_themes (owner_id, theme_key)
      SELECT owner_id, ${key} FROM profile_cards WHERE owner_id = ${ownerId}::uuid
      ON CONFLICT (owner_id) DO UPDATE SET theme_key = EXCLUDED.theme_key
    `;
    return count ? "applied" : "no-card";
  });
}

async function setSeasonalThemeActive(key, active) {
  return prisma.$transaction(async (tx) => {
    const [theme] = await tx.$queryRaw`
      UPDATE seasonal_themes SET active = ${active} WHERE theme_key = ${key}
      RETURNING theme_key AS key, active
    `;
    if (!theme) return null;
    const restored = active ? 0 : await tx.$executeRaw`
      DELETE FROM profile_seasonal_themes WHERE theme_key = ${key}
    `;
    return { ...SEASONAL_THEMES.get(theme.key), active: theme.active, restored };
  });
}

module.exports = {
  getSeasonalTheme,
  isSeasonalTheme,
  listSeasonalThemes,
  findActiveSeasonalTheme,
  clearProfileSeasonalTheme,
  setProfileSeasonalTheme,
  setSeasonalThemeActive,
};
