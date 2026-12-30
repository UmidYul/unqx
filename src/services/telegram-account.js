const { createHash, randomBytes } = require("node:crypto");
const { prisma } = require("../db/prisma");
const { env } = require("../config/env");
const { absoluteUrl } = require("../utils/url");
const { linkOrderOperator } = require("./telegram-order-operator");
const { sendTelegramMessage } = require("./telegram");

const LINK_TOKEN = /^[A-Za-z0-9_-]{32}$/;
const SETTINGS_URL = "/profile#overview/security";
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

async function createTelegramLink(userId) {
  const username = String(env.TELEGRAM_BOT_USERNAME || "").replace(/^@+/, "").trim();
  if (!env.TELEGRAM_BOT_TOKEN || (env.NODE_ENV === "production" && !env.TELEGRAM_WEBHOOK_SECRET) || !/^[A-Za-z0-9_]{5,32}$/.test(username)) return null;

  const token = randomBytes(24).toString("base64url");
  return prisma.$transaction(async (tx) => {
    const [user] = await tx.$queryRaw`
      SELECT id FROM users WHERE id = ${userId}::uuid AND status = 'active' FOR UPDATE
    `;
    if (!user) return null;
    await tx.$executeRaw`DELETE FROM telegram_link_tokens WHERE user_id = ${userId}::uuid`;
    await tx.$executeRaw`
      INSERT INTO telegram_link_tokens (user_id, token, expires_at)
      VALUES (${userId}::uuid, ${tokenHash(token)}, now() + interval '10 minutes')
    `;
    return `https://t.me/${username}?start=link_${token}`;
  });
}

async function confirmTelegramLink(token, chatId, username) {
  if (!LINK_TOKEN.test(token)) return "expired";
  const hash = tokenHash(token);
  try {
    return await prisma.$transaction(async (tx) => {
      const [link] = await tx.$queryRaw`
        SELECT user_id AS "userId" FROM telegram_link_tokens
        WHERE token = ${hash} AND expires_at > now()
      `;
      if (!link) return "expired";
      const [owner] = await tx.$queryRaw`
        SELECT telegram_chat_id AS "chatId", telegram_notifications_linked_at AS "linkedAt"
        FROM users WHERE id = ${link.userId}::uuid AND status = 'active' FOR UPDATE
      `;
      if (!owner) return "expired";
      const [pending] = await tx.$queryRaw`
        SELECT used_at AS "usedAt" FROM telegram_link_tokens
        WHERE token = ${hash} AND expires_at > now()
      `;
      if (!pending) return "expired";
      if (pending.usedAt) return owner.chatId === chatId && owner.linkedAt ? "linked" : "expired";

      const [other] = await tx.$queryRaw`
        SELECT id FROM users WHERE telegram_chat_id = ${chatId} AND id <> ${link.userId}::uuid
      `;
      if (other) return "occupied";

      await tx.$executeRaw`
        UPDATE users SET telegram_chat_id = ${chatId},
          telegram_username = COALESCE(NULLIF(telegram_username, ''), ${username}),
          telegram_notifications_linked_at = now(), notifications_enabled = true, updated_at = now()
        WHERE id = ${link.userId}::uuid
      `;
      await tx.$executeRaw`UPDATE telegram_link_tokens SET used_at = now() WHERE token = ${hash}`;
      return "linked";
    });
  } catch (error) {
    if (error.code === "P2002" || error.meta?.code === "23505") return "occupied";
    throw error;
  }
}

async function unlinkTelegram({ userId = null, chatId = null }) {
  if (!userId && !chatId) return false;
  return prisma.$transaction(async (tx) => {
    const [user] = await tx.$queryRaw`
      UPDATE users SET telegram_chat_id = NULL, telegram_notifications_linked_at = NULL,
        notifications_enabled = false, updated_at = now()
      WHERE (${userId}::uuid IS NOT NULL AND id = ${userId}::uuid)
         OR (${chatId}::text IS NOT NULL AND telegram_chat_id = ${chatId})
      RETURNING id
    `;
    if (!user) return false;
    await tx.$executeRaw`DELETE FROM telegram_link_tokens WHERE user_id = ${user.id}::uuid`;
    return true;
  });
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
