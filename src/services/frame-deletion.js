const { Prisma } = require("@prisma/client");
const { prisma } = require("../db/prisma");
const { findStaticFramePreset } = require("./profile-editor-presets");

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

function validateIds(ids) {
  if (!Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) {
    reject(400, "Выберите одну или несколько разных рамок.");
  }
  for (const id of ids) {
    if (id === "none") reject(400, "Вариант без рамки нельзя удалить.");
    if (typeof id !== "string" || findStaticFramePreset(id)?.id !== id) reject(404, "Рамка не найдена.");
  }
}

async function previewFrameDeletions(ids) {
  validateIds(ids);
  const rows = await prisma.$queryRaw`
    SELECT f.key, l.display_name AS title, count(c.avatar_frame)::int AS count
    FROM unnest(ARRAY[${Prisma.join(ids)}]::text[]) AS f(key)
    LEFT JOIN unqx_visual_style_labels l ON l.style_kind = 'frame' AND l.style_key = f.key
    LEFT JOIN profile_cards c ON c.avatar_frame = f.key
    WHERE NOT EXISTS (SELECT FROM unqx_deleted_frames d WHERE d.frame_key = f.key)
    GROUP BY f.key, l.display_name
  `;
  if (rows.length !== ids.length) reject(404, "Рамка уже удалена. Обновите список.");
  const byKey = new Map(rows.map((row) => [row.key, row]));
  return ids.map((key) => {
    const { title, count } = byKey.get(key);
    return { id: key, key, title: title || findStaticFramePreset(key).label, count };
  });
}

async function deleteFramesPermanently(items) {
  const keys = Array.isArray(items) && items.map((item) => item?.id);
  validateIds(keys);
  for (const { id, confirmKey, expectedCount } of items) {
    if (id !== confirmKey || !Number.isSafeInteger(expectedCount) || expectedCount < 0) {
      reject(400, "Подтвердите удаление выбранных рамок.");
    }
  }

  return prisma.$transaction(async (tx) => {
    // Use a consistent order for overlapping batch selections.
    for (const key of keys.sort()) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('unqx.card.frame'), hashtext(${key}))`;
    }
    const inserted = await tx.$executeRaw`
      INSERT INTO unqx_deleted_frames (frame_key) SELECT unnest(ARRAY[${Prisma.join(keys)}]::text[])
      ON CONFLICT DO NOTHING
    `;
    if (inserted !== keys.length) reject(404, "Рамка уже удалена. Обновите список.");

    const result = [];
    for (const { id: key, expectedCount } of items) {
      const count = await tx.$executeRaw`
        UPDATE profile_cards SET avatar_frame = 'none', updated_at = now() WHERE avatar_frame = ${key}
      `;
      if (count !== expectedCount) reject(409, "Число визиток изменилось. Проверьте его и подтвердите удаление ещё раз.");
      result.push({ key, count });
    }
    await tx.$executeRaw`
      DELETE FROM unqx_visual_style_labels WHERE style_kind = 'frame' AND style_key IN (${Prisma.join(keys)})
    `;
    return result;
  }, { timeout: 30000 });
}

module.exports = { previewFrameDeletions, deleteFramesPermanently };
