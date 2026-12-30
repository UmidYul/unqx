const { prisma } = require("../db/prisma");

const ID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ACTIVITY = ["tap", "visit", "follow", "post_like", "post_comment"];
const PAYMENTS = ["credit_due", "credit_overdue"];
const TARGETS = ["", "overview", "card", "posts", "credit", "settings"];
const PAGE_SIZE = 25;
const localDate = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short" });
const amountFormat = new Intl.NumberFormat("ru-RU");

async function createActivity(db, { ownerId, actorId, type, postId, commentId, tapId, ownerSlug, visitorSlug, source, notifyTelegram = false, guestKey }) {
  if (!ownerId || ownerId === actorId) return;
  const eventKey = tapId
    ? `visit:${tapId}`
    : commentId
      ? `comment:${commentId}`
      : `like:${postId}:${actorId}`;
  const title = {
    post_like: "Новый лайк",
    post_comment: "Новый комментарий",
    tap: "Новый просмотр визитки",
  }[type];
  const data = JSON.stringify({ actorId, postId, ownerSlug, visitorSlug, source });

  return db.$executeRaw`
    WITH created AS (
      INSERT INTO notifications (user_id, type, title, body, data, event_key)
      SELECT owner.id, ${type}, ${title},
        CASE
          WHEN ${type} = 'post_like' THEN COALESCE(actor.name, 'Пользователь') || ' поставил(а) лайк вашему посту.'
          WHEN ${type} = 'post_comment' THEN COALESCE(actor.name, 'Пользователь') || ' прокомментировал(а) ваш пост.'
          WHEN actor.id IS NULL THEN 'Гость открыл вашу визитку.'
          ELSE actor.name || ' открыл(а) вашу визитку.'
        END, ${data}::jsonb || jsonb_build_object('actorName', actor.name), ${eventKey}
      FROM users owner
      LEFT JOIN LATERAL (
        SELECT id, COALESCE(NULLIF(btrim(display_name), ''),
          NULLIF(btrim(concat_ws(' ', first_name, last_name)), ''), 'Пользователь') AS name
        FROM users WHERE id::text = ${actorId || null}
      ) actor ON true
      WHERE owner.id::text = ${ownerId}
      ON CONFLICT (user_id, event_key) DO NOTHING
      RETURNING id, user_id, type
    )
    INSERT INTO telegram_notification_outbox (notification_id, chat_id, linked_at, dedupe_key)
    SELECT created.id, owner.telegram_chat_id, owner.telegram_notifications_linked_at,
      'visit:' || owner.id || ':' || ${ownerSlug || ""} || ':' || CASE
        WHEN actor.id IS NULL OR ${visitorSlug || null}::text IS NULL THEN
          'guest:' || ${guestKey || "anonymous"} || ':' || floor(extract(epoch FROM now()) / 900)::text
        ELSE actor.id || ':' || floor(extract(epoch FROM now()) / 1800)::text
      END
    FROM created
    JOIN users owner ON owner.id = created.user_id
    LEFT JOIN users actor ON actor.id::text = ${actorId || null}
      AND actor.status = 'active' AND actor.show_in_directory
    WHERE ${notifyTelegram} AND created.type = 'tap'
      AND owner.status = 'active' AND owner.notifications_enabled
      AND owner.telegram_chat_id IS NOT NULL AND owner.telegram_notifications_linked_at IS NOT NULL
    ON CONFLICT DO NOTHING
  `;
}

async function addCreditReminders(userId) {
  await prisma.$executeRaw`
    INSERT INTO notifications (user_id, type, title, data, event_key)
    SELECT c.user_id,
      CASE WHEN p.due_date < now() OR p.status = 'overdue' THEN 'credit_overdue' ELSE 'credit_due' END,
      CASE WHEN p.due_date < now() OR p.status = 'overdue' THEN 'Платёж просрочен' ELSE 'Скоро платёж по кредиту' END,
      jsonb_build_object('amount', p.amount, 'dueDate', p.due_date, 'slug', c.slug),
      'credit:' || p.id || CASE WHEN p.due_date < now() OR p.status = 'overdue' THEN ':overdue' ELSE ':due' END
    FROM credit_payments p
    JOIN credits c ON c.id = p.credit_id
    WHERE c.user_id::text = ${userId}
      AND c.status IN ('active', 'overdue')
      AND p.status IN ('pending', 'overdue')
      AND p.due_date <= now() + interval '3 days'
    ON CONFLICT (user_id, event_key) DO NOTHING
  `;
}

function serializeNotice(row) {
  const data = row.data || {};
  const type = row.type;
  let body = row.body || "";
  let target = "";
  if (PAYMENTS.includes(type)) {
    const dueDate = new Date(data.dueDate);
    if (Number.isFinite(dueDate.getTime()) && Number.isFinite(data.amount)) {
      body = `${amountFormat.format(data.amount)} сум · UNQ ${data.slug} · срок ${localDate.format(dueDate)}`;
    }
    target = "credit";
  } else if (type === "post_like" || type === "post_comment") {
    target = "posts";
  } else if (type === "tap" || type === "visit") {
    target = "overview";
    if (!row.event_key && data.visitorSlug) body = `${data.visitorSlug} открыл(а) вашу визитку.`;
  } else if (type === "follow") {
    target = "community";
  } else if (TARGETS.includes(data.target)) {
    target = data.target;
  }
  return {
    id: row.id,
    type,
    title: type === "tap" ? "Новый просмотр визитки" : row.title,
    body,
    actorName: data.actorName || data.followerName || data.visitorSlug || "",
    createdAt: row.created_at,
    read: row.read,
    target,
    postId: target === "posts" && ID_PATTERN.test(data.postId || "") ? data.postId : null,
  };
}

async function listNotifications(userId, { category, cursor, summary }) {
  if (!cursor) await addCreditReminders(userId);
  const counts = async () => {
    const [row] = await prisma.$queryRaw`
      SELECT count(*)::int AS unread
      FROM notifications WHERE user_id = ${userId}::uuid AND read = false
    `;
    return row.unread;
  };
  if (summary) return { unread: await counts() };

  const [rows, unread] = await Promise.all([
    prisma.$queryRaw`
      SELECT notice.id, notice.type, notice.title, notice.body, notice.data,
        notice.read, notice.event_key,
        to_char(notice.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at
      FROM notifications notice
      WHERE notice.user_id = ${userId}::uuid
        AND (${category} = 'all'
          OR (${category} = 'activity' AND notice.type = ANY(${ACTIVITY}::text[]))
          OR (${category} = 'payments' AND notice.type = ANY(${PAYMENTS}::text[]))
          OR (${category} = 'unqx' AND notice.type <> ALL(${[...ACTIVITY, ...PAYMENTS]}::text[])))
        AND (${cursor}::uuid IS NULL OR (notice.created_at, notice.id) < (
          SELECT created_at, id FROM notifications
          WHERE id = ${cursor}::uuid AND user_id = ${userId}::uuid
        ))
      ORDER BY notice.created_at DESC, notice.id DESC
      LIMIT ${PAGE_SIZE + 1}
    `,
    counts(),
  ]);
  const items = rows.slice(0, PAGE_SIZE).map(serializeNotice);
  return { items, unread, nextCursor: rows.length > PAGE_SIZE ? items.at(-1).id : null };
}

async function markNotificationsRead(userId, id = null) {
  await prisma.$executeRaw`
    UPDATE notifications SET read = true
    WHERE user_id = ${userId}::uuid AND read = false
      AND (${id}::uuid IS NULL OR id = ${id}::uuid)
  `;
}

module.exports = { createActivity, listNotifications, markNotificationsRead, ID_PATTERN, TARGETS };
