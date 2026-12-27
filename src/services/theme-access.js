const { prisma } = require("../db/prisma");
const { resolveTarget, cardFilter } = require("./theme-target");
const { lookupSubscriptionUsers } = require("./admin-subscriptions");

function reject(status, message, detail = {}) {
  throw Object.assign(new Error(message), { status, ...detail });
}

async function accessTarget(db, id, lock = false) {
  const item = await resolveTarget(db, id, lock);
  if (item.shadow || item.key === "default_dark") reject(400, "Используйте основную тему с этим ключом.");
  return item;
}

async function getThemeAccess(id) {
  const { key, seasonal } = await accessTarget(prisma, id);
  const [row] = await prisma.$queryRaw`
    SELECT a.restricted, a.revision, ARRAY(
      SELECT owner_id::text FROM unqx_theme_grants WHERE theme_key = a.theme_key
    ) AS ids FROM unqx_theme_access a WHERE a.theme_key = ${key}
  `;
  const users = await lookupSubscriptionUsers(prisma, "", row?.ids ?? []);
  return { key, seasonal: Boolean(seasonal), restricted: row?.restricted ?? false, revision: row?.revision ?? 0, users };
}

async function updateThemeAccess(id, input) {
  const { restricted, ownerIds, revision, confirmReset = 0 } = input || {};
  if (typeof restricted !== "boolean" || !Number.isSafeInteger(revision) || revision < 0 ||
      !Number.isSafeInteger(confirmReset) || confirmReset < 0 || !Array.isArray(ownerIds) ||
      ownerIds.some(id => typeof id !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id))) {
    reject(400, "Проверьте режим доступа и список аккаунтов.");
  }
  const ids = [...new Set(ownerIds.map(id => id.toLowerCase()))];
  return prisma.$transaction(async tx => {
    const { key, seasonal } = await accessTarget(tx, id, true);
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('unqx.card.theme'), hashtext(${key}))`;
    const [current] = await tx.$queryRaw`SELECT revision FROM unqx_theme_access WHERE theme_key = ${key}`;
    if ((current?.revision ?? 0) !== revision) reject(409, "Доступ уже изменён. Откройте список заново.");
    const [deleted] = await tx.$queryRaw`SELECT 1 FROM unqx_deleted_themes WHERE theme_key = ${key}`;
    if (deleted) reject(404, "Тема удалена.");

    await tx.$executeRaw`
      INSERT INTO unqx_theme_access (theme_key, restricted) VALUES (${key}, ${restricted})
      ON CONFLICT (theme_key) DO UPDATE SET restricted = EXCLUDED.restricted, revision = unqx_theme_access.revision + 1
    `;
    await tx.$executeRaw`DELETE FROM unqx_theme_grants WHERE theme_key = ${key}`;
    if (ids.length) {
      const count = await tx.$executeRaw`
        INSERT INTO unqx_theme_grants (theme_key, owner_id)
        SELECT ${key}, id FROM users WHERE id = ANY(${ids}::uuid[]) AND status <> 'deleted'
      `;
      if (count !== ids.length) reject(400, "Один из аккаунтов недоступен. Проверьте список.");
    }

    // Roll back the entire edit if the administrator has not confirmed its actual impact.
    let reset = 0;
    if (restricted) {
      reset = seasonal
        ? await tx.$executeRaw`
            DELETE FROM profile_seasonal_themes WHERE theme_key = ${key} AND NOT unqx_theme_allowed(${key}, owner_id)
          `
        : await tx.$executeRaw`
            UPDATE profile_cards SET theme = 'default_dark', custom_color = NULL, updated_at = now()
            WHERE ${cardFilter(key)} AND NOT unqx_theme_allowed(${key}, owner_id)
          `;
      if (reset > 0 && reset !== confirmReset) {
        reject(409, "Подтвердите смену оформления визиток.", { reset });
      }
    }
    return { key, restricted, revision: revision + 1, reset };
  }, { timeout: 30000 });
}

module.exports = { getThemeAccess, updateThemeAccess };
