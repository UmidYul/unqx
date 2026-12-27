const { Prisma } = require("@prisma/client");
const { listDeletedThemeKeys } = require("./theme-configs");
const { findStaticThemePreset } = require("./profile-editor-presets");
const { getSeasonalTheme } = require("./seasonal-themes");

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function resolveTarget(db, rawId, lock = false, deleted) {
  const id = String(rawId || "").trim();
  if (id === "default_dark") reject(400, "Базовая тема должна оставаться доступной.");
  const rowLock = lock ? Prisma.sql`FOR UPDATE` : Prisma.empty;
  const season = getSeasonalTheme(id);
  if (season) {
    const [row] = await db.$queryRaw`SELECT theme_key FROM seasonal_themes WHERE theme_key = ${id} ${rowLock}`;
    if (row) return { key: id, title: season.title, seasonal: true };
  } else if (/^\d+$/.test(id) && Number.isSafeInteger(Number(id))) {
    const [row] = await db.$queryRaw`
      SELECT id, theme_key AS key, title FROM unqx_theme_configs WHERE id = ${Number(id)} ${rowLock}
    `;
    if (row) {
      // An old custom config can share a built-in key. It never owned the built-in theme's cards.
      const shadow = Boolean(findStaticThemePreset(row.key) || getSeasonalTheme(row.key) || row.key === "royal_ivory");
      return { key: row.key, title: row.title, customId: row.id, shadow };
    }
  } else {
    const preset = findStaticThemePreset(id);
    if (preset && !(deleted ?? await listDeletedThemeKeys(db)).has(preset.id)) {
      const [label] = await db.$queryRaw`
        SELECT display_name AS title FROM unqx_visual_style_labels
        WHERE style_kind = 'theme' AND style_key = ${preset.id} ${rowLock}
      `;
      return { key: preset.id, title: label?.title || preset.label };
    }
  }
  reject(404, "Тема не найдена.");
}

function cardFilter(key) {
  return key === "sage_luxe"
    ? Prisma.sql`theme::text IN ('sage_luxe', 'royal_ivory')`
    : Prisma.sql`theme::text = ${key}`;
}

module.exports = { resolveTarget, cardFilter };
