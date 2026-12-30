const { createHash, randomBytes } = require("node:crypto");
const { prisma, prismaPool } = require("../db/prisma");
const { env } = require("../config/env");
const { absoluteUrl } = require("../utils/url");
const { linkOrderOperator } = require("./telegram-order-operator");
const { sendTelegramMessage } = require("./telegram");

const LINK_TOKEN = /^[A-Za-z0-9_-]{32}$/;
const SETTINGS_URL = "/profile#overview/security";
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

// Use the existing account id as a stable key for one pending invitation.
// pg infers parameter types from the columns on both UUID and older text schemas.
async function createTelegramLink(userId) {
  const username = String(env.TELEGRAM_BOT_USERNAME || "").replace(/^@+/, "").trim();
  if (!env.TELEGRAM_BOT_TOKEN || (env.NODE_ENV === "production" && !env.TELEGRAM_WEBHOOK_SECRET)
    || !/^[A-Za-z0-9_]{5,32}$/.test(username)) return null;

  const token = randomBytes(24).toString("base64url");
  const store = () => prismaPool.query(`
    INSERT INTO telegram_link_tokens (id, user_id, token, created_at, expires_at)
    SELECT $1, $2, $3, now(), now() + interval '10 minutes'
    FROM users WHERE id = $4 AND status = 'active' AND telegram_notifications_linked_at IS NULL
    ON CONFLICT (id) DO UPDATE SET token = excluded.token, created_at = now(),
      expires_at = excluded.expires_at, used_at = NULL
    WHERE telegram_link_tokens.user_id = excluded.user_id
  `, [userId, userId, tokenHash(token), userId]);
  let result;
  try {
    result = await store();
  } catch (error) {
    if (error.code !== "42P01" || !error.message.includes("telegram_link_tokens")) throw error;
    // Older installations may lack the auxiliary table from migration 011.
    await prismaPool.query(`
      CREATE TABLE IF NOT EXISTS telegram_link_tokens (
        id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token varchar(120) NOT NULL UNIQUE, expires_at timestamptz NOT NULL,
        used_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    result = await store();
  }
  return result.rowCount ? `https://t.me/${username}?start=link_${token}` : null;
}

async function confirmTelegramLink(token, chatId, username) {
  if (!LINK_TOKEN.test(token)) return "expired";
  try {
    // Lock and consume the invitation in the same statement that links the chat.
    const { rows: [result] } = await prismaPool.query(`
      WITH invitation AS (
        SELECT id, user_id, used_at FROM telegram_link_tokens
        WHERE token = $1 AND expires_at > now() FOR UPDATE
      ), linked AS (
        UPDATE users AS u SET telegram_chat_id = $2,
          telegram_username = COALESCE(NULLIF(u.telegram_username, ''), $3),
          telegram_notifications_linked_at = now(), notifications_enabled = true, updated_at = now()
        FROM invitation AS i
        WHERE u.id::text = i.user_id::text AND u.status = 'active'
          AND u.telegram_notifications_linked_at IS NULL AND i.used_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM users WHERE telegram_chat_id = $2 AND id <> u.id)
        RETURNING i.id
      ), consumed AS (
        UPDATE telegram_link_tokens SET used_at = now()
        WHERE id IN (SELECT id FROM linked) RETURNING id
      )
      SELECT CASE
        WHEN EXISTS (SELECT 1 FROM consumed) THEN 'linked'
        WHEN i.used_at IS NOT NULL AND u.telegram_chat_id = $2
          AND u.telegram_notifications_linked_at IS NOT NULL THEN 'linked'
        WHEN i.used_at IS NULL AND EXISTS (SELECT 1 FROM users WHERE telegram_chat_id = $2) THEN 'occupied'
        ELSE 'expired'
      END AS status
      FROM invitation i JOIN users u ON u.id::text = i.user_id::text AND u.status = 'active'
    `, [tokenHash(token), chatId, username]);
    return result?.status || "expired";
  } catch (error) {
    if (error.code === "23505") return "occupied";
    throw error;
  }
}

async function unlinkTelegram({ userId = null, chatId = null }) {
  if (!userId && !chatId) return false;
  const result = await prismaPool.query(`
    WITH unlinked AS (
      UPDATE users SET telegram_chat_id = NULL, telegram_notifications_linked_at = NULL,
        notifications_enabled = false, updated_at = now()
      WHERE ${userId ? "id" : "telegram_chat_id"} = $1
      RETURNING id
    ), revoked AS (
      DELETE FROM telegram_link_tokens WHERE user_id::text IN (SELECT id::text FROM unlinked)
    )
    SELECT id FROM unlinked
  `, [userId || chatId]);
  return result.rowCount > 0;
}

async function handleTelegramPrivateMessage(message) {
  const chatId = String(message?.chat?.id || "");
  if (message?.chat?.type !== "private" || message.from?.is_bot || !/^\d{1,20}$/.test(chatId)
    || chatId !== String(message.from?.id || "")) return;

  const [command, parameter] = String(message.text || "").trim().split(/\s+/);
  let text;
  if (/^\/stop(?:@[A-Za-z0-9_]+)?$/i.test(command)) {
    await unlinkTelegram({ chatId });
    text = "<b>Уведомления UNQX отключены</b>\n\nПодключить их снова можно в настройках аккаунта.";
  } else if (/^\/start(?:@[A-Za-z0-9_]+)?$/i.test(command)) {
    if (parameter?.startsWith("orders_")) {
      const linked = await linkOrderOperator(parameter.slice(7), chatId, message.from.username);
      await sendTelegramMessage({
        chatId,
        text: linked
          ? "<b>Заявки UNQX подключены</b>\n\nСюда будут приходить заявки на номера и Premium, а также уведомления о новых аккаунтах. Одобряйте платные заявки после проверки оплаты."
          : "Ссылка истекла или уже использована. Создайте новую в админке UNQX.",
        disableLinkPreview: true,
      });
      return;
    }
    if (parameter?.startsWith("link_")) {
      const username = /^[A-Za-z0-9_]{1,64}$/.test(message.from.username || "") ? message.from.username : null;
      const result = await confirmTelegramLink(parameter.slice(5), chatId, username);
      text = {
        linked: "<b>Telegram подключён к UNQX</b>\n\nСюда будут приходить сообщения о просмотрах визитки и объявления UNQX. Чтобы отключить доставку, отправь /stop.",
        expired: "Ссылка для подключения истекла или уже использована. Получи новую в настройках UNQX.",
        occupied: "Этот Telegram уже подключён к другому аккаунту UNQX. Отключи его там или отправь /stop и получи новую ссылку.",
      }[result];
    } else if (!parameter || parameter === "notify") {
      const user = await prisma.user.findFirst({
        where: { telegramChatId: chatId, status: "active", telegramNotificationsLinkedAt: { not: null } },
        select: { notificationsEnabled: true },
      });
      text = user?.notificationsEnabled
        ? "<b>Уведомления UNQX подключены</b>\n\nЗдесь будут появляться визиты и объявления. Чтобы отключить доставку, отправь /stop."
        : "<b>Уведомления UNQX</b>\n\nОткрой «Профиль → Telegram», нажми «Подключить уведомления», затем «Старт» в этом чате.";
    }
  }
  if (!text) return;

  await sendTelegramMessage({
    chatId,
    text,
    inlineButtonText: "Настройки Telegram в UNQX",
    inlineButtonUrl: absoluteUrl(SETTINGS_URL),
    disableLinkPreview: true,
  });
}

module.exports = { createTelegramLink, unlinkTelegram, handleTelegramPrivateMessage };
