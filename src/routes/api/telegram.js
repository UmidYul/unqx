const express = require("express");

const { asyncHandler } = require("../../middleware/async");
const { env } = require("../../config/env");
const { prisma } = require("../../db/prisma");
const { getOrderOperator } = require("../../services/telegram-order-operator");
const { sendTelegramCallbackAnswer, buildTelegramOrderKeyboard } = require("../../services/telegram");
const { handleTelegramPrivateMessage } = require("../../services/telegram-account");
const { applyOrderStatusTransition } = require("../../services/order-status-transition");
const { safeSecretEqual } = require("../../utils/secrets");

const router = express.Router();
const CALLBACK_TTL_MS = 1000 * 60 * 30;
const processedCallbacks = new Map();

function normalizeTelegramAction(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  if (normalized === "contacted") return "contacted";
  if (normalized === "paid") return "paid";
  if (normalized === "approved" || normalized === "rejected") return normalized;
  return null;
}

function canApplyTelegramStatus(currentStatus, nextStatus) {
  const current = String(currentStatus || "").toLowerCase();
  if (!["new", "contacted", "paid"].includes(current)) {
    return false;
  }
  if (nextStatus === "contacted") {
    return current === "new";
  }
  if (nextStatus === "paid") {
    return current === "new" || current === "contacted";
  }
  return nextStatus === "approved" || nextStatus === "rejected";
}

function parseOrderAction(value) {
  const match = String(value || "").match(/^ord:(contacted|paid|approved|rejected):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
  if (!match) return null;
  return {
    action: normalizeTelegramAction(match[1]),
    orderId: String(match[2]),
  };
}

function resolveWebhookSecretState(req) {
  const configuredSecret = String(env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  if (!configuredSecret) {
    return {
      authorized: env.NODE_ENV !== "production",
      misconfigured: env.NODE_ENV === "production",
    };
  }

  const headerSecret = String(req.get("x-telegram-bot-api-secret-token") || "").trim();
  const candidates = [headerSecret].filter(Boolean);
  return {
    authorized: candidates.some((candidate) => safeSecretEqual(candidate, configuredSecret)),
    misconfigured: false,
  };
}

function cleanupProcessedCallbacks() {
  const now = Date.now();
  for (const [callbackId, at] of processedCallbacks.entries()) {
    if (!Number.isFinite(at) || now - at > CALLBACK_TTL_MS) {
      processedCallbacks.delete(callbackId);
    }
  }
}

async function isAllowedOperator(callback) {
  const chat = callback.message?.chat;
  if (!env.TELEGRAM_WEBHOOK_SECRET || chat?.type !== "private" || callback.from?.is_bot ||
      !callback.from?.id || String(chat.id) !== String(callback.from.id)) return false;
  const operator = await getOrderOperator();
  return operator?.chatId === String(chat.id);
}

async function updateTelegramOrderMessageKeyboard({ chatId, messageId, orderId, status }) {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId || !messageId || !orderId) {
    return null;
  }

  const endpoint = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/editMessageReplyMarkup`;
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(4000),
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: String(chatId),
      message_id: Number(messageId),
      reply_markup: {
        inline_keyboard: buildTelegramOrderKeyboard(orderId, status),
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Telegram editMessageReplyMarkup failed with ${response.status}`);
  }

  return response.json().catch(() => null);
}

async function applyOrderActionFromTelegram({ orderId, nextStatus, operatorId }) {
  const notePrefixByStatus = {
    contacted: "Контакт отмечен через Telegram",
    paid: "Оплата отмечена через Telegram",
    approved: "Активация подтверждена через Telegram",
    rejected: "Заявка отклонена администратором",
  };

  const currentOrder = await prisma.slugRequest.findUnique({
    where: { id: orderId },
    select: { status: true },
  });
  if (!currentOrder) {
    return { ok: false, code: "ORDER_NOT_FOUND", message: "Заявка не найдена", status: null };
  }
  if (!canApplyTelegramStatus(currentOrder.status, nextStatus)) {
    return {
      ok: false,
      code: "INVALID_STATUS_TRANSITION",
      message: "Заявка уже обработана или срок действия истёк.",
      status: String(currentOrder.status || "").toLowerCase(),
    };
  }

  try {
    const notePrefix = notePrefixByStatus[nextStatus] || "Обновлено через Telegram";
    await applyOrderStatusTransition({
      orderId,
      status: nextStatus,
      adminNote: notePrefix,
      adminActor: `tg:${operatorId}`,
      source: "telegram_callback",
    });
    const message = { approved: "Заявка одобрена", rejected: "Заявка отклонена" }[nextStatus] || notePrefix;
    return { ok: true, message, status: nextStatus };
  } catch (error) {
    if (error?.code === "ORDER_NOT_FOUND") {
      return { ok: false, code: error.code, message: "Заявка не найдена", status: null };
    }
    if (error?.code === "INVALID_STATUS_TRANSITION") {
      return {
        ok: false,
        code: error.code,
        message: error.message,
        status: null,
      };
    }
    throw error;
  }
}

async function handleTelegramWebhook(req, res) {
  const update = req.body && typeof req.body === "object" ? req.body : {};
  const updateId = Number(update.update_id || 0);
  console.info("[telegram-webhook] update received", {
    updateId: Number.isFinite(updateId) && updateId > 0 ? updateId : null,
    keys: Object.keys(update).slice(0, 10),
    hasCallbackQuery: Boolean(update.callback_query),
  });
  const callback = update.callback_query;
  if (callback && typeof callback === "object") {
    console.info("[telegram-webhook] callback received", {
      callbackId: String(callback.id || "").trim(),
      chatId: String(callback?.message?.chat?.id || "").trim(),
      fromId: String(callback?.from?.id || "").trim(),
      data: String(callback.data || "").slice(0, 120),
    });
  }

  const secretState = resolveWebhookSecretState(req);
  if (!secretState.authorized) {
    console.warn("[telegram-webhook] rejected: invalid secret", {
      misconfiguredSecret: secretState.misconfigured,
      hasHeaderSecret: Boolean(req.get("x-telegram-bot-api-secret-token")),
    });
    res.status(secretState.misconfigured ? 503 : 401).json({ ok: false, error: "Unauthorized webhook" });
    return;
  }

  if (!callback || typeof callback !== "object") {
    await handleTelegramPrivateMessage(update.message);
    res.json({ ok: true });
    return;
  }

  const callbackQueryId = String(callback.id || "").trim();
  const chat = callback?.message?.chat && typeof callback.message.chat === "object" ? callback.message.chat : null;
  const chatId = String(chat?.id || "").trim();
  const operatorId = String(callback?.from?.id || "").trim() || "unknown";
  const messageId = Number(callback?.message?.message_id || 0);
  const parsed = parseOrderAction(callback.data);

  cleanupProcessedCallbacks();
  if (callbackQueryId && processedCallbacks.has(callbackQueryId)) {
    console.info("[telegram-webhook] duplicate callback ignored", { callbackQueryId });
    await sendTelegramCallbackAnswer({ callbackQueryId, text: "Уже обработано" }).catch(() => null);
    res.json({ ok: true });
    return;
  }

  if (!parsed?.action || !parsed.orderId) {
    console.warn("[telegram-webhook] callback parse failed", {
      callbackData: String(callback.data || "").slice(0, 120),
    });
    if (callbackQueryId) {
      await sendTelegramCallbackAnswer({ callbackQueryId, text: "Неизвестное действие" });
    }
    res.json({ ok: true });
    return;
  }

  const allowed = await isAllowedOperator(callback);
  if (!allowed) {
    console.warn("[telegram-webhook] rejected: unauthorized chat", { chatId });
    if (callbackQueryId) {
      await sendTelegramCallbackAnswer({ callbackQueryId, text: "Чат не авторизован", showAlert: true });
    }
    res.json({ ok: true });
    return;
  }

  const result = await applyOrderActionFromTelegram({
    orderId: parsed.orderId,
    nextStatus: parsed.action,
    operatorId,
  });
  console.info("[telegram-webhook] status transition result", {
    orderId: parsed.orderId,
    nextStatus: parsed.action,
    ok: result.ok,
    code: result.code || null,
  });

  if (callbackQueryId) {
    processedCallbacks.set(callbackQueryId, Date.now());
    try {
      await sendTelegramCallbackAnswer({
        callbackQueryId,
        text: result.message,
        showAlert: !result.ok,
      });
    } catch (error) {
      console.error("[express-app] failed to answer telegram callback", error);
    }
  }

  if (result.status && messageId > 0 && chatId) {
    try {
      await updateTelegramOrderMessageKeyboard({
        chatId,
        messageId,
        orderId: parsed.orderId,
        status: result.status || parsed.action,
      });
    } catch (error) {
      console.error("[express-app] failed to update telegram order keyboard", error);
    }
  }

  res.json({ ok: true });
}

router.post("/webhook", asyncHandler(handleTelegramWebhook));

module.exports = {
  telegramApiRouter: router,
};


