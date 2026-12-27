const { prisma } = require("../db/prisma");
const { listDeletedThemeKeys } = require("./theme-configs");
const { resolveTarget, cardFilter } = require("./theme-target");

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function previewThemeDeletion(id, deleted) {
  const item = await resolveTarget(prisma, id, false, deleted);
  if (item.shadow) return { ...item, count: 0 };
  const [row] = item.seasonal
    ? await prisma.$queryRaw`SELECT count(*)::int AS count FROM profile_seasonal_themes WHERE theme_key = ${item.key}`
    : await prisma.$queryRaw`SELECT count(*)::int AS count FROM profile_cards WHERE ${cardFilter(item.key)}`;
  return { ...item, count: row.count };
}

async function deleteTarget(tx, id, confirmation, deleted) {
  const item = await resolveTarget(tx, id, true, deleted);
  const { key, seasonal, customId, shadow } = item;
  if (confirmation?.confirmKey !== key || !Number.isSafeInteger(confirmation.expectedCount)) {
    reject(400, "Подтвердите удаление выбранной темы.");
  }
  let count = 0;
  if (seasonal) {
    await tx.$executeRaw`INSERT INTO unqx_deleted_themes (theme_key) VALUES (${key}) ON CONFLICT DO NOTHING`;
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
    await tx.$executeRaw`DELETE FROM unqx_theme_access WHERE theme_key = ${key}`;
    await tx.$executeRaw`DELETE FROM unqx_visual_style_labels WHERE style_kind = 'theme' AND style_key = ${key}`;
  }
  return { ...item, count };
}

function deleteThemePermanently(id, confirmation) {
  return prisma.$transaction((tx) => deleteTarget(tx, id, confirmation));
}

function validateSelection(ids) {
  if (!Array.isArray(ids) || !ids.length) reject(400, "Выберите темы для удаления.");
  const seen = new Set();
  for (const id of ids) {
    if (typeof id !== "string" || !/^(?:[a-z][a-z0-9_]*|[1-9]\d*)$/.test(id) || seen.has(id)) {
      reject(400, "Неверный или повторяющийся идентификатор темы.");
    }
    if (id === "default_dark") reject(400, "Базовую тему нельзя удалить.");
    seen.add(id);
  }
}

async function previewThemeDeletions(ids) {
  validateSelection(ids);
  const deleted = await listDeletedThemeKeys();
  const items = [];
  for (const id of ids) {
    items.push({ id, ...await previewThemeDeletion(id, deleted) });
  }
  return items;
}

async function deleteThemesPermanently(items) {
  validateSelection(Array.isArray(items) && items.map((item) => item?.id));
  // Acquire the same per-theme locks in the same order for overlapping selections.
  const ordered = [...items].sort((a, b) => a.id.localeCompare(b.id));
  return prisma.$transaction(async (tx) => {
    const deleted = await listDeletedThemeKeys(tx);
    const results = [];
    for (const item of ordered) {
      results.push(await deleteTarget(tx, item.id, item, deleted));
    }
    return results;
  }, { timeout: 30000 });
}

module.exports = { previewThemeDeletion, deleteThemePermanently, previewThemeDeletions, deleteThemesPermanently };
