const { Prisma } = require("@prisma/client");
const { prisma } = require("../db/prisma");
const { listDeletedThemeKeys } = require("./theme-configs");
const { findStaticThemePreset } = require("./profile-editor-presets");
const { getSeasonalTheme } = require("./seasonal-themes");

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function resolveTarget(db, rawId, lock = false) {
  const id = String(rawId || "").trim();
  if (id === "default_dark") reject(400, "Базовую тему нельзя удалить.");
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
    if (preset && !(await listDeletedThemeKeys(db)).has(preset.id)) {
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

async function previewThemeDeletion(id) {
  const item = await resolveTarget(prisma, id);
  if (item.shadow) return { ...item, count: 0 };
  const [row] = item.seasonal
    ? await prisma.$queryRaw`SELECT count(*)::int AS count FROM profile_seasonal_themes WHERE theme_key = ${item.key}`
    : await prisma.$queryRaw`SELECT count(*)::int AS count FROM profile_cards WHERE ${cardFilter(item.key)}`;
  return { ...item, count: row.count };
}

function deleteThemePermanently(id, confirmation) {
  return prisma.$transaction(async (tx) => {
    const item = await resolveTarget(tx, id, true);
    const { key, seasonal, customId, shadow } = item;
    if (confirmation?.confirmKey !== key || !Number.isSafeInteger(confirmation.expectedCount)) {
      reject(400, "Подтвердите удаление выбранной темы.");
    }
    let count = 0;
    if (seasonal) {
      count = await tx.$executeRaw`DELETE FROM profile_seasonal_themes WHERE theme_key = ${key}`;
      await tx.$executeRaw`DELETE FROM seasonal_themes WHERE theme_key = ${key}`;
    } else if (!shadow) {
      // Match the per-key lock in unqx_check_card_theme. Do not block saves using other themes.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('unqx.card.theme'), hashtext(${key}))`;
      const inserted = await tx.$executeRaw`
        INSERT INTO unqx_deleted_themes (theme_key) VALUES (${key}) ON CONFLICT DO NOTHING
      `;
      if (!inserted) reject(404, "Тема уже удалена.");
      count = await tx.$executeRaw`
        UPDATE profile_cards SET theme = 'default_dark', custom_color = NULL, updated_at = now()
        WHERE ${cardFilter(key)}
      `;
    }
    if (count !== confirmation.expectedCount) {
      reject(409, "Количество визиток изменилось. Откройте подтверждение ещё раз.");
    }
    if (customId) await tx.$executeRaw`DELETE FROM unqx_theme_configs WHERE id = ${customId}`;
    if (!shadow) {
      await tx.$executeRaw`DELETE FROM unqx_visual_style_labels WHERE style_kind = 'theme' AND style_key = ${key}`;
    }
    return { ...item, count };
  });
}

module.exports = { previewThemeDeletion, deleteThemePermanently };
