const { env } = require("../config/env");
const { getManySettings, getSetting } = require("./platform-settings");
const { getOrderOperator } = require("./telegram-order-operator");
const { getOrderPaymentReference } = require("./payment-flow");

class TelegramConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "TelegramConfigError";
  }
}

class TelegramDeliveryError extends Error {
  constructor(message, { status, retryAfter } = {}) {
    super(message);
    this.name = "TelegramDeliveryError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildAppUrl(pathname) {
  const base = String(env.APP_URL || "").replace(/\/$/, "");
  const path = String(pathname || "").trim();
  if (!base) return path;
  if (!path) return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function buildTelegramOrderKeyboard(orderId, status = "new") {
  const rows = [];
  if (["new", "contacted", "paid"].includes(status)) {
    rows.push([
      { text: "✅ Одобрить", callback_data: `ord:approved:${orderId}` },
      { text: "❌ Отклонить", callback_data: `ord:rejected:${orderId}` },
    ]);
  }
  const label = { approved: "Одобрено", rejected: "Отклонено", expired: "Истекло" }[status];
  rows.push([{
    text: label ? `${label} · Открыть в админке` : "Открыть в админке",
    url: buildAppUrl(`/admin/dashboard?tab=orders&orderId=${encodeURIComponent(orderId)}`),
  }]);
  return rows;
}

async function sendOrderRequestToTelegram(payload) {
  const operator = await getOrderOperator();
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET || !operator?.chatId) {
    throw new TelegramConfigError("Connect the order operator in the admin dashboard");
  }
  const premium = payload.orderKind === "subscription_renewal";
  const free = payload.payment?.mode === "free";
  const numbers = (payload.ownedSlugs || []).map(escapeHtml).join(", ");
  const text = [
    premium ? "<b>Новая заявка · Premium</b>" : "<b>Новая заявка · Номер UNQ</b>",
    premium
      ? `<b>Срок:</b> ${payload.subscriptionMonths === 12 ? "12 месяцев" : "1 месяц"}`
      : `<b>Номер:</b> ${escapeHtml(payload.slug)}`,
    numbers ? `<b>Уже есть:</b> ${numbers}` : "",
    `<b>Клиент:</b> ${escapeHtml(payload.name || "Без имени")}`,
    payload.contact ? `<b>Логин:</b> ${escapeHtml(payload.contact)}` : "",
    payload.username ? `<b>Telegram:</b> @${escapeHtml(payload.username.replace(/^@/, ""))}` : "",
    payload.email ? `<b>Email:</b> ${escapeHtml(payload.email)}` : "",
    payload.promoCode ? `<b>Промокод:</b> ${escapeHtml(payload.promoCode)}` : "",
    payload.credit ? `<b>В рассрочку:</b> ${payload.credit.termMonths} мес. · ${escapeHtml(payload.slugPriceLabel)}` : "",
    `<b>${payload.credit ? "Первый взнос" : "К оплате"}:</b> ${escapeHtml(payload.totalOneTimeLabel)}`,
    free ? "Без оплаты" : `<b>Код оплаты:</b> <code>${escapeHtml(getOrderPaymentReference(payload.orderId))}</code>`,
    !free && payload.payment?.providerLabel ? `<b>Способ оплаты:</b> ${escapeHtml(payload.payment.providerLabel)}` : "",
    payload.pendingExpiryHours ? `<b>Резерв:</b> ${payload.pendingExpiryHours} ч.` : "",
    free ? "" : "Одобряйте после проверки оплаты.",
    `<b>Заявка:</b> <code>${escapeHtml(payload.orderId)}</code>`,
  ].filter(Boolean).join("\n");

  return sendTelegramMessage({
    chatId: operator.chatId,
    text,
    disableLinkPreview: true,
    inlineKeyboard: buildTelegramOrderKeyboard(payload.orderId),
  });
}

async function sendTelegramMessage({
  chatId,
  text,
  parseMode = "HTML",
  inlineButtonText = "",
  inlineButtonUrl = "",
  inlineKeyboard = null,
  disableLinkPreview = false,
}) {
  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new TelegramConfigError("Telegram bot token is not configured");
  }
  if (!chatId) {
    throw new TelegramConfigError("Telegram chat id is not configured");
  }

  const endpoint = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
  const response = await fetch(endpoint, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: parseMode,
      ...(disableLinkPreview ? { link_preview_options: { is_disabled: true } } : {}),
      ...((Array.isArray(inlineKeyboard) && inlineKeyboard.length > 0)
        ? {
          reply_markup: {
            inline_keyboard: inlineKeyboard,
          },
        }
        : (inlineButtonUrl
          ? {
            reply_markup: {
              inline_keyboard: [
                [
                  {
                    text: String(inlineButtonText || "Открыть событие"),
                    url: String(inlineButtonUrl),
                  },
                ],
              ],
            },
          }
          : {})),
    }),
  });

  const body = await response.json().catch(() => null);
  if (!response.ok || body?.ok !== true) {
    const status = Number(body?.error_code) || (response.ok ? 502 : response.status);
    throw new TelegramDeliveryError(`Telegram sendMessage returned ${status}`, {
      status,
      retryAfter: Number(body?.parameters?.retry_after) || undefined,
    });
  }

  return body;
}

async function sendTelegramCallbackAnswer({ callbackQueryId, text = "Готово", showAlert = false }) {
  if (!env.TELEGRAM_BOT_TOKEN || !callbackQueryId) {
    return null;
  }

  const endpoint = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/answerCallbackQuery`;
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(4000),
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      text: String(text || "Готово").slice(0, 180),
      show_alert: Boolean(showAlert),
    }),
  });

  if (!response.ok) {
    throw new TelegramDeliveryError(`Telegram API returned ${response.status} for answerCallbackQuery`);
  }

  return response.json().catch(() => null);
}

async function sendSlugApprovedToUser({ telegramId, slug, plan, hasBracelet = false, subscriptionMonths }) {
  if (subscriptionMonths) {
    return sendTelegramMessage({
      chatId: telegramId,
      text: `Заявка одобрена. Premium активирован на ${subscriptionMonths === 12 ? "12 месяцев" : "1 месяц"}.`,
      inlineButtonText: "Открыть профиль", inlineButtonUrl: buildAppUrl("/profile"),
    });
  }
  const completionLine = hasBracelet ? "Slug и браслет - всё готово." : "";
  const text = [
    "Заявка одобрена.",
    "",
    `Slug: unqx.uz/${slug}`,
    plan === "premium" ? "Подписка Premium активирована." : "",
    completionLine,
    "",
    "Войди в профиль и создай свою визитку:",
    "unqx.uz/profile",
  ].join("\n");
  return sendTelegramMessage({
    chatId: telegramId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть профиль",
    inlineButtonUrl: buildAppUrl("/profile"),
  });
}

async function sendSlugAwaitingPaymentToUser({ telegramId, slug }) {
  const text = `Оплата по заявке ${slug} подтверждена.\nСкоро активируем UNQ.`;
  return sendTelegramMessage({
    chatId: telegramId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть профиль",
    inlineButtonUrl: buildAppUrl("/profile"),
  });
}

async function sendSlugRejectedToUser({ telegramId, slug, adminNote, premium }) {
  const reason = String(adminNote || "").trim() || "Без указания причины";
  const text = `Заявка на ${premium ? "Premium" : escapeHtml(slug)} отклонена.\nПричина: ${escapeHtml(reason)}.\nНапиши нам если есть вопросы.`;
  return sendTelegramMessage({
    chatId: telegramId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть заявки",
    inlineButtonUrl: buildAppUrl("/profile#requests"),
  });
}

async function sendSlugExpiredToUser({ telegramId, slug }) {
  const text = `Заявка на ${slug} истекла - не успели связаться.\nSlug снова доступен. Подай заявку повторно: unqx.uz`;
  return sendTelegramMessage({
    chatId: telegramId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть заявки",
    inlineButtonUrl: buildAppUrl("/profile#requests"),
  });
}

async function sendVerificationRequestToAdmin(payload) {
  const settings = await getManySettings(["contact_telegram_chat_id"]);
  const chatId = String(settings.contact_telegram_chat_id || env.TELEGRAM_CHAT_ID || "").trim();
  if (!chatId) {
    throw new TelegramConfigError("Telegram chat id is not configured");
  }
  const verificationTarget =
    payload.slug && payload.slug !== "PROFILE"
      ? `Профиль (основной UNQ: ${escapeHtml(payload.slug)})`
      : "Профиль аккаунта (без привязки к конкретному UNQ)";
  const sectorLabelMap = {
    design: "Дизайн",
    sales: "Продажи",
    marketing: "Маркетинг",
    it: "IT",
    other: "Другое",
  };
  const sectorKey = String(payload.sector || "other").trim().toLowerCase();
  const sectorLabel = sectorLabelMap[sectorKey] || "Другое";
  const text = [
    "Новая заявка на верификацию",
    "",
    `Telegram ID: ${escapeHtml(payload.telegramId)}`,
    `Объект: ${verificationTarget}`,
    `Компания: ${escapeHtml(payload.companyName)}`,
    `Роль: ${escapeHtml(payload.role)}`,
    `Сфера: ${escapeHtml(sectorLabel)}`,
    `Подтверждение: ${escapeHtml(payload.proofType)} · ${escapeHtml(payload.proofValue)}`,
    payload.comment ? `Комментарий: ${escapeHtml(payload.comment)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  return sendTelegramMessage({
    chatId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть событие",
    inlineButtonUrl: buildAppUrl("/admin/dashboard?tab=verification"),
  });
}

async function sendVerificationStatusToUser({ telegramId, status, adminNote }) {
  const note = String(adminNote || "").trim();
  const text =
    status === "approved"
      ? "Верификация UNQX подтверждена. Значок верификации уже активен."
      : `Верификация UNQX отклонена.${note ? `\nПричина: ${escapeHtml(note)}` : ""}`;
  return sendTelegramMessage({
    chatId: telegramId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть профиль",
    inlineButtonUrl: buildAppUrl("/profile"),
  });
}

async function sendViolationReportToAdmin(payload) {
  const settings = await getManySettings(["contact_telegram_chat_id"]);
  const chatId = String(settings.contact_telegram_chat_id || env.TELEGRAM_CHAT_ID || "").trim();
  if (!chatId) {
    throw new TelegramConfigError("Telegram chat id is not configured");
  }

  const typeLabelMap = {
    child_safety: "Безопасность детей",
    sexual_content: "Сексуальный контент",
    violence: "Насилие",
    fraud: "Мошенничество",
    hate_or_harassment: "Ненависть/травля",
    illegal_goods: "Незаконные товары/услуги",
    other: "Другое",
  };

  const typeKey = String(payload?.type || "other").trim().toLowerCase();
  const typeLabel = typeLabelMap[typeKey] || "Другое";
  const userId = escapeHtml(payload?.userId || "");
  const displayName = escapeHtml(payload?.displayName || "—");
  const email = escapeHtml(payload?.email || "—");
  const login = escapeHtml(payload?.login || "—");
  const city = escapeHtml(payload?.city || "—");
  const telegramUsername = escapeHtml(payload?.telegramUsername || "—");
  const reporterIp = escapeHtml(payload?.reporterIp || "—");
  const userAgent = escapeHtml(payload?.userAgent || "—");
  const message = escapeHtml(payload?.message || "");

  const text = [
    "<b>НОВЫЙ РЕПОРТ О НАРУШЕНИИ</b>",
    "",
    `<b>Тип:</b> ${typeLabel}`,
    `<b>User ID:</b> ${userId}`,
    `<b>Имя:</b> ${displayName}`,
    `<b>Email:</b> ${email}`,
    `<b>Логин:</b> ${login}`,
    `<b>Telegram:</b> ${telegramUsername}`,
    `<b>Город:</b> ${city}`,
    `<b>IP:</b> ${reporterIp}`,
    `<b>User-Agent:</b> ${userAgent}`,
    "",
    `<b>Сообщение:</b>`,
    message,
  ].join("\n");

  return sendTelegramMessage({
    chatId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть репорты",
    inlineButtonUrl: buildAppUrl("/admin/dashboard?tab=reports"),
  });
}

async function sendPaymentAlertsToAdmin(alerts) {
  const settings = await getManySettings(["contact_telegram_chat_id"]);
  const chatId = String(settings.contact_telegram_chat_id || env.TELEGRAM_CHAT_ID || "").trim();
  if (!chatId || !env.TELEGRAM_BOT_TOKEN) {
    throw new TelegramConfigError("Telegram credentials are not configured");
  }

  if (!alerts || alerts.length === 0) {
    return null;
  }

  const criticalAlerts = alerts.filter((a) => a.severity === "critical");
  const warningAlerts = alerts.filter((a) => a.severity === "warning");
  const infoAlerts = alerts.filter((a) => a.severity === "info");

  const lines = ["<b>🔔 АЛЕРТЫ ПЛАТЕЖНОЙ СИСТЕМЫ</b>", ""];

  if (criticalAlerts.length > 0) {
    lines.push("<b>🚨 КРИТИЧЕСКИЕ:</b>");
    criticalAlerts.forEach((alert) => {
      lines.push(`• ${escapeHtml(alert.message)}`);
      if (alert.data && alert.data.length > 0) {
        alert.data.slice(0, 3).forEach((item) => {
          const ageText = item.age ? ` (${item.age}ч)` : "";
          const amountText = item.amount ? ` - ${item.amount.toLocaleString("ru-RU")} сум` : "";
          lines.push(`  - ${escapeHtml(item.slug || item.orderId)}${amountText}${ageText}`);
        });
        if (alert.data.length > 3) {
          lines.push(`  ... и еще ${alert.data.length - 3}`);
        }
      }
    });
    lines.push("");
  }

  if (warningAlerts.length > 0) {
    lines.push("<b>⚠️ ПРЕДУПРЕЖДЕНИЯ:</b>");
    warningAlerts.forEach((alert) => {
      lines.push(`• ${escapeHtml(alert.message)}`);
      if (alert.data && alert.data.length > 0) {
        alert.data.slice(0, 3).forEach((item) => {
          const ageText = item.age ? ` (${item.age}ч)` : "";
          lines.push(`  - ${escapeHtml(item.slug || item.orderId)}${ageText}`);
        });
        if (alert.data.length > 3) {
          lines.push(`  ... и еще ${alert.data.length - 3}`);
        }
      }
    });
    lines.push("");
  }

  if (infoAlerts.length > 0 && criticalAlerts.length === 0 && warningAlerts.length === 0) {
    lines.push("<b>ℹ️ ИНФОРМАЦИЯ:</b>");
    infoAlerts.forEach((alert) => {
      lines.push(`• ${escapeHtml(alert.message)}`);
    });
    lines.push("");
  }

  const text = lines.join("\n").trim();

  return sendTelegramMessage({
    chatId,
    text,
    parseMode: "HTML",
    inlineKeyboard: [
      [
        {
          text: "Открыть админку",
          url: buildAppUrl("/admin/dashboard?tab=orders"),
        },
      ],
    ],
  });
}

async function sendNewAccountToAdmin(payload) {
  const settings = await getManySettings(["contact_telegram_chat_id"]);
  const chatId = String(settings.contact_telegram_chat_id || env.TELEGRAM_CHAT_ID || "").trim();
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) {
    throw new TelegramConfigError("Telegram credentials are not configured");
  }

  const profileTypeLabel = payload.profileType === "business" ? "Бизнес" : "Личный";
  const emailLine = payload.email ? `Email: ${escapeHtml(payload.email)}` : "Email: не указан";
  const freeCode = payload.freeProfileCode ? String(payload.freeProfileCode).trim() : null;
  const text = [
    "<b>НОВЫЙ АККАУНТ UNQX</b>",
    "",
    `Имя: ${escapeHtml(payload.firstName)}`,
    `Логин: @${escapeHtml(payload.login)}`,
    emailLine,
    freeCode ? `<a href="${buildAppUrl(`/${freeCode}`)}">${escapeHtml(freeCode)}</a>` : null,
    freeCode ? `Фри слаг: ${escapeHtml(freeCode)}` : null,
    `Город: ${escapeHtml(payload.city)}`,
    `Тип: ${profileTypeLabel}`,
  ].filter(Boolean).join("\n");

  return sendTelegramMessage({
    chatId,
    text,
    parseMode: "HTML",
    inlineButtonText: "Открыть пользователей",
    inlineButtonUrl: buildAppUrl("/admin/dashboard?tab=users"),
  });
}

module.exports = {
  TelegramConfigError,
  TelegramDeliveryError,
  escapeHtml,
  sendOrderRequestToTelegram,
  buildTelegramOrderKeyboard,
  sendTelegramMessage,
  sendTelegramCallbackAnswer,
  sendSlugApprovedToUser,
  sendSlugAwaitingPaymentToUser,
  sendSlugRejectedToUser,
  sendSlugExpiredToUser,
  sendVerificationRequestToAdmin,
  sendVerificationStatusToUser,
  sendViolationReportToAdmin,
  sendPaymentAlertsToAdmin,
  sendNewAccountToAdmin,
};

