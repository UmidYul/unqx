const { createHash, randomBytes } = require("node:crypto");
const { prisma } = require("../db/prisma");
const { env } = require("../config/env");

const digest = (token) => createHash("sha256").update(token).digest("hex");

async function getOrderOperator() {
  const [operator] = await prisma.$queryRaw`
    SELECT chat_id AS "chatId", username, linked_at AS "linkedAt"
    FROM telegram_order_operator WHERE singleton AND chat_id IS NOT NULL
  `;
  return operator || null;
}

async function createOrderOperatorLink() {
  const bot = String(env.TELEGRAM_BOT_USERNAME || "").replace(/^@/, "");
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET || !/^[a-z0-9_]{5,32}$/i.test(bot)) return null;
  const token = randomBytes(24).toString("base64url");
  await prisma.$executeRaw`
    INSERT INTO telegram_order_operator (token_hash, expires_at)
    VALUES (${digest(token)}, now() + interval '5 minutes')
    ON CONFLICT (singleton) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at
  `;
  return 'https://t.me/' + bot + '?start=orders_' + token;
}

async function linkOrderOperator(token, chatId, username) {
  if (!env.TELEGRAM_WEBHOOK_SECRET || !/^[a-zA-Z0-9_-]{32}$/.test(token) || !/^[1-9]\d{0,19}$/.test(chatId)) return false;
  const handle = /^[A-Za-z0-9_]{1,32}$/.test(username || "") ? username : null;
  const changed = await prisma.$executeRaw`
    UPDATE telegram_order_operator SET chat_id = ${chatId}, username = ${handle},
      linked_at = now(), token_hash = NULL, expires_at = NULL
    WHERE singleton AND token_hash = ${digest(token)} AND expires_at > now()
  `;
  return changed === 1;
}

async function unlinkOrderOperator() {
  await prisma.$executeRaw`DELETE FROM telegram_order_operator WHERE singleton`;
}

module.exports = { getOrderOperator, createOrderOperatorLink, linkOrderOperator, unlinkOrderOperator };
