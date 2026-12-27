const { Prisma } = require("@prisma/client");
const { prisma } = require("../db/prisma");
const { ID_PATTERN } = require("./cabinet-notifications");

// Resolve the current primary UNQ every time. A private or paused primary handle
// must never fall back to a secondary UNQ or to the free profile code.
const publicCards = Prisma.sql`
  FROM users u
  JOIN profile_cards c ON c.owner_id = u.id
  LEFT JOIN LATERAL (
    SELECT full_slug, status FROM slugs
    WHERE owner_id = u.id AND status IN ('approved', 'active', 'private', 'paused')
    ORDER BY is_primary DESC, created_at, id LIMIT 1
  ) s ON true
  WHERE u.status = 'active' AND (
    s.status IN ('approved', 'active') OR
    (s.full_slug IS NULL AND u.free_profile_code IS NOT NULL AND u.free_profile_disabled_at IS NULL
      AND u.free_profile_status = 'active')
  )
`;
const fields = Prisma.sql`
  u.id::text AS "targetId", c.name, c.avatar_url AS "avatarUrl",
  COALESCE(s.full_slug, u.free_profile_code) AS slug
`;

async function searchMentionAccounts(ownerId, query) {
  const term = typeof query === "string" ? query.trim().replace(/^[@#/]+/, "").trim() : "";
  if (!term || term.length > 120) return [];
  const unq = term.toUpperCase();
  return prisma.$queryRaw`
    SELECT ${fields} ${publicCards}
      AND u.id <> ${ownerId}::uuid
      AND (COALESCE(s.full_slug, u.free_profile_code) = ${unq} OR
        (u.show_in_directory AND (
          lower(u.login) = lower(${term}) OR lower(u.username) = lower(${term}) OR
          (length(${term}) >= 2 AND strpos(lower(c.name), lower(${term})) > 0)
        )))
    ORDER BY (COALESCE(s.full_slug, u.free_profile_code) = ${unq}) DESC,
      (lower(u.login) = lower(${term})) DESC NULLS LAST, c.name, u.id
    LIMIT 8
  `;
}

async function readCardMention(ownerId, editor = false, db = prisma) {
  try {
    const [row] = await db.$queryRaw`
      SELECT m.label, target.* FROM profile_card_mentions m
      LEFT JOIN LATERAL (SELECT ${fields} ${publicCards} AND u.id = m.target_id) target ON true
      WHERE m.owner_id = ${ownerId}::uuid
    `;
    if (!row) return null;
    if (!row.slug) return editor ? { unavailable: true } : null;
    const { targetId, ...publicData } = row;
    return editor ? row : publicData;
  } catch (error) {
    if (error.code === "42P01" || error.meta?.code === "42P01") return null;
    throw error;
  }
}

class MentionError extends Error {}

async function saveCardMention(tx, ownerId, input) {
  if (input === undefined) return;
  if (input === null) {
    await tx.$executeRaw`DELETE FROM profile_card_mentions WHERE owner_id = ${ownerId}::uuid`;
    return;
  }
  const targetId = typeof input?.targetId === "string" ? input.targetId.toLowerCase() : "";
  const label = typeof input?.label === "string" ? input.label.replace(/\s+/gu, " ").trim() : "";
  if (!ID_PATTERN.test(targetId) || targetId === ownerId.toLowerCase()) {
    throw new MentionError("Выберите другой аккаунт.");
  }
  if (!label || Array.from(label).length > 24 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(label)) {
    throw new MentionError("Подпись должна содержать от 1 до 24 символов.");
  }
  const count = await tx.$executeRaw`
    INSERT INTO profile_card_mentions (owner_id, target_id, label)
    SELECT ${ownerId}::uuid, u.id, ${label} ${publicCards} AND u.id = ${targetId}::uuid
    ON CONFLICT (owner_id) DO UPDATE SET target_id = EXCLUDED.target_id, label = EXCLUDED.label
  `;
  if (!count) throw new MentionError("Эта визитка недоступна. Выберите другой аккаунт.");
}

module.exports = { readCardMention, searchMentionAccounts, saveCardMention, MentionError };
