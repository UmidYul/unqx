const { prisma } = require("../db/prisma");
const { env } = require("../config/env");
const { absoluteUrl } = require("../utils/url");
const { createActivity, ID_PATTERN, TARGETS } = require("./cabinet-notifications");
const { getActivePublicHandle, getFreeProfileUserSelect, PUBLIC_HANDLE_SLUG_STATUSES } = require("./public-handle");
const { escapeHtml, sendTelegramMessage } = require("./telegram");

const BATCH_SIZE = 20;
const CONCURRENCY = 4;
const MAX_ATTEMPTS = 5;
let processing = false;
let pending = false;

// Only wake the sender when the durable outbox actually accepted a new visit.
async function recordVisitActivity(visit) {
  const queued = await createActivity(prisma, { ...visit, type: "tap" });
  if (queued) {
    void processTelegramNotifications().catch(error => {
      console.error("[telegram] visit delivery failed", { code: error.code });
    });
  }
}

async function findPublicVisitor(actorId) {
  if (typeof actorId !== "string" || !ID_PATTERN.test(actorId)) return null;
  const user = await prisma.user.findFirst({
    where: { id: actorId, status: "active", showInDirectory: true },
    select: {
      displayName: true,
      firstName: true,
      lastName: true,
      profileCard: { select: { name: true } },
      ...getFreeProfileUserSelect(),
      slugs: {
        where: { status: { in: PUBLIC_HANDLE_SLUG_STATUSES } },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        select: { fullSlug: true, status: true, isPrimary: true },
      },
    },
  });
  const handle = getActivePublicHandle(user);
  if (handle?.status !== "active") return null;

  const name = String(user.profileCard?.name || user.displayName || [user.firstName, user.lastName].filter(Boolean).join(" ")).trim();
  return { name: name || handle.value, url: absoluteUrl(handle.href) };
}

async function buildTelegramNotification(notice) {
  const data = notice.data || {};
  if (notice.type === "broadcast") {
    const target = data.target && TARGETS.includes(data.target) ? data.target : "notifications";
    return {
      text: `📣 <b>${escapeHtml(notice.title)}</b>\n\n${escapeHtml(notice.body)}`,
      inlineButtonText: "Открыть UNQX",
      inlineButtonUrl: absoluteUrl(`/profile#${target}`),
    };
  }

  const visitor = data.visitorSlug ? await findPublicVisitor(data.actorId) : null;
  const card = data.ownerSlug ? ` <code>${escapeHtml(data.ownerSlug)}</code>` : "";
  const who = visitor
    ? `Вашу визитку${card} посмотрел(а) <a href="${escapeHtml(visitor.url)}">${escapeHtml(visitor.name)}</a>.\n${escapeHtml(visitor.url)}`
    : `Вашу визитку${card} посмотрел гость.`;
  return {
    text: `👁 <b>Новый просмотр визитки</b>\n\n${who}`,
    inlineButtonText: visitor ? "Открыть визитку посетителя" : "Открыть уведомления",
    inlineButtonUrl: visitor?.url || absoluteUrl("/profile#notifications"),
  };
}

async function deliver(job) {
  const [notice] = await prisma.$queryRaw`
    SELECT n.type, n.title, n.body, n.data, q.chat_id AS "chatId"
    FROM telegram_notification_outbox q
    JOIN notifications n ON n.id = q.notification_id
    JOIN users owner ON owner.id = n.user_id
    WHERE q.notification_id = ${job.id}::uuid AND q.attempts = ${job.attempts}
      AND owner.telegram_chat_id = q.chat_id
      AND owner.telegram_notifications_linked_at = q.linked_at
      AND owner.status = 'active' AND owner.notifications_enabled
  `;
  if (!notice) return;
  const content = await buildTelegramNotification(notice);
  await sendTelegramMessage({ chatId: notice.chatId, ...content, disableLinkPreview: true });
}

async function processDelivery(job) {
  let retrySeconds = null;
  try {
    await deliver(job);
  } catch (error) {
    const status = error?.status;
    if (job.attempts < MAX_ATTEMPTS && (!status || status === 429 || status >= 500)) {
      retrySeconds = Math.max(30 * 2 ** (job.attempts - 1), Number(error.retryAfter) || 0);
    }
    if (status !== 403) {
      console.warn("[telegram] notification delivery failed", { notificationId: job.id, status, retrySeconds });
    }
  }

  await prisma.$executeRaw`
    UPDATE telegram_notification_outbox
    SET available_at = CASE WHEN ${retrySeconds}::int IS NULL THEN NULL
      ELSE now() + ${retrySeconds}::int * interval '1 second' END
    WHERE notification_id = ${job.id}::uuid AND attempts = ${job.attempts}
  `;
}

async function processTelegramNotifications() {
  if (!env.TELEGRAM_BOT_TOKEN) return;
  if (processing) {
    pending = true;
    return;
  }
  processing = true;
  try {
    do {
      pending = false;
      await processBatch();
    } while (pending);
  } finally {
    processing = false;
  }
}

async function processBatch() {
  const jobs = await prisma.$queryRaw`
    WITH ready AS (
      SELECT notification_id FROM telegram_notification_outbox
      WHERE available_at <= now() AND attempts < ${MAX_ATTEMPTS}
      ORDER BY available_at, notification_id
      LIMIT ${BATCH_SIZE} FOR UPDATE SKIP LOCKED
    )
    UPDATE telegram_notification_outbox q
    SET available_at = now() + interval '2 minutes', attempts = q.attempts + 1
    FROM ready WHERE q.notification_id = ready.notification_id
    RETURNING q.notification_id AS id, q.attempts::int AS attempts
  `;
  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    const results = await Promise.allSettled(jobs.slice(i, i + CONCURRENCY).map(processDelivery));
    for (const result of results) {
      if (result.status === "rejected") {
        console.error("[telegram] could not save notification delivery status", result.reason);
      }
    }
  }
}

module.exports = { recordVisitActivity, processTelegramNotifications, buildTelegramNotification };
