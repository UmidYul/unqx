const { Prisma } = require("@prisma/client");
const { prisma } = require("../db/prisma");
const { TARGETS, ID_PATTERN } = require("./cabinet-notifications");

const PLANS = ["all", "none", "premium"];
const STATUSES = ["all", "active", "blocked", "deactivated"];
const PAGE_SIZE = 25;

function normalizeAudience(input) {
  const { plan = "all", status = "active" } = input || {};
  if (!PLANS.includes(plan) || !STATUSES.includes(status)) return null;
  return { plan, status };
}

function normalizeDraft(input) {
  const audience = normalizeAudience(input);
  const { id, revision, title, body, target = "" } = input || {};
  if (!audience || typeof id !== "string" || !ID_PATTERN.test(id)
    || !Number.isInteger(revision) || revision < 0
    || typeof title !== "string" || !title.trim() || title.trim().length > 120
    || typeof body !== "string" || !body.trim() || body.trim().length > 512
    || !TARGETS.includes(target)) return null;

  return { ...audience, id, revision, title: title.trim(), body: body.trim(), target };
}

function recipients({ plan, status }) {
  return Prisma.sql`
    SELECT id FROM users
    WHERE status IN ('active', 'blocked', 'deactivated')
      AND (${status} = 'all' OR status::text = ${status})
      AND (${plan} = 'all' OR (${plan} = 'none' AND plan = 'none')
        OR (${plan} = 'premium' AND plan IN ('basic', 'premium')))
  `;
}

async function estimateRecipients(audience) {
  const [row] = await prisma.$queryRaw`SELECT count(*)::int AS count FROM (${recipients(audience)}) users`;
  return row.count;
}

async function listBroadcasts(page) {
  const rows = await prisma.$queryRaw`
    SELECT id, title, body, target, plan, account_status AS status, revision,
      to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "updatedAt",
      to_char(sent_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "sentAt",
      recipient_count AS "recipientCount"
    FROM notification_broadcasts
    ORDER BY COALESCE(sent_at, updated_at) DESC, id DESC
    LIMIT ${PAGE_SIZE + 1} OFFSET ${(page - 1) * PAGE_SIZE}
  `;
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

async function saveBroadcast(draft, actor) {
  const { id, revision, title, body, target, plan, status } = draft;
  const rows = revision === 0
    ? await prisma.$queryRaw`
      INSERT INTO notification_broadcasts (id, title, body, target, plan, account_status, created_by)
      VALUES (${id}::uuid, ${title}, ${body}, ${target}, ${plan}, ${status}, ${actor})
      ON CONFLICT (id) DO NOTHING RETURNING revision
    `
    : await prisma.$queryRaw`
      UPDATE notification_broadcasts SET title = ${title}, body = ${body}, target = ${target},
        plan = ${plan}, account_status = ${status}, updated_at = now(), revision = revision + 1
      WHERE id = ${id}::uuid AND sent_at IS NULL AND revision = ${revision}
      RETURNING revision
    `;
  return rows[0] || null;
}

async function sendBroadcast({ id, revision, count }) {
  return prisma.$transaction(async (tx) => {
    const [draft] = await tx.$queryRaw`
      SELECT * FROM notification_broadcasts WHERE id = ${id}::uuid FOR UPDATE
    `;
    if (!draft) return { error: "Черновик не найден." };
    if (draft.sent_at) return { count: draft.recipient_count };
    if (draft.revision !== revision) return { error: "Черновик изменился. Откройте его снова." };

    const audience = { plan: draft.plan, status: draft.account_status };
    const data = JSON.stringify({ target: draft.target });
    const key = `broadcast:${id}`;
    const [result] = await tx.$queryRaw`
      WITH audience AS (${recipients(audience)}),
      size AS (SELECT count(*)::int AS total FROM audience),
      sent AS (
        INSERT INTO notifications (user_id, type, title, body, data, event_key)
        SELECT audience.id, 'broadcast', ${draft.title}, ${draft.body}, ${data}::jsonb, ${key}
        FROM audience, size WHERE size.total = ${count}
        RETURNING id, user_id
      ), queued AS (
        INSERT INTO telegram_notification_outbox (notification_id, chat_id, linked_at)
        SELECT sent.id, owner.telegram_chat_id, owner.telegram_notifications_linked_at
        FROM sent JOIN users owner ON owner.id = sent.user_id
        WHERE owner.status = 'active' AND owner.notifications_enabled
          AND owner.telegram_chat_id IS NOT NULL AND owner.telegram_notifications_linked_at IS NOT NULL
        ON CONFLICT DO NOTHING
      )
      SELECT size.total, (SELECT count(*)::int FROM sent) AS inserted FROM size
    `;
    if (result.total !== count) {
      return { error: "Аудитория изменилась. Проверьте обновлённое число получателей.", count: result.total };
    }

    await tx.$executeRaw`
      UPDATE notification_broadcasts
      SET sent_at = now(), recipient_count = ${result.inserted}
      WHERE id = ${id}::uuid
    `;
    return { count: result.inserted };
  }, { timeout: 30000 });
}

module.exports = { normalizeAudience, normalizeDraft, estimateRecipients, listBroadcasts, saveBroadcast, sendBroadcast };
