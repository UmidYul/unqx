const { createHash } = require("node:crypto");

const express = require("express");
const { addDays, startOfDay } = require("date-fns");
const { fromZonedTime, toZonedTime } = require("date-fns-tz");

const { prisma } = require("../../db/prisma");
const { env } = require("../../config/env");
const { generateVCard } = require("../../services/vcard");
const { calculateSlugPrice, calculateSlugPriceFromSettings, getSlugPricingConfig } = require("../../services/slug-pricing");
const { sendOrderRequestToTelegram, TelegramConfigError, TelegramDeliveryError } = require("../../services/telegram");
const {
  buildOrderPaymentDraft,
  getOrderPaymentReference,
  buildManualTelegramPaymentUrl,
  normalizeTelegramUsername,
  toTelegramPlanPriceLabel,
  toTelegramTotalPriceLabel,
} = require("../../services/payment-flow");
const {
  getActiveFlashSale,
  getActiveFlashSaleForSlug,
  applyFlashSaleToPrice,
  resolveConditionLabel,
  resolveFlashSalePresentation,
} = require("../../services/flash-sales");
const { markDropSlugSold } = require("../../services/drops");
const {
  normalizePlan,
  getPricingSettings,
  getBraceletPrice,
  getPlanCharge,
  applySlugPriceMarkup,
} = require("../../services/pricing-settings");
const {
  PROFILE_THEMES,
} = require("../../services/profile");
const { listDeletedThemeKeys, canUseTheme } = require("../../services/theme-configs");
const {
  isPublicProfileVisible,
  getSubscriptionSnapshot,
  getSubscriptionRenewalWindow,
} = require("../../services/subscription");
const { asyncHandler } = require("../../middleware/async");
const { requireSameOrigin } = require("../../middleware/same-origin");
const { requireCsrfToken } = require("../../middleware/csrf");
const { publicOrderRateLimit, publicGameSpinRateLimit } = require("../../middleware/rate-limit");
const { getUserSession, requireUserApi } = require("../../middleware/auth");
const { listWishlistItems } = require("../../services/profile-wishlist");
const { setEventCardLike } = require("../../services/event-card-releases");
const { OrderRequestSchema } = require("../../validation/order-request");
const { getSetting, getManySettings } = require("../../services/platform-settings");
const { resolveSlugTotalLimit } = require("../../services/slug-capacity");
const { getOfficialUnqClientConfig } = require("../../services/official-unq-config");
const { normalizeButtonType, getAnalyticsSessionId, recordView } = require("../../services/tap-tracker");
const { resolveClientIp, buildViewerFingerprint } = require("../../services/request-ip");
const { logPaymentEvent } = require("../../services/payment-events");
const {
  getReferralV1Settings,
  getWalletBalance,
  hasApprovedSlugPurchase,
  resolveReferrerForUser,
  computeDiscountAllocation,
  resolveOrderAttribution,
} = require("../../services/referral-v1");
const {
  getReferralV2Settings,
  resolveCampaignForCheckout,
  buildCampaignSnapshot,
  evaluateCampaignEligibility,
  runFraudCheck,
  reserveCampaignUsage,
} = require("../../services/referral-v2");
const {
  normalizePromoCode,
  getPromoPolicySettings,
  resolvePromoForCheckout,
  evaluatePromoEligibility,
  applyPromoToPrice,
  checkPromoReservation,
  promoMatchesSlug,
} = require("../../services/promo-codes");
const {
  PRIVATE_ACCESS_TTL_MS,
  createPrivateAccessToken,
  verifyPrivateAccessToken,
  setPrivateAccessCookie,
  clearPrivateAccessCookie,
  extractPrivateAccessToken,
} = require("../../services/private-access");
const {
  buildCreditSchedule,
  isCreditCheckout,
  normalizeCreditMonths,
} = require("../../services/credits");
const {
  verifyPrivatePasswordForOwner,
} = require("../../services/private-access-store");
const {
  isWallStorageMissing,
  listPublicWallPosts,
  addWallPostLike,
  removeWallPostLike,
  addWallPostComment,
  deleteWallPostComment,
  resolveWallPage,
  resolveWallPageSize,
  WALL_PUBLIC_PAGE_SIZE,
} = require("../../services/profile-wall");
const {
  FOLLOW_LIST_PAGE_SIZE,
  followUserBySlug,
  unfollowUserBySlug,
  getSocialSettings,
  listFollowItemsByOwner,
  getFollowSummaryForOwner,
  normalizeFollowListType,
  resolveFollowPage,
  resolveFollowPageSize: resolveFollowListPageSize,
} = require("../../services/follows");
const { findPublicHandleByValue, isFreeProfileCode, normalizePublicHandleValue, PUBLIC_HANDLE_SLUG_STATUSES } = require("../../services/public-handle");
const { isAssignableSlug } = require("../../services/slug");
const {
  getActiveAuction,
  placeBid,
} = require("../../services/auctions");

const router = express.Router();
const SLUG_REGEX = /^[A-Z]{3}[0-9]{3}$/;
const THEMES = PROFILE_THEMES;
const FALLBACK_SUPPORT_TELEGRAM = "unqx_uz";
const AFFORDABLE_CACHE_TTL_LOW_LOAD_MS = 10_000;
const AFFORDABLE_CACHE_TTL_MEDIUM_LOAD_MS = 8_000;
const AFFORDABLE_CACHE_TTL_HIGH_LOAD_MS = 5_000;
const UNQX_GAME_HISTORY_DEFAULT_LIMIT = 30;
const UNQX_GAME_HISTORY_MAX_LIMIT = 100;
const UNQX_GAME_GENERATION_ROUNDS = 12;
const UNQX_GAME_GENERATION_BATCH_SIZE = 64;
const UNQX_LUCKY_DISCOUNT_PERCENT = 10;
const UNQX_LUCKY_SPIN_BYPASS_USERS = new Set(
  String(env.UNQX_LUCKY_SPIN_BYPASS_USERS || "")
    .split(",")
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean),
);
const affordableCandidatesCache = {
  expiresAt: 0,
  candidates: [],
};
const affordablePickCache = {
  expiresAt: 0,
  slug: "",
  estimatedPrice: 0,
};
const affordableLoadWindow = [];

const saveEventCardLike = asyncHandler(async (req, res) => {
  let likes;
  try {
    likes = await setEventCardLike(req.params.id, getUserSession(req).userId, req.method === "PUT");
  } catch (error) {
    if (error.status === 503) return res.status(503).json({ error: error.message });
    throw error;
  }
  if (!likes) return res.status(404).json({ error: "Карта не найдена." });
  res.json(likes);
});
router.route("/nfc/:id/like")
  .all(requireUserApi, requireSameOrigin, requireCsrfToken)
  .put(saveEventCardLike)
  .delete(saveEventCardLike);

router.get(
  "/auctions/active",
  asyncHandler(async (_req, res) => {
    const auction = await getActiveAuction({ fallbackDemo: true });
    res.json({ auction });
  }),
);

router.post(
  "/auctions/:auctionId/bids",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    try {
      const auction = await placeBid(req.params.auctionId, req.body?.amount, getUserSession(req));
      res.json({ ok: true, auction });
    } catch (error) {
      const status = Number(error?.status || 500);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: error?.message || "Не удалось сделать ставку.",
        code: status === 401 ? "AUTH_REQUIRED" : "AUCTION_BID_FAILED",
        minNextBid: error?.minNextBid || null,
      });
    }
  }),
);

function isMissingModelTable(error, modelName) {
  return (
    Boolean(error) &&
    error.code === "P2021" &&
    (!modelName || String(error?.meta?.modelName || "") === modelName)
  );
}

function isMissingModelColumn(error, modelName) {
  if (!error || error.code !== "P2022") {
    return false;
  }

  if (!modelName) {
    return true;
  }

  const targetModel = String(error?.meta?.modelName || "");
  if (!targetModel) {
    return true;
  }

  return targetModel === modelName;
}

function getModelDelegate(modelName) {
  if (!modelName || typeof modelName !== "string") {
    return null;
  }
  const key = `${modelName.slice(0, 1).toLowerCase()}${modelName.slice(1)}`;
  const delegate = prisma[key];
  return delegate && typeof delegate === "object" ? delegate : null;
}

function isMissingModelDelegateError(error) {
  if (!error || error.name !== "TypeError") {
    return false;
  }
  const message = String(error.message || "");
  return (
    message.includes("Cannot read properties of undefined") &&
    (message.includes("findMany") || message.includes("findUnique") || message.includes("count") || message.includes("upsert"))
  );
}

function isReferralInfraError(error) {
  if (!error) return false;
  if (isMissingModelTable(error) || isMissingModelColumn(error) || isMissingModelDelegateError(error)) {
    return true;
  }
  const name = String(error?.name || "");
  const message = String(error?.message || "");
  if (name.includes("PrismaClientValidationError") || name.includes("PrismaClientKnownRequestError") || name.includes("PrismaClientUnknownRequestError")) {
    return /referral|campaign|bonus|wallet|promo/i.test(message);
  }
  return false;
}

async function withMissingTableFallback(modelName, fallbackValue, callback) {
  if (!getModelDelegate(modelName)) {
    return fallbackValue;
  }
  try {
    return await callback();
  } catch (error) {
    if (isMissingModelTable(error, modelName) || isMissingModelColumn(error, modelName) || isMissingModelDelegateError(error)) {
      return fallbackValue;
    }
    throw error;
  }
}

async function findLatestActiveOrderSafe(userId) {
  const where = {
    userId,
    status: { in: ["new", "contacted", "paid"] },
  };
  const orderBy = { createdAt: "desc" };
  try {
    return await prisma.slugRequest.findFirst({
      where,
      orderBy,
        select: {
          id: true,
          slug: true,
          status: true,
          orderKind: true,
          requestedPlan: true,
          slugPrice: true,
          planPrice: true,
          inviteeDiscountApplied: true,
          promoDiscountApplied: true,
          bonusSpent: true,
          discountCapApplied: true,
          campaignId: true,
          promoCode: true,
          fraudVerdict: true,
        fraudReason: true,
        campaignSnapshot: true,
        bracelet: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (!(isMissingModelTable(error, "SlugRequest") || isMissingModelColumn(error, "SlugRequest") || isMissingModelDelegateError(error))) {
      throw error;
    }
    // Fallback for databases that are behind on referral-v2 columns.
    return withMissingTableFallback("SlugRequest", null, () =>
      prisma.slugRequest.findFirst({
        where,
        orderBy,
        select: {
          id: true,
          slug: true,
          status: true,
          orderKind: true,
          requestedPlan: true,
          slugPrice: true,
          planPrice: true,
          bracelet: true,
          createdAt: true,
        },
      }),
    );
  }
}

async function safeResolveCampaignForCheckout(params) {
  try {
    return await resolveCampaignForCheckout(params);
  } catch (error) {
    if (isReferralInfraError(error)) {
      console.warn("[express-app] referral campaign resolve fallback in cards route", error?.message || error);
      return {
        campaign: null,
        normalizedPromoCode: normalizePromoCode(params?.promoCode || ""),
      };
    }
    throw error;
  }
}

async function safeEvaluateCampaignEligibility(params) {
  try {
    return await evaluateCampaignEligibility(params);
  } catch (error) {
    if (isReferralInfraError(error)) {
      console.warn("[express-app] referral campaign eligibility fallback in cards route", error?.message || error);
      return { allowed: false, reason: "campaign_unavailable", usedBudget: 0, usedByUser: 0 };
    }
    throw error;
  }
}

async function safeGetWalletBalance(userId) {
  try {
    return await getWalletBalance(userId);
  } catch (error) {
    if (isReferralInfraError(error)) {
      console.warn("[express-app] wallet balance fallback in cards route", error?.message || error);
      return 0;
    }
    throw error;
  }
}

async function safeHasApprovedSlugPurchase(userId) {
  try {
    return await hasApprovedSlugPurchase(userId);
  } catch (error) {
    if (isReferralInfraError(error)) {
      console.warn("[express-app] first approved purchase fallback in cards route", error?.message || error);
      return false;
    }
    throw error;
  }
}

async function safeResolveReferrerForUser(params) {
  try {
    return await resolveReferrerForUser(params);
  } catch (error) {
    if (isReferralInfraError(error)) {
      console.warn("[express-app] resolve referrer fallback in cards route", error?.message || error);
      return null;
    }
    throw error;
  }
}

function resolveInviteeDiscountCandidate({
  referralEnabled,
  campaignSnapshot,
  hasReferrer,
  firstApprovedOrderExists,
  promoApplied,
}) {
  const isFirstOrder = !firstApprovedOrderExists;
  if (promoApplied) return { allowed: false, reason: "", amount: 0 };
  const referralEligible = Boolean(referralEnabled) && isFirstOrder && hasReferrer;
  return {
    allowed: referralEligible,
    reason: referralEligible ? "" : "referral_not_eligible",
    amount: referralEligible ? Math.max(0, Number(campaignSnapshot?.inviteeDiscount || 0)) : 0,
  };
}

function toOrderStatusLabel(status) {
  switch (status) {
    case "NEW":
      return "Новая";
    case "CONTACTED":
      return "Связались";
    case "PAID":
      return "Оплачено";
    case "ACTIVATED":
      return "Активировано";
    case "REJECTED":
      return "Отклонено";
    default:
      return status;
  }
}

function pickClientIdentity(req) {
  const resolvedIp = resolveClientIp(req);
  const fingerprint = buildViewerFingerprint(req, resolvedIp);
  if (fingerprint) {
    return fingerprint;
  }
  return resolvedIp ? `ip:${resolvedIp}` : null;
}

function isMissingStorageError(error) {
  if (!error || typeof error !== "object") return false;
  const code = String(error.code || "");
  return code === "42P01" || code === "42703";
}

function formatPrice(value) {
  return Number(value).toLocaleString("ru-RU").replace(/,/g, " ");
}

function mapOrderValidationIssues(error) {
  const issues = {};

  for (const issue of error.issues || []) {
    const field = issue.path && issue.path[0];

    if (field === "name") {
      issues.name = issue.message || "Имя обязательно";
      continue;
    }

    if (field === "letters" || field === "digits") {
      issues.slug = "UNQ должен быть в формате AAA000";
      continue;
    }

  }

  return issues;
}

function splitSlug(slug) {
  if (!SLUG_REGEX.test(slug)) {
    return null;
  }
  return {
    letters: slug.slice(0, 3),
    digits: slug.slice(3),
  };
}

function normalizeUnqxGameHistoryLimit(value) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed)) {
    return UNQX_GAME_HISTORY_DEFAULT_LIMIT;
  }
  return Math.max(1, Math.min(UNQX_GAME_HISTORY_MAX_LIMIT, parsed));
}

function normalizeLuckySlug(value) {
  const slug = String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  return SLUG_REGEX.test(slug) ? slug : "";
}

function isLuckyDailySpinBypassUser(userSession) {
  if (!userSession || !UNQX_LUCKY_SPIN_BYPASS_USERS.size) {
    return false;
  }

  const candidates = [
    String(userSession.userId || "").trim().toLowerCase(),
    String(userSession.email || "").trim().toLowerCase(),
    String(userSession.login || "").trim().toLowerCase(),
    String(userSession.username || "").trim().toLowerCase(),
  ];

  return candidates.some((candidate) => candidate && UNQX_LUCKY_SPIN_BYPASS_USERS.has(candidate));
}

function getLuckyDayWindow(now = new Date(), timezone = env.TIMEZONE || "Asia/Tashkent") {
  const current = now instanceof Date ? now : new Date(now);
  const zonedNow = toZonedTime(current, timezone);
  const dayStartLocal = startOfDay(zonedNow);
  const dayEndLocal = addDays(dayStartLocal, 1);
  const startUtc = fromZonedTime(dayStartLocal, timezone);
  const endUtc = fromZonedTime(dayEndLocal, timezone);
  return {
    timezone,
    startUtc,
    endUtc,
    nextSpinAt: endUtc.toISOString(),
    validUntil: endUtc.toISOString(),
  };
}

function buildLuckyStatePayload({ spin = null, currentSlug = "", validUntil = null } = {}) {
  const targetSlug = spin ? normalizeLuckySlug(spin.slug) : "";
  const normalizedCurrentSlug = normalizeLuckySlug(currentSlug);
  const isActive = Boolean(targetSlug && validUntil);
  return {
    active: isActive,
    discountPercent: UNQX_LUCKY_DISCOUNT_PERCENT,
    targetSlug: isActive ? targetSlug : null,
    validUntil: isActive ? String(validUntil) : null,
    appliesToCurrentSlug: Boolean(isActive && normalizedCurrentSlug && normalizedCurrentSlug === targetSlug),
  };
}

async function findLuckySpinForToday(userId, options = {}) {
  const normalizedUserId = String(userId || "").trim();
  const dayWindow = getLuckyDayWindow(options.now);
  if (!normalizedUserId) {
    return { spin: null, dayWindow };
  }

  const spin = await withMissingTableFallback("UnqxGameSpin", null, () =>
    prisma.unqxGameSpin.findFirst({
      where: {
        userId: normalizedUserId,
        createdAt: {
          gte: dayWindow.startUtc,
          lt: dayWindow.endUtc,
        },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        price: true,
        createdAt: true,
      },
    }),
  );

  return { spin, dayWindow };
}

async function getLuckyStateForUser(userId, options = {}) {
  const { spin, dayWindow } = await findLuckySpinForToday(userId, options);
  return buildLuckyStatePayload({
    spin,
    currentSlug: options.currentSlug || "",
    validUntil: spin ? dayWindow.validUntil : null,
  });
}

function applyLuckyDiscountToPrice(basePrice, luckyState) {
  const normalizedBasePrice = Math.max(0, Math.round(Number(basePrice || 0)));
  const shouldApply = Boolean(luckyState?.active && luckyState?.appliesToCurrentSlug);
  if (!shouldApply) {
    return { finalPrice: normalizedBasePrice, discountApplied: 0 };
  }
  const discountApplied = Math.min(
    normalizedBasePrice,
    Math.round((normalizedBasePrice * UNQX_LUCKY_DISCOUNT_PERCENT) / 100),
  );
  return {
    finalPrice: Math.max(0, normalizedBasePrice - discountApplied),
    discountApplied,
  };
}

function mapUnqxGameSpinEntry(entry) {
  const createdAtRaw = entry?.createdAt;
  const createdAt = createdAtRaw instanceof Date ? createdAtRaw : new Date(createdAtRaw || "");
  return {
    id: String(entry?.id || ""),
    slug: String(entry?.slug || "").toUpperCase(),
    price: Math.max(0, Math.round(Number(entry?.price || 0))),
    createdAt: Number.isFinite(createdAt.getTime()) ? createdAt.toISOString() : new Date().toISOString(),
  };
}

async function buildSlugPricePayload(slug) {
  const parsed = splitSlug(slug);
  if (!parsed) {
    return null;
  }

  const [pricing, slugRow, globalPricing] = await Promise.all([
    calculateSlugPriceFromSettings({
      letters: parsed.letters,
      digits: parsed.digits,
    }),
    withMissingTableFallback("Slug", null, () =>
      prisma.slug.findUnique({
        where: { fullSlug: slug },
        select: { price: true },
      }),
    ),
    getPricingSettings(),
  ]);
  const hasPriceOverride = typeof slugRow?.price === "number";
  const rawBasePrice = hasPriceOverride ? Number(slugRow.price) : Number(pricing.total);
  const markup = applySlugPriceMarkup(rawBasePrice, globalPricing);
  const basePrice = markup.finalPrice;
  const activeSale = await getActiveFlashSaleForSlug(slug);
  const flash = applyFlashSaleToPrice({
    slug,
    basePrice,
    sale: activeSale,
  });

  return {
    slug,
    validFormat: true,
    price: flash.finalPrice,
    basePrice: flash.basePrice,
    calculatedPrice: Number(pricing.total),
    calculation: {
      basePrice: Number(pricing.basePrice || 0),
      lettersMultiplier: Number(pricing.letters?.multiplier || 1),
      digitsMultiplier: Number(pricing.digits?.multiplier || 1),
      multipliedBase: Number(pricing.multipliedBase || 0),
      customDeltaTotal: Number(pricing.customDeltaTotal || 0),
      customBreakdown: Array.isArray(pricing.customBreakdown) ? pricing.customBreakdown : [],
      rawTotal: markup.basePrice,
      markupPercent: markup.markupPercent,
      markupAmount: markup.markupAmount,
      markupComment: markup.comment,
    },
    markup: markup.markupPercent > 0
      ? {
        percent: markup.markupPercent,
        amount: markup.markupAmount,
        comment: markup.comment,
      }
      : null,
    hasFlashSale: flash.hasDiscount,
    discountAmount: flash.discountAmount,
    discountPercent: flash.discountPercent,
    flashSaleId: flash.hasDiscount ? activeSale.id : null,
    flashSale: activeSale
      ? {
        saleId: activeSale.id,
        title: activeSale.title || "",
        description: activeSale.description || "",
        matchesCurrentSlug: flash.hasDiscount,
        discountPercent: Number(activeSale.discountPercent || 0),
        conditionLabel: resolveConditionLabel(activeSale),
        presentation: resolveFlashSalePresentation(activeSale),
      }
      : null,
    source: hasPriceOverride ? "override" : "calculator",
  };
}

function sanitizeSlug(value) {
  return normalizePublicHandleValue(value);
}

async function findSlugForPrivateAccess(fullSlug) {
  if (!fullSlug) return null;
  const handle = await findPublicHandleByValue(fullSlug, { includeProfileCard: false, includeSlugs: true });
  if (!handle) {
    return null;
  }
  return {
    fullSlug: handle.value,
    status: handle.status,
    ownerId: handle.ownerId,
    owner: handle.owner,
    type: handle.type,
  };
}

async function findPublicWallSlugOwner(fullSlug) {
  if (!fullSlug) return null;
  return findSlugForPrivateAccess(fullSlug);
}

function isPublicOwnerAvailable(owner) {
  return Boolean(owner && owner.status === "active" && isPublicProfileVisible(owner));
}

function buildPrivateAccessResponsePayload({ token, expiresAt }) {
  return {
    ok: true,
    granted: true,
    token,
    expiresAt: new Date(expiresAt).toISOString(),
    ttlSeconds: Math.max(1, Math.floor((Number(expiresAt) - Date.now()) / 1000)),
  };
}

function normalizeTheme(value) {
  if (typeof value !== "string") {
    return undefined;
  }
  return THEMES.has(value) ? value : undefined;
}

async function getSlugState(slug) {
  const rows = await getSlugStatesBulk([slug]);
  return rows.get(slug) || { available: true, reason: "available", priceOverride: null };
}

function mapSlugRowToState(slug, slugRow) {
  if (!slugRow) {
    return { available: true, reason: "available", priceOverride: null };
  }

  const ownerFromSlug =
    slugRow.owner && isPublicOwnerAvailable(slugRow.owner) && ["approved", "active", "private", "paused"].includes(slugRow.status)
      ? {
        name: slugRow.owner.profileCard?.name || slugRow.owner.firstName || "UNQX User",
        avatarUrl: slugRow.owner.profileCard?.avatarUrl || null,
        href: `/${slug}`,
      }
      : null;

  if (slugRow.status === "reserved_drop") {
    return { available: false, reason: "drop_reserved", priceOverride: slugRow.price ?? null };
  }
  if (slugRow.status === "blocked") {
    return { available: false, reason: "blocked", priceOverride: slugRow.price ?? null };
  }
  if (slugRow.status === "free") {
    return { available: true, reason: "available", priceOverride: slugRow.price ?? null };
  }
  return {
    available: false,
    reason: slugRow.status,
    priceOverride: slugRow.price ?? null,
    pendingExpiresAt: slugRow.pendingExpiresAt || null,
    owner: ownerFromSlug,
  };
}

async function getSlugStatesBulk(slugs = []) {
  const target = Array.from(new Set((Array.isArray(slugs) ? slugs : []).filter((item) => SLUG_REGEX.test(item))));
  const out = new Map();
  if (target.length === 0) {
    return out;
  }

  const slugRows = await withMissingTableFallback("Slug", [], () =>
    prisma.slug.findMany({
      where: {
        fullSlug: { in: target },
      },
      select: {
        fullSlug: true,
        status: true,
        price: true,
        pendingExpiresAt: true,
        owner: {
          select: {
            firstName: true,
            status: true,
            plan: true,
            subscriptionExpiresAt: true,
            subscriptionStartedAt: true,
            profileCard: {
              select: {
                name: true,
                avatarUrl: true,
              },
            },
          },
        },
      },
    }),
  );
  const rowsBySlug = new Map(slugRows.map((row) => [row.fullSlug, row]));

  for (const slug of target) {
    out.set(slug, mapSlugRowToState(slug, rowsBySlug.get(slug) || null));
  }
  return out;
}

async function getTakenSlugsSet() {
  const slugRows = await withMissingTableFallback("Slug", [], () =>
    prisma.slug.findMany({
      where: { status: { not: "free" } },
      select: { fullSlug: true },
    }),
  );

  const taken = new Set();
  for (const row of slugRows) {
    taken.add(row.fullSlug);
  }
  return taken;
}

function mutateSlugCandidates(slug) {
  if (!SLUG_REGEX.test(slug)) {
    return [];
  }

  const letters = slug.slice(0, 3).split("");
  const digits = Number.parseInt(slug.slice(3), 10);
  const out = new Set();

  out.add(`${letters.join("")}${String((digits + 1) % 1000).padStart(3, "0")}`);
  out.add(`${letters.join("")}${String((digits + 10) % 1000).padStart(3, "0")}`);
  out.add(`${letters.join("")}${String((digits + 100) % 1000).padStart(3, "0")}`);

  for (let i = 0; i < 3; i += 1) {
    const code = letters[i].charCodeAt(0);
    if (code < 90) {
      const next = [...letters];
      next[i] = String.fromCharCode(code + 1);
      out.add(`${next.join("")}${slug.slice(3)}`);
    }
    if (code > 65) {
      const prev = [...letters];
      prev[i] = String.fromCharCode(code - 1);
      out.add(`${prev.join("")}${slug.slice(3)}`);
    }
  }

  return Array.from(out).filter((item) => item !== slug && SLUG_REGEX.test(item));
}

function randomSlug() {
  const letters = Array.from({ length: 3 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("");
  const digits = String(Math.floor(Math.random() * 1000)).padStart(3, "0");
  return `${letters}${digits}`;
}

async function generateRandomAvailableSlug({
  rounds = UNQX_GAME_GENERATION_ROUNDS,
  batchSize = UNQX_GAME_GENERATION_BATCH_SIZE,
} = {}) {
  const totalRounds = Math.max(1, Math.min(40, Number(rounds) || UNQX_GAME_GENERATION_ROUNDS));
  const totalBatchSize = Math.max(10, Math.min(300, Number(batchSize) || UNQX_GAME_GENERATION_BATCH_SIZE));

  for (let i = 0; i < totalRounds; i += 1) {
    const candidatesSet = new Set();
    while (candidatesSet.size < totalBatchSize) {
      candidatesSet.add(randomSlug());
    }
    const candidates = Array.from(candidatesSet).filter((item) => SLUG_REGEX.test(item));
    if (!candidates.length) {
      continue;
    }
    const states = await getSlugStatesBulk(candidates);
    const available = candidates.filter((candidate) => states.get(candidate)?.available === true);
    if (available.length) {
      return available[Math.floor(Math.random() * available.length)] || "";
    }
  }

  return "";
}

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)] || "";
}

function buildRandomLettersAffordable() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const mode = randomFrom(["random", "random", "random", "sequential", "palindrome"]);
  if (mode === "sequential") {
    const startIndex = Math.floor(Math.random() * 24);
    return `${alphabet[startIndex]}${alphabet[startIndex + 1]}${alphabet[startIndex + 2]}`;
  }
  if (mode === "palindrome") {
    const a = randomFrom(alphabet);
    const b = randomFrom(alphabet.filter((char) => char !== a));
    return `${a}${b}${a}`;
  }
  return `${randomFrom(alphabet)}${randomFrom(alphabet)}${randomFrom(alphabet)}`;
}

function buildRandomDigitsAffordable() {
  const mode = randomFrom(["random", "random", "palindrome", "round", "sequential"]);
  if (mode === "round") {
    const first = Math.floor(Math.random() * 9) + 1;
    return `${first}00`;
  }
  if (mode === "sequential") {
    const start = Math.floor(Math.random() * 8);
    return `${start}${start + 1}${start + 2}`;
  }
  if (mode === "palindrome") {
    const a = Math.floor(Math.random() * 10);
    const b = Math.floor(Math.random() * 10);
    return `${a}${b}${a}`;
  }
  return `${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 10)}${Math.floor(Math.random() * 10)}`;
}

async function generateAffordableCandidates({ limit = 120 }) {
  const targetLimit = Math.max(20, Math.min(300, Number(limit) || 120));
  const [config, globalPricing] = await Promise.all([
    getSlugPricingConfig(),
    getPricingSettings(),
  ]);
  const basePrice = Math.max(1, Number(config?.basePrice || 100_000));
  const minTotal = Math.round(basePrice);
  const maxTotal = applySlugPriceMarkup(basePrice * 8, globalPricing).finalPrice;
  const out = [];
  const seen = new Set();
  const attempts = 650;

  for (let i = 0; i < attempts; i += 1) {
    const slug = `${buildRandomLettersAffordable()}${buildRandomDigitsAffordable()}`;
    if (!SLUG_REGEX.test(slug) || seen.has(slug)) continue;
    seen.add(slug);
    const parsed = splitSlug(slug);
    if (!parsed) continue;
    const rawPrice = Number(
      calculateSlugPrice({
        letters: parsed.letters,
        digits: parsed.digits,
        config,
      }).total,
    );
    const price = applySlugPriceMarkup(rawPrice, globalPricing).finalPrice;
    if (price < minTotal || price > maxTotal) continue;
    out.push({ slug, price });
    if (out.length >= targetLimit) break;
  }

  return out.sort((left, right) => {
    if (left.price !== right.price) return left.price - right.price;
    return left.slug.localeCompare(right.slug);
  });
}

async function getAffordableCandidatesCached({ limit = 120 }) {
  const now = Date.now();
  if (affordableCandidatesCache.expiresAt > now && Array.isArray(affordableCandidatesCache.candidates) && affordableCandidatesCache.candidates.length > 0) {
    return affordableCandidatesCache.candidates;
  }
  const generated = await generateAffordableCandidates({ limit });
  affordableCandidatesCache.candidates = generated;
  affordableCandidatesCache.expiresAt = now + AFFORDABLE_CACHE_TTL_MEDIUM_LOAD_MS;
  return generated;
}

function getAdaptiveAffordableTtlMs() {
  const now = Date.now();
  const windowMs = 60_000;
  affordableLoadWindow.push(now);
  while (affordableLoadWindow.length > 0 && now - affordableLoadWindow[0] > windowMs) {
    affordableLoadWindow.shift();
  }
  const rpm = affordableLoadWindow.length;
  if (rpm >= 25) {
    return AFFORDABLE_CACHE_TTL_HIGH_LOAD_MS;
  }
  if (rpm <= 8) {
    return AFFORDABLE_CACHE_TTL_LOW_LOAD_MS;
  }
  return AFFORDABLE_CACHE_TTL_MEDIUM_LOAD_MS;
}

async function generateAvailableSuggestions({ count, base }) {
  const target = Math.max(1, Math.min(10, Number(count) || 5));
  const taken = await getTakenSlugsSet();
  const out = [];
  const seen = new Set();

  if (base && SLUG_REGEX.test(base)) {
    for (const candidate of mutateSlugCandidates(base)) {
      if (out.length >= target) {
        break;
      }
      if (seen.has(candidate) || taken.has(candidate)) {
        continue;
      }
      seen.add(candidate);
      out.push(candidate);
    }
  }

  let guard = 0;
  while (out.length < target && guard < 2000) {
    guard += 1;
    const candidate = randomSlug();
    if (seen.has(candidate) || taken.has(candidate)) {
      continue;
    }
    seen.add(candidate);
    out.push(candidate);
  }

  return out.slice(0, target);
}

async function logChecker({ slug, pattern, source, result }) {
  try {
    if (source !== "hero") {
      return;
    }
    await prisma.slugCheckerLog.create({
      data: {
        slug: slug || null,
        pattern: (pattern || "").slice(0, 20) || "unknown",
        source: "hero",
        result,
      },
    });
  } catch (error) {
    console.error("[express-app] failed to write slug checker log", error);
  }
}

async function findExactProfile(raw) {
  const slug = normalizePublicHandleValue(raw);
  const items = [];
  if (isFreeProfileCode(slug)) {
    const handle = await findPublicHandleByValue(slug, { includeSlugs: false });
    if (isPublicOwnerAvailable(handle?.owner)) {
      const { owner } = handle;
      const name = handle.status === "private" ? "Закрытый профиль"
        : owner.profileCard?.name || owner.displayName || owner.firstName || "UNQX User";
      items.push({ slug, name });
    }
    return { items };
  }

  if (!isAssignableSlug(slug)) return { items };

  // Exact code lookup and its public name use one indexed query.
  const [row] = await prisma.$queryRaw`
    SELECT s.status::text AS status, u.status::text AS "ownerStatus",
      COALESCE(NULLIF(c.name, ''), NULLIF(u.display_name, ''), NULLIF(u.first_name, '')) AS name
    FROM slugs s
    LEFT JOIN users u ON u.id = s.owner_id
    LEFT JOIN profile_cards c ON c.owner_id = u.id
    WHERE s.full_slug = ${slug}
  `;
  if (row?.status === "resale") {
    items.push({ slug, name: "На рынке P2P" });
  } else if (row?.ownerStatus === "active" && PUBLIC_HANDLE_SLUG_STATUSES.includes(row.status)) {
    items.push({ slug, name: row.status === "private" ? "Закрытый профиль" : row.name || "UNQX User" });
  }
  return SLUG_REGEX.test(slug) ? { items, available: !row || row.status === "free" } : { items };
}

router.get(
  "/search",
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.q === "string" ? req.query.q : "";
    if (req.query.view === "profile") {
      res.json(await findExactProfile(raw));
      return;
    }
    const query = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

    if (!query) {
      res.json({ items: [] });
      return;
    }

    const select = {
      fullSlug: true,
      status: true,
      price: true,
      owner: { select: { firstName: true, status: true, profileCard: { select: { name: true } } } },
    };
    const exact = SLUG_REGEX.test(query);
    let availability = {};
    let rows;
    if (exact) {
      const row = await prisma.slug.findUnique({ where: { fullSlug: query }, select });
      availability = { available: !row || row.status === "free" };
      rows = row ? [row] : [];
    } else {
      rows = await prisma.slug.findMany({
        where: {
          status: { in: PUBLIC_HANDLE_SLUG_STATUSES },
          owner: { status: "active" },
          fullSlug: { startsWith: query, mode: "insensitive" },
        },
        select,
        orderBy: { fullSlug: "asc" },
        take: 8,
      });
    }

    const matches = rows.filter((row) => PUBLIC_HANDLE_SLUG_STATUSES.includes(row.status) && isPublicOwnerAvailable(row.owner));
    if (!matches.length) {
      res.json({ items: [], ...availability });
      return;
    }

    const [slugPricingConfig, markupPercent] = await Promise.all([
      matches.some((row) => row.price == null && SLUG_REGEX.test(row.fullSlug)) ? getSlugPricingConfig() : null,
      getSetting("pricing_slug_markup_percent", 0),
    ]);
    const items = matches.map((row) => {
      const parts = splitSlug(row.fullSlug);
      const basePrice = row.price ?? (parts ? calculateSlugPrice({ ...parts, config: slugPricingConfig }).total : 0);
      return {
        slug: row.fullSlug,
        name: row.owner.profileCard?.name || row.owner.firstName || "UNQX User",
        slugPrice: applySlugPriceMarkup(basePrice, { slugPriceMarkupPercent: markupPercent }).finalPrice,
      };
    });

    res.json({ items, ...availability });
  }),
);

router.get(
  "/availability",
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.slug === "string" ? req.query.slug : "";
    const source = typeof req.query.source === "string" ? req.query.source.slice(0, 20).toLowerCase() : "unknown";
    const slug = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const validFormat = SLUG_REGEX.test(slug);

    if (!validFormat) {
      await logChecker({
        slug,
        pattern: slug || "invalid",
        source,
        result: "INVALID",
      });

      res.json({
        slug,
        validFormat: false,
        available: false,
        reason: "invalid_format",
        suggestions: [],
      });
      return;
    }

    const state = await getSlugState(slug);
    let suggestions = [];
    if (!state.available) {
      suggestions = await generateAvailableSuggestions({ count: 3, base: slug });
    }

    await logChecker({
      slug,
      pattern: slug,
      source,
      result: state.reason === "blocked" ? "BLOCKED" : state.available ? "AVAILABLE" : "TAKEN",
    });

    res.json({
      slug,
      validFormat: true,
      available: state.available,
      reason: state.reason,
      pendingExpiresAt: state.pendingExpiresAt || null,
      owner: state.owner || null,
      suggestions,
    });
  }),
);

router.get(
  "/availability-bulk",
  asyncHandler(async (req, res) => {
    const source = typeof req.query.source === "string" ? req.query.source.slice(0, 20).toLowerCase() : "unknown";
    const rawInput = String(req.query.slugs || req.query.items || "");
    const requested = rawInput
      .split(",")
      .map((item) => String(item || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
      .filter(Boolean)
      .slice(0, 60);

    const unique = Array.from(new Set(requested));
    const validSlugs = unique.filter((slug) => SLUG_REGEX.test(slug));
    const stateMap = await getSlugStatesBulk(validSlugs);
    const items = unique.map((slug) => {
      const validFormat = SLUG_REGEX.test(slug);
      if (!validFormat) {
        return {
          slug,
          validFormat: false,
          available: false,
          reason: "invalid_format",
        };
      }
      const state = stateMap.get(slug) || { available: true, reason: "available", priceOverride: null };
      return {
        slug,
        validFormat: true,
        available: Boolean(state.available),
        reason: String(state.reason || "unknown"),
      };
    });

    if (source === "hero") {
      await Promise.all(
        items.slice(0, 10).map((item) =>
          logChecker({
            slug: item.slug,
            pattern: item.slug,
            source,
            result: item.validFormat ? (item.available ? "AVAILABLE" : "TAKEN") : "INVALID",
          }),
        ),
      );
    }

    res.json({
      items,
      checked: items.length,
    });
  }),
);

router.post(
  "/waitlist",
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requested = sanitizeSlug(req.body?.slug || "");
    if (!SLUG_REGEX.test(requested)) {
      res.status(400).json({ error: "Invalid UNQ format", code: "INVALID_SLUG" });
      return;
    }

    const state = await getSlugState(requested);
    if (state.reason !== "pending") {
      res.status(409).json({ error: "UNQ is not pending", code: "SLUG_NOT_PENDING" });
      return;
    }

    const sessionUser = getUserSession(req);
    const userId = sessionUser?.userId ? String(sessionUser.userId) : null;
    const identity = pickClientIdentity(req);
    const ipHash = identity ? createHash("sha256").update(`${identity}|${requested}`).digest("hex") : null;
    const userAgent = String(req.get("user-agent") || "").slice(0, 400);

    const dedupeFilters = [
      ...(userId ? [{ userId }] : []),
      ...(ipHash ? [{ ipHash }] : []),
    ];
    const existing = dedupeFilters.length
      ? await withMissingTableFallback("SlugWaitlist", null, () =>
        prisma.slugWaitlist.findFirst({
          where: {
            fullSlug: requested,
            OR: dedupeFilters,
          },
          select: { id: true },
        }),
      )
      : null;

    if (existing) {
      res.json({ ok: true, queued: false });
      return;
    }

    await withMissingTableFallback("SlugWaitlist", null, () =>
      prisma.slugWaitlist.create({
        data: {
          fullSlug: requested,
          userId,
          ipHash,
          userAgent,
        },
      }),
    );

    res.json({ ok: true, queued: true });
  }),
);

router.get(
  "/slug-counter",
  asyncHandler(async (_req, res) => {
    const taken = await getTakenSlugsSet();
    const configuredTotal = await getSetting("platform_total_slugs", env.SLUG_TOTAL_LIMIT);
    const total = resolveSlugTotalLimit(configuredTotal, env.SLUG_TOTAL_LIMIT);
    res.json({
      taken: taken.size,
      total,
    });
  }),
);

router.get(
  "/slug-suggestions",
  asyncHandler(async (req, res) => {
    const rawBase = typeof req.query.base === "string" ? req.query.base : "";
    const base = rawBase.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const count = Number(req.query.count || 5);
    const suggestions = await generateAvailableSuggestions({
      count,
      base: SLUG_REGEX.test(base) ? base : null,
    });
    res.json({ suggestions });
  }),
);

router.get(
  "/slug-generate-affordable",
  asyncHandler(async (req, res) => {
    const source = typeof req.query.source === "string" ? req.query.source.slice(0, 20).toLowerCase() : "calculator";
    const bypassPickCache = source === "calculator_generate";
    const now = Date.now();
    const adaptiveTtlMs = getAdaptiveAffordableTtlMs();

    if (!bypassPickCache && affordablePickCache.expiresAt > now && SLUG_REGEX.test(affordablePickCache.slug)) {
      const cachedMap = await getSlugStatesBulk([affordablePickCache.slug]);
      if (cachedMap.get(affordablePickCache.slug)?.available === true) {
        res.json({
          ok: true,
          source,
          slug: affordablePickCache.slug,
          estimatedPrice: affordablePickCache.estimatedPrice,
          segment: "low_mid",
          cache: "hit",
          ttlMs: adaptiveTtlMs,
        });
        return;
      }
      affordablePickCache.expiresAt = 0;
      affordablePickCache.slug = "";
      affordablePickCache.estimatedPrice = 0;
    }

    const candidates = await getAffordableCandidatesCached({ limit: 140 });
    const slugs = candidates.map((item) => item.slug).slice(0, 80);
    const states = await getSlugStatesBulk(slugs);
    const availableCandidates = candidates.filter((item) => states.get(item.slug)?.available === true);
    let picked = null;
    if (availableCandidates.length > 0) {
      if (bypassPickCache) {
        // Rotate generated slugs for calculator clicks instead of returning the same first candidate.
        const pool = availableCandidates.slice(0, Math.min(24, availableCandidates.length));
        const withoutPrevious = pool.filter((item) => item.slug !== affordablePickCache.slug);
        const bag = withoutPrevious.length > 0 ? withoutPrevious : pool;
        picked = bag[Math.floor(Math.random() * bag.length)] || null;
      } else {
        picked = availableCandidates[0] || null;
      }
    }

    if (!picked) {
      res.json({
        ok: false,
        source,
        slug: "",
        message: "no_available_affordable_slug",
      });
      return;
    }

    await logChecker({
      slug: picked.slug,
      pattern: picked.slug,
      source: source === "hero" ? "hero" : "calculator",
      result: "AVAILABLE",
    });

    res.json({
      ok: true,
      source,
      slug: picked.slug,
      estimatedPrice: picked.price,
      segment: "low_mid",
      cache: "miss",
      ttlMs: adaptiveTtlMs,
    });

    if (!bypassPickCache) {
      affordablePickCache.expiresAt = now + adaptiveTtlMs;
      affordablePickCache.slug = picked.slug;
      affordablePickCache.estimatedPrice = picked.price;
      if (affordableCandidatesCache.expiresAt < now + adaptiveTtlMs) {
        affordableCandidatesCache.expiresAt = now + adaptiveTtlMs;
      }
    } else {
      affordablePickCache.slug = picked.slug;
    }
  }),
);

router.get(
  "/slug-price",
  asyncHandler(async (req, res) => {
    const raw = typeof req.query.slug === "string" ? req.query.slug : "";
    const slug = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    const payload = await buildSlugPricePayload(slug);
    if (!payload) {
      res.status(400).json({
        slug,
        validFormat: false,
      });
      return;
    }
    res.json(payload);
  }),
);

router.get(
  "/unqx-game/history",
  requireUserApi,
  asyncHandler(async (req, res) => {
    const limit = normalizeUnqxGameHistoryLimit(req.query.limit);
    const rows = await withMissingTableFallback("UnqxGameSpin", [], () =>
      prisma.unqxGameSpin.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        select: {
          id: true,
          userId: true,
          slug: true,
          price: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              firstName: true,
              displayName: true,
              status: true,
              plan: true,
              subscriptionStartedAt: true,
              subscriptionExpiresAt: true,
            },
          },
        },
      }),
    );

    const ownerIds = Array.from(
      new Set(
        rows
          .map((item) => String(item.userId || "").trim())
          .filter(Boolean),
      ),
    );

    const ownerSlugRows = ownerIds.length
      ? await withMissingTableFallback("Slug", [], () =>
        prisma.slug.findMany({
          where: {
            ownerId: { in: ownerIds },
            // Public profile links in Lucky history must point to publicly accessible cards.
            status: { in: ["approved", "active", "paused"] },
          },
          orderBy: [{ ownerId: "asc" }, { isPrimary: "desc" }, { createdAt: "asc" }],
          select: {
            ownerId: true,
            fullSlug: true,
          },
        }),
      )
      : [];

    const primarySlugByOwnerId = new Map();
    for (const row of ownerSlugRows) {
      const ownerId = String(row.ownerId || "").trim();
      const slug = normalizeLuckySlug(row.fullSlug);
      if (!ownerId || !slug || primarySlugByOwnerId.has(ownerId)) {
        continue;
      }
      primarySlugByOwnerId.set(ownerId, slug);
    }

    res.json({
      ok: true,
      items: rows.map((item) => {
        const owner = item.user || null;
        const ownerId = String(item.userId || "").trim();
        const winnerName =
          String(owner?.displayName || owner?.firstName || "UNQX User").trim() || "UNQX User";
        const canLinkProfile = Boolean(owner && isPublicProfileVisible(owner));
        const profileSlug = canLinkProfile ? primarySlugByOwnerId.get(ownerId) || null : null;
        const profileUrl = profileSlug ? `/${profileSlug}` : null;
        return {
          ...mapUnqxGameSpinEntry(item),
          winner: {
            name: winnerName,
            profileSlug,
            profileUrl,
          },
        };
      }),
    });
  }),
);

router.post(
  "/unqx-game/spin",
  requireUserApi,
  publicGameSpinRateLimit,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const user = getUserSession(req);
    const userId = String(user?.userId || "").trim();
    if (!userId) {
      res.status(401).json({ error: "Unauthorized", code: "AUTH_REQUIRED" });
      return;
    }

    const bypassDailySpinLimit = isLuckyDailySpinBypassUser(user);
    const { spin: todaySpin, dayWindow } = await findLuckySpinForToday(userId);
    if (!bypassDailySpinLimit && todaySpin) {
      res.status(429).json({
        error: "На сегодня попытка уже использована. Следующий спин будет после полуночи по Ташкенту.",
        code: "DAILY_SPIN_LIMIT",
        nextSpinAt: dayWindow.nextSpinAt,
      });
      return;
    }

    const slug = await generateRandomAvailableSlug();
    if (!slug) {
      res.status(503).json({
        error: "Сейчас нет свободных комбинаций. Попробуйте ещё раз через пару секунд.",
        code: "NO_AVAILABLE_SLUG",
      });
      return;
    }

    const pricingPayload = await buildSlugPricePayload(slug);
    if (!pricingPayload) {
      res.status(500).json({
        error: "Не удалось рассчитать цену комбинации. Попробуйте ещё раз.",
        code: "PRICE_RESOLVE_FAILED",
      });
      return;
    }

    const created = await prisma.unqxGameSpin.create({
      data: {
        userId,
        slug,
        price: Math.max(0, Math.round(Number(pricingPayload.price || 0))),
      },
      select: {
        id: true,
        slug: true,
        price: true,
        createdAt: true,
      },
    });

    res.json({
      ok: true,
      entry: mapUnqxGameSpinEntry(created),
      lucky: {
        discountPercent: UNQX_LUCKY_DISCOUNT_PERCENT,
        targetSlug: normalizeLuckySlug(created.slug),
        validUntil: dayWindow.validUntil,
      },
    });
  }),
);

router.get(
  "/pricing",
  asyncHandler(async (req, res) => {
    const sessionUser = getUserSession(req);
    const userId = sessionUser?.userId ? String(sessionUser.userId) : null;
    const [pricing, user] = await Promise.all([
      getPricingSettings(),
      userId
        ? prisma.user.findUnique({
          where: { id: userId },
          select: {
            plan: true,
            subscriptionStartedAt: true,
            subscriptionExpiresAt: true,
            subscriptionRenewedAt: true,
          },
        })
        : Promise.resolve(null),
    ]);

    res.json({
      ...pricing,
      userPlan: user?.plan || "none",
      subscription: user
        ? (() => {
          const snapshot = getSubscriptionSnapshot(user);
          return {
            isActive: snapshot.isActive,
            isExpired: snapshot.isExpired,
            expiresAt: snapshot.expiresAt ? snapshot.expiresAt.toISOString() : null,
            daysLeft: snapshot.daysLeft,
          };
        })()
        : { isActive: false, isExpired: false, expiresAt: null, daysLeft: 0 },
    });
  }),
);

router.get(
  "/order-precheck",
  asyncHandler(async (req, res) => {
    const orderKindRaw = String(req.query.orderKind || "").trim().toLowerCase();
    const orderKind = orderKindRaw === "subscription_renewal" ? "subscription_renewal" : "slug_purchase";
    const requestedPlan = orderKind === "subscription_renewal" ? "premium" : "none";
    const activeOrdersLimit = 3;
    const sessionUser = getUserSession(req);
    const promoCodeInput = normalizePromoCode(req.query.promoCode || req.query.promo || "");
    const luckySlugInput = normalizeLuckySlug(req.query.slug || "");
    const attribution = resolveOrderAttribution({
      body: {},
      query: req.query || {},
      path: req.path || req.originalUrl || "",
    });

    const safeFailPrecheck = (message = "Временная ошибка precheck. Попробуйте снова.") => {
      res.json({
        authenticated: Boolean(sessionUser?.userId),
        accountStatus: sessionUser?.userId ? "active" : "guest",
        currentPlan: "none",
        requestedPlan,
        resolvedPlan: requestedPlan,
        orderKind,
        canPurchase: false,
        nextAction: sessionUser?.userId ? "retry" : "login",
        message,
        pricing: {
          planBasicPrice: 26_000,
          planPremiumPrice: 26_000,
          premiumUpgradePrice: 26_000,
          planPremiumMonthlyPriceUsd: 2,
          planPremiumMonthlyPriceUzs: 26_000,
          planPremiumYearlyPriceUzs: 160_000,
          planChargePreview: orderKind === "subscription_renewal" ? 26_000 : 0,
        },
        limits: {
          activeOrdersLimit,
          activeOrdersCount: 0,
          slugLimit: 3,
          userSlugsCount: 0,
        },
        subscription: {
          isActive: false,
          isExpired: false,
          expiresAt: null,
          daysLeft: 0,
        },
        referral: {
          enabled: false,
          source: attribution.refSource,
          offer: attribution.refOffer,
          campaignApplied: false,
          campaignType: null,
          campaignName: "",
          walletBalance: 0,
          hasReferrer: false,
          firstOrderEligible: false,
          inviteeDiscountCandidate: 0,
          bonusSpendCandidate: 0,
          capPercent: 30,
          fraudVerdict: "allow",
          fraudHint: "",
          breakdown: {
            inviteeDiscountApplied: 0,
            bonusSpent: 0,
            discountCapApplied: 0,
            productDiscountAmount: 0,
          },
        },
        promo: {
          code: promoCodeInput || "",
          applied: false,
          name: "",
          discountType: "",
          discountValue: 0,
          reason: "promo_disabled",
          policy: {
            enabled: false,
            firstOrderOnly: true,
          },
        },
        lucky: buildLuckyStatePayload(),
        pendingOrder: null,
      });
    };

    let pricing;
    let referralSettings;
    let referralV2Settings;
    let campaignResolved;
    let promoPolicy;
    let promoResolved;
    try {
      [pricing, referralSettings, referralV2Settings, campaignResolved, promoPolicy, promoResolved] = await Promise.all([
        getPricingSettings(),
        getReferralV1Settings(),
        getReferralV2Settings(),
        safeResolveCampaignForCheckout({
          source: attribution.refSource,
          offer: attribution.refOffer,
        }),
        getPromoPolicySettings(),
        resolvePromoForCheckout({ promoCode: promoCodeInput }),
      ]);
    } catch (error) {
      console.error("[express-app] order-precheck base load failed", error);
      safeFailPrecheck("Не удалось загрузить precheck. Попробуйте снова.");
      return;
    }

    const campaignPreview = buildCampaignSnapshot({
      campaign: campaignResolved.campaign,
      referrerReward: referralSettings.referrerReward,
      inviteeDiscount: referralSettings.inviteeDiscount,
      discountCapPercent: referralSettings.discountCapPercent,
      normalizedPromoCode: campaignResolved.normalizedPromoCode,
    });

    const buildPromoPreview = (eligibility = null) => {
      const normalizedCode = String(promoResolved?.normalizedPromoCode || "");
      const hasInput = Boolean(normalizedCode);
      const policyEnabled = promoPolicy?.enabled !== undefined ? Boolean(promoPolicy.enabled) : true;
      const firstOrderOnly = promoPolicy?.firstOrderOnly !== undefined ? Boolean(promoPolicy.firstOrderOnly) : true;
      const promo = promoResolved?.promo || null;
      const allowed = Boolean(promo) && policyEnabled && (eligibility ? eligibility.allowed : true);
      const reason = !hasInput
        ? ""
        : !policyEnabled
          ? "promo_disabled"
          : !promo
            ? "promo_not_active"
            : eligibility && !eligibility.allowed
              ? String(eligibility.reason || "promo_not_active")
              : "";
      return {
        code: normalizedCode || "",
        applied: Boolean(allowed),
        name: allowed ? String(promo?.name || "") : "",
        discountType: allowed ? String(promo?.discountType || "") : "",
        discountValue: allowed ? Math.max(0, Math.round(Number(promo?.discountValue || 0))) : 0,
        reason,
        policy: {
          enabled: policyEnabled,
          firstOrderOnly,
        },
      };
    };

    const promoPreview = buildPromoPreview(promoResolved.promo && !promoMatchesSlug(promoResolved.promo, req.query.slug)
      ? { allowed: false, reason: "promo_slug_mismatch" } : null);

    if (!sessionUser?.userId) {
      res.json({
        authenticated: false,
        accountStatus: "guest",
        currentPlan: "none",
        requestedPlan,
        resolvedPlan: requestedPlan,
        orderKind,
        canPurchase: false,
        nextAction: "login",
        message: orderKind === "subscription_renewal"
          ? "Войдите в аккаунт, чтобы продолжить продление тарифа."
          : "Войдите в аккаунт, чтобы продолжить покупку UNQ.",
        pricing: {
          ...pricing,
          planChargePreview: orderKind === "subscription_renewal"
            ? (pricing.planPremiumMonthlyPriceUzs || pricing.planPremiumPrice)
            : 0,
        },
        limits: {
          activeOrdersLimit,
          activeOrdersCount: 0,
          slugLimit: 3,
          userSlugsCount: 0,
        },
        subscription: {
          isActive: false,
          isExpired: false,
          expiresAt: null,
          daysLeft: 0,
        },
        referral: {
          enabled: referralSettings.enabled,
          source: attribution.refSource,
          offer: attribution.refOffer,
          campaignApplied: campaignPreview.campaignApplied,
          campaignType: campaignPreview.campaignType,
          campaignName: campaignPreview.campaignName,
          walletBalance: 0,
          hasReferrer: false,
          firstOrderEligible: false,
          inviteeDiscountCandidate: 0,
          bonusSpendCandidate: 0,
          capPercent: referralSettings.discountCapPercent,
          fraudVerdict: "allow",
          fraudHint: "",
          breakdown: {
            inviteeDiscountApplied: 0,
            bonusSpent: 0,
            discountCapApplied: 0,
            productDiscountAmount: 0,
          },
        },
        promo: promoPreview,
        lucky: buildLuckyStatePayload(),
        pendingOrder: null,
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.userId },
      select: {
        id: true,
        status: true,
        plan: true,
        subscriptionStartedAt: true,
        subscriptionExpiresAt: true,
        subscriptionRenewedAt: true,
        firstName: true,
        lastName: true,
        displayName: true,
        email: true,
      },
    });

    if (!user) {
      res.json({
        authenticated: false,
        accountStatus: "guest",
        currentPlan: "none",
        requestedPlan,
        resolvedPlan: requestedPlan,
        orderKind,
        canPurchase: false,
        nextAction: "login",
        message: "Сессия устарела. Войдите снова.",
        pricing: {
          ...pricing,
          planChargePreview: orderKind === "subscription_renewal" ? (pricing.planPremiumMonthlyPriceUzs || pricing.planPremiumPrice) : 0,
        },
        limits: {
          activeOrdersLimit,
          activeOrdersCount: 0,
          slugLimit: 3,
          userSlugsCount: 0,
        },
        subscription: {
          isActive: false,
          isExpired: false,
          expiresAt: null,
          daysLeft: 0,
        },
        referral: {
          enabled: referralSettings.enabled,
          source: attribution.refSource,
          offer: attribution.refOffer,
          campaignApplied: campaignPreview.campaignApplied,
          campaignType: campaignPreview.campaignType,
          campaignName: campaignPreview.campaignName,
          walletBalance: 0,
          hasReferrer: false,
          firstOrderEligible: false,
          inviteeDiscountCandidate: 0,
          bonusSpendCandidate: 0,
          capPercent: referralSettings.discountCapPercent,
          fraudVerdict: "allow",
          fraudHint: "",
          breakdown: {
            inviteeDiscountApplied: 0,
            bonusSpent: 0,
            discountCapApplied: 0,
            productDiscountAmount: 0,
          },
        },
        promo: promoPreview,
        lucky: buildLuckyStatePayload(),
        pendingOrder: null,
      });
      return;
    }

    const subscription = getSubscriptionSnapshot(user);
    const currentPlan = normalizePlan(subscription.effectivePlan);
    const resolvedPlan = requestedPlan;
    const slugLimit = 3;

    const [
      activeOrdersCount,
      userSlugsCount,
      latestActiveOrder,
      supportTelegramRaw,
      walletBalance,
      firstApprovedOrderExists,
      referrerLink,
      luckyState,
    ] = await Promise.all([
      prisma.slugRequest.count({
        where: {
          userId: user.id,
          status: { in: ["new", "contacted", "paid"] },
        },
      }),
      withMissingTableFallback("Slug", 0, () =>
        prisma.slug.count({
          where: {
            ownerId: user.id,
            status: { in: ["approved", "active", "paused", "private"] },
          },
        }),
      ),
      findLatestActiveOrderSafe(user.id),
      getSetting("contact_support_telegram", `@${FALLBACK_SUPPORT_TELEGRAM}`),
      safeGetWalletBalance(user.id),
      safeHasApprovedSlugPurchase(user.id),
      safeResolveReferrerForUser({
        userId: user.id,
        explicitRefCode: attribution.refCode,
        sessionRefCode: req.session?.pendingRefCode,
      }),
      getLuckyStateForUser(user.id, { currentSlug: luckySlugInput }),
    ]);

    const promoEligibility = await evaluatePromoEligibility({
      promo: promoResolved?.promo || null,
      slug: req.query.slug,
      userId: user.id,
      firstApprovedOrderExists,
      policy: promoPolicy,
    });
    const promoPreviewResolved = buildPromoPreview(promoEligibility);
    const promoApplied = promoPreviewResolved.applied;
    const walletBalanceForPricing = promoApplied ? 0 : walletBalance;

    const campaignEligibility = await safeEvaluateCampaignEligibility({
      campaign: campaignResolved.campaign,
      userId: user.id,
      settings: referralV2Settings,
    });
    let effectiveCampaign = campaignEligibility.allowed ? campaignResolved.campaign : null;
    let campaignSnapshot = buildCampaignSnapshot({
      campaign: effectiveCampaign,
      referrerReward: referralSettings.referrerReward,
      inviteeDiscount: referralSettings.inviteeDiscount,
      discountCapPercent: referralSettings.discountCapPercent,
      normalizedPromoCode: campaignResolved.normalizedPromoCode,
    });
    if (promoApplied) {
      effectiveCampaign = null;
      campaignSnapshot = buildCampaignSnapshot({
        campaign: null,
        referrerReward: referralSettings.referrerReward,
        inviteeDiscount: referralSettings.inviteeDiscount,
        discountCapPercent: referralSettings.discountCapPercent,
        normalizedPromoCode: campaignResolved.normalizedPromoCode,
      });
    }

    const supportTelegram = normalizeTelegramUsername(supportTelegramRaw);
    const fullName =
      [user.firstName, user.lastName]
        .map((x) => String(x || "").trim())
        .filter(Boolean)
        .join(" ") || String(user.displayName || "").trim();

    let pendingOrder = null;
    if (latestActiveOrder) {
      const slugRow = await withMissingTableFallback("Slug", null, () =>
        prisma.slug.findUnique({
          where: { fullSlug: latestActiveOrder.slug },
          select: {
            status: true,
            pendingExpiresAt: true,
          },
        }),
      );
      const isSubscriptionRenewal = String(latestActiveOrder.orderKind || "").toLowerCase() === "subscription_renewal";
      const slugIsPending = String(slugRow?.status || "") === "pending";
      if (isSubscriptionRenewal || slugIsPending) {
        pendingOrder = {
          id: latestActiveOrder.id,
          slug: latestActiveOrder.slug,
          status: latestActiveOrder.status,
          orderKind: latestActiveOrder.orderKind || "slug_purchase",
          requestedPlan: latestActiveOrder.requestedPlan,
          paymentReference: getOrderPaymentReference(latestActiveOrder.id),
          slugPrice: Number(latestActiveOrder.slugPrice || 0),
          planPrice: Number(latestActiveOrder.planPrice || 0),
          inviteeDiscountApplied: Number(latestActiveOrder.inviteeDiscountApplied || 0),
          promoDiscountApplied: Number(latestActiveOrder.promoDiscountApplied || 0),
          bonusSpent: Number(latestActiveOrder.bonusSpent || 0),
          discountCapApplied: Number(latestActiveOrder.discountCapApplied || 0),
          campaignId: latestActiveOrder.campaignId || null,
          promoCodeApplied: latestActiveOrder.promoCode || "",
          campaignSnapshot: latestActiveOrder.campaignSnapshot || null,
          fraudVerdict: latestActiveOrder.fraudVerdict || "allow",
          fraudHint: latestActiveOrder.fraudReason || "",
          totalOneTime:
            Number(latestActiveOrder.slugPrice || 0) +
            Number(latestActiveOrder.planPrice || 0),
          paymentRequired: Number(latestActiveOrder.slugPrice) + Number(latestActiveOrder.planPrice) > 0,
          paymentUrl: buildManualTelegramPaymentUrl({
            orderId: latestActiveOrder.id,
            slug: latestActiveOrder.slug,
            requestedPlan: latestActiveOrder.requestedPlan,
            reference: getOrderPaymentReference(latestActiveOrder.id),
            telegramUsername: supportTelegram,
            fullName,
            email: user.email || "",
            slugPrice: latestActiveOrder.slugPrice,
            planPrice: latestActiveOrder.planPrice,
            inviteeDiscountApplied: latestActiveOrder.inviteeDiscountApplied,
            promoDiscountApplied: latestActiveOrder.promoDiscountApplied,
            promoCode: latestActiveOrder.promoCode || "",
            bonusSpent: latestActiveOrder.bonusSpent,
            planMonthlyPriceUsd: Number(pricing?.planPremiumMonthlyPriceUsd || 2),
            totalAmount:
              Number(latestActiveOrder.slugPrice || 0) +
              Number(latestActiveOrder.planPrice || 0),
          }),
          createdAt: latestActiveOrder.createdAt,
          pendingExpiresAt: slugRow?.pendingExpiresAt || null,
        };
      }
    }

    let nextAction = "checkout";
    let canPurchase = true;
    let message = "";

    if (user.status === "blocked" || user.status === "deactivated") {
      nextAction = "blocked";
      canPurchase = false;
      message = "Аккаунт временно недоступен. Обратитесь в поддержку.";
    } else if (pendingOrder) {
      nextAction = "resume_pending";
      canPurchase = false;
      message = !pendingOrder.paymentRequired
        ? "Заявка ожидает подтверждения администратором. Оплата не требуется."
        : pendingOrder.orderKind === "subscription_renewal"
        ? "У вас уже есть незавершённое продление Premium. Продолжите оплату или отмените заказ."
        : `У вас уже есть незавершённый заказ ${pendingOrder.slug}. Продолжите оплату или отмените заказ.`;
    } else if (activeOrdersCount >= activeOrdersLimit) {
      nextAction = "limit_reached";
      canPurchase = false;
      message = `У вас уже есть ${activeOrdersLimit} активных заказов. Дождитесь обработки или отмените один.`;
    } else if (orderKind !== "subscription_renewal" && userSlugsCount >= slugLimit) {
      nextAction = "slug_limit_reached";
      canPurchase = false;
      message = "Достигнут лимит в 3 UNQ на аккаунт.";
    } else if (orderKind === "subscription_renewal") {
      nextAction = "checkout";
      canPurchase = true;
      message = subscription.isActive
        ? "Выберите продление Premium на месяц или год. Новый срок начнётся после текущего периода."
        : "После оплаты Premium будет продлён на выбранный срок.";
    }
    const discountCandidate = resolveInviteeDiscountCandidate({
      referralEnabled: referralSettings.enabled,
      campaignSnapshot,
      hasReferrer: Boolean(referrerLink?.referrerId),
      firstApprovedOrderExists,
      promoApplied,
    });
    const firstOrderEligible = discountCandidate.allowed;
    const inviteeDiscountCandidate = discountCandidate.amount;
    const referralPreview = computeDiscountAllocation({
      slugBasePrice: 0,
      slugPriceAfterProductDiscount: 0,
      inviteeDiscountCandidate,
      walletBalance: walletBalanceForPricing,
      discountCapPercent: campaignSnapshot.discountCapPercent,
    });

    res.json({
      authenticated: true,
      accountStatus: user.status || "active",
      currentPlan,
      requestedPlan,
      resolvedPlan,
      orderKind,
      canPurchase,
      nextAction,
      message,
      pricing: {
        ...pricing,
        planChargePreview: orderKind === "subscription_renewal"
          ? getPlanCharge({ currentPlan, pricing, user, forceSubscriptionCharge: true }) : 0,
      },
      limits: {
        activeOrdersLimit,
        activeOrdersCount,
        slugLimit,
        userSlugsCount,
      },
      subscription: {
        isActive: subscription.isActive,
        isExpired: subscription.isExpired,
        expiresAt: subscription.expiresAt ? subscription.expiresAt.toISOString() : null,
        daysLeft: subscription.daysLeft,
      },
      referral: {
        enabled: referralSettings.enabled,
        source: attribution.refSource,
        offer: attribution.refOffer,
        campaignApplied: campaignSnapshot.campaignApplied,
        campaignType: campaignSnapshot.campaignType,
        campaignName: campaignSnapshot.campaignName,
        refCode: referrerLink?.refCode || attribution.refCode || "",
        hasReferrer: Boolean(referrerLink?.referrerId),
        firstOrderEligible,
        walletBalance: walletBalanceForPricing,
        inviteeDiscountCandidate,
        bonusSpendCandidate: Math.max(0, Math.round(Number(walletBalanceForPricing || 0))),
        capPercent: campaignSnapshot.discountCapPercent,
        fraudVerdict: "allow",
        fraudHint: promoApplied ? "" : (discountCandidate.reason || campaignEligibility.reason || ""),
        breakdown: {
          inviteeDiscountApplied: referralPreview.inviteeDiscountApplied,
          bonusSpent: referralPreview.bonusSpent,
          discountCapApplied: referralPreview.discountCapApplied,
          productDiscountAmount: referralPreview.productDiscountAmount,
        },
      },
      promo: promoPreviewResolved,
      lucky: luckyState,
      pendingOrder,
    });
  }),
);
router.get(
  "/slug-pricing-config",
  asyncHandler(async (_req, res) => {
    const config = await getSlugPricingConfig();
    res.json(config);
  }),
);

router.get(
  "/official-unq-public-config",
  asyncHandler(async (_req, res) => {
    const config = await getOfficialUnqClientConfig();
    res.json(config);
  }),
);

router.post(
  "/order-request",
  publicOrderRateLimit,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const userSession = getUserSession(req);
    if (!userSession?.userId) {
      res.status(401).json({ error: "Unauthorized", code: "AUTH_REQUIRED" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userSession.userId },
      select: {
        id: true,
        telegramChatId: true,
        email: true,
        firstName: true,
        lastName: true,
        displayName: true,
        login: true,
        username: true,
        telegramUsername: true,
        plan: true,
        subscriptionStartedAt: true,
        subscriptionExpiresAt: true,
        subscriptionRenewedAt: true,
        status: true,
      },
    });

    if (!user || user.status === "blocked" || user.status === "deactivated") {
      res.status(403).json({ error: "Аккаунт недоступен", code: "ACCOUNT_DISABLED" });
      return;
    }

    const parsed = OrderRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({
        error: "Validation failed",
        issues: mapOrderValidationIssues(parsed.error),
      });
      return;
    }

    const payload = parsed.data;
    const slug = `${payload.letters}${payload.digits}`;
    const activeOrdersLimit = 3;
    const activeOrdersCount = await prisma.slugRequest.count({
      where: {
        userId: user.id,
        status: { in: ["new", "contacted", "paid"] },
      },
    });
    if (activeOrdersCount >= activeOrdersLimit) {
      res.status(429).json({
        error: `У вас уже есть ${activeOrdersLimit} активных заказов. Дождитесь обработки или отмените один.`,
        code: "TOO_MANY_ACTIVE_ORDERS",
        activeOrdersLimit,
      });
      return;
    }

    const attribution = resolveOrderAttribution({
      body: payload,
      query: req.query || {},
      path: req.path || req.originalUrl || "",
    });
    const promoCodeInput = normalizePromoCode(payload.promoCode || req.query?.promoCode || "");
    const [pricing, referralSettings, referralV2Settings, walletBalance, firstApprovedOrderExists, referrerLink, campaignResolved, promoPolicy, promoResolved] = await Promise.all([
      getPricingSettings(),
      getReferralV1Settings(),
      getReferralV2Settings(),
      safeGetWalletBalance(user.id),
      safeHasApprovedSlugPurchase(user.id),
      safeResolveReferrerForUser({
        userId: user.id,
        explicitRefCode: attribution.refCode || payload.refCode,
        sessionRefCode: req.session?.pendingRefCode,
      }),
      safeResolveCampaignForCheckout({
        source: attribution.refSource,
        offer: attribution.refOffer,
      }),
      getPromoPolicySettings(),
      resolvePromoForCheckout({ promoCode: promoCodeInput }),
    ]);
    const promoEligibility = await evaluatePromoEligibility({
      promo: promoResolved?.promo || null,
      slug,
      userId: user.id,
      firstApprovedOrderExists,
      policy: promoPolicy,
    });
    const promoPolicyEnabled = promoPolicy?.enabled !== undefined ? Boolean(promoPolicy.enabled) : true;
    const promoFirstOrderOnly = promoPolicy?.firstOrderOnly !== undefined ? Boolean(promoPolicy.firstOrderOnly) : true;
    const promoHasInput = Boolean(promoResolved?.normalizedPromoCode);
    if (promoHasInput && !promoEligibility.allowed) {
      return res.status(400).json({ code: "PROMO_INVALID", reason: promoEligibility.reason,
        error: promoEligibility.reason === "promo_slug_mismatch"
          ? "Промокод не подходит для этого UNQ." : "Промокод недоступен. Проверьте его или очистите поле." });
    }
    const promoApplied = promoEligibility.allowed;
    const promoSnapshot = {
      code: String(promoResolved?.normalizedPromoCode || ""),
      applied: promoApplied,
      name: promoApplied ? String(promoResolved?.promo?.name || "") : "",
      discountType: promoApplied ? String(promoResolved?.promo?.discountType || "") : "",
      discountValue: promoApplied ? Math.max(0, Math.round(Number(promoResolved?.promo?.discountValue || 0))) : 0,
      reason: promoHasInput ? (promoApplied ? "" : String(promoEligibility.reason || "promo_not_active")) : "",
      policy: {
        enabled: promoPolicyEnabled,
        firstOrderOnly: promoFirstOrderOnly,
      },
    };
    const walletBalanceForPricing = promoApplied ? 0 : walletBalance;

    const campaignEligibility = await safeEvaluateCampaignEligibility({
      campaign: campaignResolved.campaign,
      userId: user.id,
      settings: referralV2Settings,
    });
    let effectiveCampaign = campaignEligibility.allowed ? campaignResolved.campaign : null;
    if (promoApplied) {
      effectiveCampaign = null;
    }
    const campaignSnapshot = buildCampaignSnapshot({
      campaign: effectiveCampaign,
      referrerReward: referralSettings.referrerReward,
      inviteeDiscount: referralSettings.inviteeDiscount,
      discountCapPercent: referralSettings.discountCapPercent,
      normalizedPromoCode: campaignResolved.normalizedPromoCode,
    });
    // A number and a subscription are separate orders, including for older clients.
    const requestedPlan = "none";
    const slugLimit = 3;
    const ownedSlugs = await withMissingTableFallback("Slug", [], () =>
      prisma.slug.findMany({
        select: { fullSlug: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        take: slugLimit,
        where: {
          ownerId: user.id,
          status: { in: ["approved", "active", "paused", "private", "resale"] },
        },
      }),
    );
    if (ownedSlugs.length >= slugLimit) {
      res.status(403).json({
        error: "Достигнут лимит в 3 UNQ на аккаунт.",
        code: "PREMIUM_SLUG_LIMIT_REACHED",
      });
      return;
    }
    const state = await getSlugState(slug);
    const luckyState = await getLuckyStateForUser(user.id, { currentSlug: slug });
    const dropId = payload.dropId || null;
    let drop = null;
    if (dropId) {
      drop = await prisma.drop.findUnique({ where: { id: dropId } });
      if (!drop || !drop.isLive || drop.isFinished || drop.isSoldOut) {
        res.status(409).json({ error: "Drop is not active", code: "DROP_NOT_ACTIVE" });
        return;
      }
      const pool = Array.isArray(drop.slugsPool) ? drop.slugsPool : [];
      if (!pool.includes(slug)) {
        res.status(409).json({ error: "Slug is not part of this drop", code: "DROP_SLUG_MISMATCH" });
        return;
      }
    }
    if (!state.available) {
      if (state.reason === "drop_reserved" && dropId) {
        // allow checkout through active drop flow
      } else if (state.reason === "drop_reserved" && !dropId) {
        res.status(409).json({
          error: "Этот UNQ доступен только в активном дропе",
          reason: state.reason,
          code: "DROP_ONLY_SLUG",
        });
        return;
      } else {
        res.status(409).json({
          error: "Этот UNQ только что заняли. Выбери другой.",
          reason: state.reason,
          code: "SLUG_NOT_AVAILABLE",
        });
        return;
      }
    }

    const slugPricingConfig = await getSlugPricingConfig();
    const basePricing =
      typeof state.priceOverride === "number"
        ? {
          total: state.priceOverride,
        }
        : calculateSlugPrice({ letters: payload.letters, digits: payload.digits, config: slugPricingConfig });
    const slugMarkup = applySlugPriceMarkup(basePricing.total, pricing);
    const markedBasePricing = {
      ...basePricing,
      total: slugMarkup.finalPrice,
      rawTotal: slugMarkup.basePrice,
      markupPercent: slugMarkup.markupPercent,
      markupAmount: slugMarkup.markupAmount,
      markupComment: slugMarkup.comment,
    };
    const activeFlashSale = await getActiveFlashSaleForSlug(slug);
    const flashApplied = applyFlashSaleToPrice({
      slug,
      basePrice: markedBasePricing.total,
      sale: activeFlashSale,
    });
    const slugPriceAfterProductDiscount = flashApplied.finalPrice;
    const promoPricing = promoApplied
      ? applyPromoToPrice({
        basePrice: slugPriceAfterProductDiscount,
        promo: promoResolved?.promo || null,
      })
      : { finalPrice: slugPriceAfterProductDiscount, discountApplied: 0 };
    const promoDiscountApplied = promoPricing.discountApplied;
    const slugPriceAfterPromo = promoPricing.finalPrice;
    const fraudCheck = await runFraudCheck({
      userId: user.id,
      ipRaw: req.ip || req.get("x-forwarded-for") || req.get("x-real-ip") || "",
      userAgent: req.get("user-agent") || "",
      persist: false,
    });
    let effectiveCampaignForOrder = effectiveCampaign;
    let campaignSnapshotForOrder = campaignSnapshot;
    if (fraudCheck.verdict === "block") {
      effectiveCampaignForOrder = null;
      campaignSnapshotForOrder = buildCampaignSnapshot({
        campaign: null,
        referrerReward: referralSettings.referrerReward,
        inviteeDiscount: referralSettings.inviteeDiscount,
        discountCapPercent: referralSettings.discountCapPercent,
        normalizedPromoCode: campaignResolved.normalizedPromoCode,
      });
    }

    const discountCandidate = resolveInviteeDiscountCandidate({
      referralEnabled: referralSettings.enabled,
      campaignSnapshot: campaignSnapshotForOrder,
      hasReferrer: Boolean(referrerLink?.referrerId),
      firstApprovedOrderExists,
      promoApplied,
    });
    const firstOrderEligible = discountCandidate.allowed;
    const inviteeDiscountCandidate = discountCandidate.amount;
    const referralPricing = promoApplied
      ? {
        inviteeDiscountApplied: 0,
        bonusSpent: 0,
        discountCapApplied: 0,
        productDiscountAmount: flashApplied.discountAmount,
        finalSlugPayable: slugPriceAfterPromo,
      }
      : computeDiscountAllocation({
        slugBasePrice: markedBasePricing.total,
        slugPriceAfterProductDiscount,
        inviteeDiscountCandidate,
        walletBalance: walletBalanceForPricing,
        discountCapPercent: campaignSnapshotForOrder.discountCapPercent,
      });
    const finalSlugPrice = referralPricing.finalSlugPayable;
    const luckyPricing = applyLuckyDiscountToPrice(finalSlugPrice, luckyState);
    const luckyDiscountApplied = luckyPricing.discountApplied;
    const finalSlugPriceWithLucky = luckyPricing.finalPrice;
    const planPrice = 0;
    const requestedAt = new Date();
    const creditRequested = finalSlugPriceWithLucky > 0 && isCreditCheckout(payload.paymentMode);
    const creditMonths = normalizeCreditMonths(payload.creditMonths);
    const creditSchedule = creditRequested
      ? buildCreditSchedule({
        principalAmount: finalSlugPriceWithLucky,
        termMonths: creditMonths,
        startDate: requestedAt,
      })
      : null;
    if (creditRequested && !creditSchedule) {
      res.status(400).json({ error: "Выберите срок кредита от 1 до 6 месяцев", code: "INVALID_CREDIT_TERM" });
      return;
    }
    const totalOneTime = (creditSchedule ? creditSchedule.downPaymentAmount : finalSlugPriceWithLucky) + planPrice;
    const requestedTheme = normalizeTheme(payload.theme);
    if (!await canUseTheme(requestedTheme, user.id)) {
      res.status(403).json({ error: "Тема недоступна для этого аккаунта.", code: "THEME_RESTRICTED" });
      return;
    }
    const theme = requestedTheme && requestedTheme !== "default_dark" && (await listDeletedThemeKeys()).has(requestedTheme)
      ? "default_dark"
      : requestedTheme;
    const requestedOrderKind = "slug_purchase";
    const subscriptionMonths = 0;
    const pendingExpiryHours = Math.max(1, Math.min(168, Number(await getSetting("pending_expiry_hours", 24)) || 24));
    const pendingExpiresAt = new Date(Date.now() + pendingExpiryHours * 60 * 60 * 1000);
    const canUseSlugTable = await withMissingTableFallback("Slug", false, async () => {
      await prisma.slug.findFirst({
        select: { id: true },
      });
      return true;
    });

    let order = null;
    try {
      order = await prisma.$transaction(async (tx) => {
        if (promoApplied) {
          const reason = await checkPromoReservation(tx, {
            promo: promoResolved.promo, slug, userId: user.id, policy: promoPolicy,
            firstApprovedOrderExists, amount: promoDiscountApplied,
          });
          if (reason) throw Object.assign(new Error("Promo unavailable"), { code: "PROMO_INVALID", reason });
        }
        if (canUseSlugTable) {
          // Never write a buyer's discount to the inventory price on reservation.
          const reservation = { status: "pending", requestedAt, pendingExpiresAt };
          const existing = await tx.slug.findUnique({ where: { fullSlug: slug }, select: { status: true } });
          if (existing) {
            const result = await tx.slug.updateMany({
              where: { fullSlug: slug, status: "free" }, data: reservation,
            });
            if (!result.count) throw Object.assign(new Error("Slug unavailable"), { code: "SLUG_NOT_AVAILABLE" });
          } else {
            try {
              await tx.slug.create({ data: { letters: payload.letters, digits: payload.digits, fullSlug: slug, ...reservation } });
            } catch (error) {
              if (error.code !== "P2002") throw error;
              throw Object.assign(new Error("Slug unavailable"), { code: "SLUG_NOT_AVAILABLE" });
            }
          }
        }

        const slugRequest = await tx.slugRequest.create({
          data: {
            userId: user.id,
            slug,
            slugPrice: finalSlugPriceWithLucky,
            requestedPlan,
            orderKind: requestedOrderKind,
            subscriptionMonths,
            planPrice,
            status: "new",
            dropId: drop ? drop.id : null,
            flashSaleId: flashApplied.hasDiscount ? activeFlashSale.id : null,
            flashDiscountAmount: flashApplied.discountAmount,
            refCode: referrerLink?.refCode || attribution.refCode || null,
            refSource: attribution.refSource || null,
            refOffer: attribution.refOffer || null,
            campaignId: effectiveCampaignForOrder?.id || null,
            promoCode: promoApplied ? promoSnapshot.code : null,
            fraudVerdict: fraudCheck.verdict || "allow",
            fraudReason: fraudCheck.reason || null,
            campaignSnapshot: campaignSnapshotForOrder,
            inviteeDiscountApplied: referralPricing.inviteeDiscountApplied,
            promoDiscountApplied: promoDiscountApplied,
            bonusSpent: referralPricing.bonusSpent,
            discountCapApplied: referralPricing.discountCapApplied,
          },
          select: { id: true, status: true, slug: true },
        });

        if (creditSchedule && tx.credit && typeof tx.credit.create === "function") {
          await tx.credit.create({
            data: {
              userId: user.id,
              orderId: slugRequest.id,
              slug,
              principalAmount: creditSchedule.principalAmount,
              downPaymentAmount: creditSchedule.downPaymentAmount,
              financedAmount: creditSchedule.financedAmount,
              termMonths: creditSchedule.termMonths,
              monthlyAmount: creditSchedule.monthlyAmount,
              status: "active",
              startedAt: requestedAt,
              payments: {
                create: creditSchedule.payments.map((payment) => ({
                  installment: payment.installment,
                  amount: payment.amount,
                  dueDate: payment.dueDate,
                  status: "pending",
                })),
              },
            },
          });
        }

        if (tx.referralFraudCheck) {
          await tx.referralFraudCheck.create({
            data: {
              orderId: slugRequest.id,
              userId: user.id,
              ipHash: fraudCheck.ipHash || null,
              deviceHash: fraudCheck.deviceHash || null,
              velocityIpCount: Number(fraudCheck.velocityIpCount || 0),
              velocityDeviceCount: Number(fraudCheck.velocityDeviceCount || 0),
              score: Number(fraudCheck.score || 0),
              reason: fraudCheck.reason || null,
              verdict: fraudCheck.verdict || "allow",
            },
          });
        }

        if (effectiveCampaignForOrder?.id) {
          await reserveCampaignUsage({
            tx,
            campaignId: effectiveCampaignForOrder.id,
            userId: user.id,
            orderId: slugRequest.id,
            amountSpent: referralPricing.inviteeDiscountApplied,
            idempotencyKey: `campaign:${effectiveCampaignForOrder.id}:order:${slugRequest.id}:reserve`,
          });
        }

        return slugRequest;
      });
    } catch (error) {
      if (error?.code === "PROMO_INVALID") {
        return res.status(409).json({ code: error.code, reason: error.reason, error: "Условия промокода изменились. Проверьте его ещё раз." });
      }
      if (error && error.code === "SLUG_NOT_AVAILABLE") {
        res.status(409).json({
          error: "Этот UNQ только что заняли. Выбери другой.",
          reason: error.reason || "taken",
          code: "SLUG_NOT_AVAILABLE",
        });
        return;
      }
      throw error;
    }

    let telegramDelivered = true;
    let telegramError = null;
    const payment = await buildOrderPaymentDraft({
      orderId: order.id,
      amount: totalOneTime,
    });
    const supportTelegram = normalizeTelegramUsername(
      await getSetting("contact_support_telegram", `@${FALLBACK_SUPPORT_TELEGRAM}`),
    );
    const fullName =
      String(payload.name || "").trim() ||
      [user.firstName, user.lastName].map((x) => String(x || "").trim()).filter(Boolean).join(" ");
    const paymentTelegramUrl = buildManualTelegramPaymentUrl({
      orderId: order.id,
      slug,
      requestedPlan,
      reference: payment.reference,
      telegramUsername: supportTelegram,
      fullName,
      email: user.email || "",
      slugPrice: finalSlugPriceWithLucky,
      slugPriceBeforeDiscount: slugPriceAfterProductDiscount,
      inviteeDiscountApplied: referralPricing.inviteeDiscountApplied,
      promoDiscountApplied,
      promoCode: promoApplied ? promoSnapshot.code : "",
      bonusSpent: referralPricing.bonusSpent,
      luckyDiscountApplied,
      planPrice,
      planMonthlyPriceUsd: Number(pricing?.planPremiumMonthlyPriceUsd || 2),
      totalAmount: totalOneTime,
    });
    try {
      await sendOrderRequestToTelegram({
        orderId: order.id,
        ownedSlugs: ownedSlugs.map((item) => item.fullSlug),
        pendingExpiryHours,
        name: fullName,
        telegramId: user.telegramChatId || "",
        email: user.email || "",
        username: user.telegramUsername || "",
        slug,
        slugPriceLabel: `${formatPrice(finalSlugPriceWithLucky)} сум`,
        tariff: requestedPlan,
        promoCode: promoApplied ? promoSnapshot.code : null,
        tariffPriceLabel: toTelegramPlanPriceLabel({
          requestedPlan,
          planPrice,
          planMonthlyPriceUsd: Number(pricing?.planPremiumMonthlyPriceUsd || 2),
        }),
        contact: user.login ? `@${user.login}` : "",
        totalOneTimeLabel: toTelegramTotalPriceLabel({
          requestedPlan,
          slugPrice: finalSlugPriceWithLucky,
          planPrice,
          totalAmount: totalOneTime,
          planMonthlyPriceUsd: Number(pricing?.planPremiumMonthlyPriceUsd || 2),
        }),
        statusLabel: toOrderStatusLabel("NEW"),
        themeLabel: theme || "default_dark",
        payment,
        credit: creditSchedule
          ? {
            downPaymentAmount: creditSchedule.downPaymentAmount,
            financedAmount: creditSchedule.financedAmount,
            termMonths: creditSchedule.termMonths,
            monthlyAmount: creditSchedule.monthlyAmount,
          }
          : null,
      });
    } catch (error) {
      if (error instanceof TelegramConfigError) {
        console.error("[express-app] telegram config missing for order-request");
        telegramDelivered = false;
        telegramError = "Telegram is not configured";
      } else if (error instanceof TelegramDeliveryError) {
        console.error("[express-app] telegram delivery failed", error.message);
        telegramDelivered = false;
        telegramError = "Failed to deliver request";
      } else {
        telegramDelivered = false;
        telegramError = "Telegram unavailable";
        console.error("[order-request] Telegram unavailable", error.name);
      }
    }

    try {
      await logPaymentEvent({
        orderId: order.id,
        userId: user.id,
        status: "new",
        provider: payment.provider,
        reference: payment.reference,
        amount: payment.amount,
        actor: `user:${user.id}`,
        source: "order_request",
        note: telegramDelivered ? "Order created" : `Order created, telegram warning: ${telegramError || "unknown"}`,
      });
    } catch (error) {
      console.error("[express-app] failed to log payment event for order request", error);
    }

    res.json({
      ok: true,
      orderId: order.id,
      pendingExpiresAt,
      paymentRequired: totalOneTime > 0,
      telegramDelivered,
      pricing: {
        slugBasePrice: Math.max(0, Math.round(Number(basePricing.total || 0))),
        slugPriceAfterProductDiscount: slugPriceAfterProductDiscount,
        productDiscountAmount: referralPricing.productDiscountAmount,
        campaignApplied: campaignSnapshotForOrder.campaignApplied,
        campaignType: campaignSnapshotForOrder.campaignType,
        campaignName: campaignSnapshotForOrder.campaignName,
        promoCodeApplied: promoApplied ? promoSnapshot.code : "",
        promoDiscountApplied,
        inviteeDiscountApplied: referralPricing.inviteeDiscountApplied,
        bonusSpent: referralPricing.bonusSpent,
        discountCapApplied: referralPricing.discountCapApplied,
        luckyDiscountApplied,
        slugPriceBeforeLucky: finalSlugPrice,
        fraudVerdict: fraudCheck.verdict || "allow",
        fraudHint: fraudCheck.reason || "",
        slugPrice: finalSlugPriceWithLucky,
        paymentMode: creditSchedule ? "credit" : "cash",
        credit: creditSchedule
          ? {
            downPaymentAmount: creditSchedule.downPaymentAmount,
            financedAmount: creditSchedule.financedAmount,
            termMonths: creditSchedule.termMonths,
            monthlyAmount: creditSchedule.monthlyAmount,
            payments: creditSchedule.payments.map((payment) => ({
              installment: payment.installment,
              amount: payment.amount,
              dueDate: payment.dueDate,
            })),
          }
          : null,
        planPrice,
        totalOneTime,
      },
      referral: {
        enabled: referralSettings.enabled,
        source: attribution.refSource,
        offer: attribution.refOffer,
        campaignApplied: campaignSnapshotForOrder.campaignApplied,
        campaignType: campaignSnapshotForOrder.campaignType,
        campaignName: campaignSnapshotForOrder.campaignName,
        campaignId: campaignSnapshotForOrder.campaignId,
        refCode: referrerLink?.refCode || attribution.refCode || "",
        hasReferrer: Boolean(referrerLink?.referrerId),
        firstOrderEligible,
        walletBalance: walletBalanceForPricing,
        capPercent: campaignSnapshotForOrder.discountCapPercent,
        rewardAmount: campaignSnapshotForOrder.referrerReward,
        fraudVerdict: fraudCheck.verdict || "allow",
        fraudHint: promoApplied ? "" : (discountCandidate.reason || fraudCheck.reason || ""),
      },
      promo: promoSnapshot,
      lucky: luckyState,
      payment,
      paymentLinks: {
        telegramUrl: paymentTelegramUrl,
      },
      flashSale: flashApplied.hasDiscount
        ? {
          saleId: activeFlashSale.id,
          discountAmount: flashApplied.discountAmount,
          discountPercent: flashApplied.discountPercent,
          basePrice: flashApplied.basePrice,
          finalPrice: flashApplied.finalPrice,
        }
        : null,
      ...(telegramDelivered ? {} : { warning: telegramError }),
    });

    if (drop) {
      try {
        await markDropSlugSold({ dropId: drop.id, slug });
      } catch (error) {
        console.error("[express-app] failed to mark drop slug sold", error);
      }
    }
  }),
);

router.post(
  "/order-request/:orderId/cancel",
  requireUserApi,
  asyncHandler(async (req, res) => {
    const sessionUser = getUserSession(req);
    const sessionUserId = sessionUser?.userId ? String(sessionUser.userId) : "";
    const orderId = String(req.params.orderId || "").trim();

    if (!sessionUserId) {
      res.status(401).json({ error: "Unauthorized", code: "AUTH_REQUIRED" });
      return;
    }

    if (!orderId) {
      res.status(400).json({ error: "Order ID is required" });
      return;
    }

    // Find order
    const order = await prisma.slugRequest.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        userId: true,
        slug: true,
        orderKind: true,
        status: true,
        createdAt: true,
      },
    });

    if (!order) {
      res.status(404).json({ error: "Заказ не найден" });
      return;
    }

    // Check ownership
    if (String(order.userId || "") !== sessionUserId) {
      res.status(403).json({ error: "Это не ваш заказ" });
      return;
    }

    const orderStatus = String(order.status || "").toLowerCase();
    const cancelableStatuses = new Set(["new", "contacted", "paid"]);

    // Allow cancellation for any unfinished order statuses shown in precheck.
    if (!cancelableStatuses.has(orderStatus)) {
      res.status(400).json({
        error: "Нельзя отменить заказ в статусе: " + order.status,
        currentStatus: order.status,
      });
      return;
    }

    const isSubscriptionRenewal = String(order.orderKind || "").toLowerCase() === "subscription_renewal";

    // Update order status to rejected. Only release pending purchase slugs;
    // renewal orders reuse the owner's current slug as context and must not free it.
    const cancelled = await prisma.$transaction(async (tx) => {
      const change = await tx.slugRequest.updateMany({
        where: { id: order.id, status: order.status },
        data: {
          status: "rejected",
          adminNote: "Отменено пользователем",
        },
      });
      if (!change.count) return false;

      if (!isSubscriptionRenewal) {
        await tx.slug.updateMany({
          where: {
            fullSlug: order.slug,
            status: "pending",
          },
          data: {
            status: "free",
            ownerId: null,
            isPrimary: false,
            pendingExpiresAt: null,
            requestedAt: null,
            approvedAt: null,
            activatedAt: null,
            pauseMessage: null,
          },
        });
      }

      if (tx.referralCampaignUsage) {
        await tx.referralCampaignUsage.updateMany({
          where: {
            orderId: order.id,
            status: "reserved",
          },
          data: {
            status: "released",
            releasedAt: new Date(),
          },
        });
      }
      return true;
    });
    if (!cancelled) return res.status(409).json({ error: "Заявка уже обработана или изменилась" });

    // Log cancellation event
    try {
      await logPaymentEvent({
        orderId: order.id,
        userId: sessionUserId,
        status: "rejected",
        provider: "manual_tg",
        reference: getOrderPaymentReference(order.id),
        amount: 0,
        actor: `user:${sessionUserId}`,
        source: "user_cancel",
        note: "User cancelled order",
      });
    } catch (error) {
      console.error("[express-app] failed to log cancel event", error);
    }

    res.json({
      ok: true,
      message: "Заказ отменён, slug освобождён",
      orderId: order.id,
      slug: order.slug,
    });
  }),
);

router.post(
  "/private-access/:slug/unlock",
  asyncHandler(async (req, res) => {
    const slug = sanitizeSlug(req.params.slug);
    if (!slug) {
      res.status(400).json({ error: "Slug is required", code: "VALIDATION_ERROR" });
      return;
    }

    const slugRow = await findSlugForPrivateAccess(slug);
    if (!slugRow || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      clearPrivateAccessCookie(req, res);
      res.status(404).json({ error: "Card not found", code: "NOT_FOUND" });
      return;
    }

    if (slugRow.status !== "private") {
      clearPrivateAccessCookie(req, res);
      res.json({ ok: true, granted: true, token: null, expiresAt: null, ttlSeconds: 0 });
      return;
    }

    const password = String(req.body?.password || "");
    const matchedPassword = await verifyPrivatePasswordForOwner(slugRow.ownerId, password);
    if (!matchedPassword) {
      res.status(401).json({ error: "Неверный пароль", code: "PRIVATE_ACCESS_INVALID_PASSWORD" });
      return;
    }

    const expiresAt = Date.now() + PRIVATE_ACCESS_TTL_MS;
    const token = createPrivateAccessToken({
      slug,
      ownerId: slugRow.ownerId,
      passwordId: matchedPassword.passwordId,
      exp: expiresAt,
      iat: Date.now(),
    });

    setPrivateAccessCookie(req, res, token, expiresAt);
    res.json(buildPrivateAccessResponsePayload({ token, expiresAt }));
  }),
);

router.post(
  "/private-access/:slug/resume",
  asyncHandler(async (req, res) => {
    const slug = sanitizeSlug(req.params.slug);
    if (!slug) {
      res.status(400).json({ error: "Slug is required", code: "VALIDATION_ERROR" });
      return;
    }

    const slugRow = await findSlugForPrivateAccess(slug);
    if (!slugRow || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      clearPrivateAccessCookie(req, res);
      res.status(404).json({ error: "Card not found", code: "NOT_FOUND" });
      return;
    }

    if (slugRow.status !== "private") {
      clearPrivateAccessCookie(req, res);
      res.json({ ok: true, granted: true, token: null, expiresAt: null, ttlSeconds: 0 });
      return;
    }

    const providedToken = String(req.body?.token || "").trim() || extractPrivateAccessToken(req);
    const payload = verifyPrivateAccessToken(providedToken, {
      slug,
      ownerId: slugRow.ownerId,
    });
    if (!payload) {
      clearPrivateAccessCookie(req, res);
      res.status(401).json({ error: "Сеанс истек", code: "PRIVATE_ACCESS_SESSION_EXPIRED" });
      return;
    }

    setPrivateAccessCookie(req, res, providedToken, payload.exp);
    res.json(buildPrivateAccessResponsePayload({ token: providedToken, expiresAt: payload.exp }));
  }),
);

router.post(
  "/private-access/:slug/lock",
  requireSameOrigin,
  asyncHandler(async (_req, res) => {
    clearPrivateAccessCookie(_req, res);
    res.json({ ok: true });
  }),
);

router.get(
  "/:slug/wall-posts",
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findPublicWallSlugOwner(requestedSlug);
    if (!slugRow || slugRow.status !== "active" || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found", code: "CARD_NOT_FOUND" });
      return;
    }

    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    const page = resolveWallPage(req.query.page);
    const pageSize = resolveWallPageSize(req.query.pageSize, WALL_PUBLIC_PAGE_SIZE, 20);

    try {
      const payload = await listPublicWallPosts({
        ownerId: slugRow.ownerId,
        viewerUserId,
        page,
        pageSize,
      });
      res.json(payload);
    } catch (error) {
      if (isWallStorageMissing(error)) {
        res.json({
          items: [],
          pagination: { page, pageSize, total: 0, hasMore: false },
        });
        return;
      }
      throw error;
    }
  }),
);

router.put(
  "/:slug/wall-posts/:postId/like",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findPublicWallSlugOwner(requestedSlug);
    if (!slugRow || slugRow.status !== "active" || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found", code: "CARD_NOT_FOUND" });
      return;
    }

    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    try {
      const post = await addWallPostLike({
        ownerId: slugRow.ownerId,
        postId: req.params.postId,
        viewerUserId,
      });
      res.json({ ok: true, post });
    } catch (error) {
      if (isWallStorageMissing(error)) {
        res.status(503).json({ error: "Wall storage unavailable", code: "WALL_STORAGE_UNAVAILABLE" });
        return;
      }
      if (error?.code === "WALL_POST_NOT_FOUND") {
        res.status(404).json({ error: "Пост не найден", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.delete(
  "/:slug/wall-posts/:postId/like",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findPublicWallSlugOwner(requestedSlug);
    if (!slugRow || slugRow.status !== "active" || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found", code: "CARD_NOT_FOUND" });
      return;
    }

    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    try {
      const post = await removeWallPostLike({
        ownerId: slugRow.ownerId,
        postId: req.params.postId,
        viewerUserId,
      });
      res.json({ ok: true, post });
    } catch (error) {
      if (isWallStorageMissing(error)) {
        res.status(503).json({ error: "Wall storage unavailable", code: "WALL_STORAGE_UNAVAILABLE" });
        return;
      }
      if (error?.code === "WALL_POST_NOT_FOUND") {
        res.status(404).json({ error: "Пост не найден", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.put(
  "/:slug/wishlist/:itemId/like",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const slugRow = await findPublicWallSlugOwner(sanitizeSlug(req.params.slug));
    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    if (!slugRow || slugRow.status !== "active" || !slugRow.ownerId || !viewerUserId || !isPublicOwnerAvailable(slugRow.owner)) {
      return res.status(404).json({ error: "Card not found" });
    }
    const itemId = String(req.params.itemId || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) {
      return res.status(404).json({ error: "Хотелка не найдена" });
    }
    const result = await prisma.$transaction(async (tx) => {
      const owned = await tx.$queryRawUnsafe("SELECT id FROM profile_wishlist_items WHERE id = $1::uuid AND owner_id = $2::uuid LIMIT 1", itemId, slugRow.ownerId);
      if (!owned[0]) return null;
      const existing = await tx.$queryRawUnsafe("SELECT 1 FROM profile_wishlist_item_likes WHERE wishlist_item_id = $1::uuid AND user_id = $2::uuid", itemId, viewerUserId);
      if (existing[0]) {
        await tx.$executeRawUnsafe("DELETE FROM profile_wishlist_item_likes WHERE wishlist_item_id = $1::uuid AND user_id = $2::uuid", itemId, viewerUserId);
      } else {
        await tx.$executeRawUnsafe("INSERT INTO profile_wishlist_item_likes (wishlist_item_id, user_id) VALUES ($1::uuid, $2::uuid) ON CONFLICT DO NOTHING", itemId, viewerUserId);
      }
      return !existing[0];
    });
    if (result === null) return res.status(404).json({ error: "Хотелка не найдена" });
    const item = (await listWishlistItems(slugRow.ownerId, { visibleOnly: true, viewerUserId })).find((entry) => entry.id === itemId);
    res.json({ ok: true, item });
  }),
);

router.post(
  "/:slug/wall-posts/:postId/comments",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findPublicWallSlugOwner(requestedSlug);
    if (!slugRow || slugRow.status !== "active" || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found", code: "CARD_NOT_FOUND" });
      return;
    }

    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    try {
      const post = await addWallPostComment({
        ownerId: slugRow.ownerId,
        postId: req.params.postId,
        viewerUserId,
        content: req.body?.content,
      });
      res.status(201).json({ ok: true, post });
    } catch (error) {
      if (isWallStorageMissing(error)) {
        res.status(503).json({ error: "Wall storage unavailable", code: "WALL_STORAGE_UNAVAILABLE" });
        return;
      }
      if (error?.code === "WALL_POST_NOT_FOUND" || error?.code === "WALL_COMMENT_NOT_FOUND") {
        res.status(404).json({ error: "Пост или комментарий не найден", code: error.code });
        return;
      }
      if (error?.code === "WALL_COMMENT_CONTENT_REQUIRED") {
        res.status(400).json({ error: "Текст комментария обязателен", code: error.code });
        return;
      }
      if (error?.code === "WALL_POST_NOT_COMMENTABLE") {
        res.status(409).json({ error: error.message || "Комментарии недоступны для этого поста", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.delete(
  "/:slug/wall-posts/:postId/comments/:commentId",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findPublicWallSlugOwner(requestedSlug);
    if (!slugRow || slugRow.status !== "active" || !slugRow.ownerId || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found", code: "CARD_NOT_FOUND" });
      return;
    }

    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    try {
      const post = await deleteWallPostComment({
        ownerId: slugRow.ownerId,
        postId: req.params.postId,
        commentId: req.params.commentId,
        viewerUserId,
      });
      res.json({ ok: true, post });
    } catch (error) {
      if (isWallStorageMissing(error)) {
        res.status(503).json({ error: "Wall storage unavailable", code: "WALL_STORAGE_UNAVAILABLE" });
        return;
      }
      if (error?.code === "WALL_POST_NOT_FOUND" || error?.code === "WALL_COMMENT_NOT_FOUND") {
        res.status(404).json({ error: "Пост или комментарий не найден", code: error.code });
        return;
      }
      if (error?.code === "WALL_COMMENT_FORBIDDEN") {
        res.status(403).json({ error: "Можно удалить только свой комментарий или комментарий под своим постом", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.post(
  "/:slug/follow",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const viewerUserId = String(getUserSession(req)?.userId || "").trim();

    try {
      const result = await followUserBySlug({
        slug: requestedSlug,
        followerUserId: viewerUserId,
        summaryScope: "public",
      });
      res.json({
        ok: true,
        followed: true,
        summary: result.summary || null,
      });
    } catch (error) {
      if (error?.code === "AUTH_REQUIRED") {
        res.status(401).json({ error: "Unauthorized", code: error.code });
        return;
      }
      if (error?.code === "FOLLOW_TARGET_NOT_FOUND") {
        res.status(404).json({ error: "Card not found", code: error.code });
        return;
      }
      if (error?.code === "FOLLOW_SELF_FORBIDDEN") {
        res.status(409).json({ error: "Нельзя подписаться на себя", code: error.code });
        return;
      }
      if (error?.code === "FOLLOW_STORAGE_UNAVAILABLE") {
        res.status(503).json({ error: "Follow storage unavailable", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.delete(
  "/:slug/follow",
  requireUserApi,
  requireSameOrigin,
  requireCsrfToken,
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const viewerUserId = String(getUserSession(req)?.userId || "").trim();

    try {
      const result = await unfollowUserBySlug({
        slug: requestedSlug,
        followerUserId: viewerUserId,
        summaryScope: "public",
      });
      res.json({
        ok: true,
        followed: false,
        summary: result.summary || null,
      });
    } catch (error) {
      if (error?.code === "AUTH_REQUIRED") {
        res.status(401).json({ error: "Unauthorized", code: error.code });
        return;
      }
      if (error?.code === "FOLLOW_TARGET_NOT_FOUND") {
        res.status(404).json({ error: "Card not found", code: error.code });
        return;
      }
      if (error?.code === "FOLLOW_SELF_FORBIDDEN") {
        res.status(409).json({ error: "Нельзя отписаться от себя", code: error.code });
        return;
      }
      if (error?.code === "FOLLOW_STORAGE_UNAVAILABLE") {
        res.status(503).json({ error: "Follow storage unavailable", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.get(
  "/:slug/follows",
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findPublicWallSlugOwner(requestedSlug);
    if (
      !slugRow ||
      !slugRow.ownerId ||
      !isPublicOwnerAvailable(slugRow.owner) ||
      !["approved", "active", "private", "paused"].includes(String(slugRow.status || "").trim().toLowerCase())
    ) {
      res.status(404).json({ error: "Card not found", code: "CARD_NOT_FOUND" });
      return;
    }

    const viewerUserId = String(getUserSession(req)?.userId || "").trim();
    const type = normalizeFollowListType(req.query.type);
    const page = resolveFollowPage(req.query.page);
    const pageSize = resolveFollowListPageSize(req.query.pageSize, FOLLOW_LIST_PAGE_SIZE, 50);
    res.set("Cache-Control", "private, no-store");
    const socialSettings = await getSocialSettings(slugRow.ownerId);
    const [payload, summary] = await Promise.all([
      listFollowItemsByOwner({
        socialSettings,
        ownerId: slugRow.ownerId,
        type,
        viewerUserId,
        page,
        pageSize,
        scope: "public",
      }),
      getFollowSummaryForOwner({
        socialSettings,
        ownerId: slugRow.ownerId,
        viewerUserId,
        scope: "public",
      }),
    ]);

    res.json({
      ok: true,
      slug: requestedSlug,
      type,
      hidden: payload.hidden === true,
      items: Array.isArray(payload?.items) ? payload.items : [],
      pagination: payload?.pagination || { page, pageSize, total: 0, hasMore: false },
      summary,
    });
  }),
);

router.post(
  "/:slug/click",
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const buttonType = normalizeButtonType(req.body?.buttonType);
    const sessionId = getAnalyticsSessionId(req, res);

    const slugRow = await findSlugForPrivateAccess(requestedSlug);

    if (!slugRow || !["active", "private"].includes(slugRow.status) || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      const dedupeSince = new Date(Date.now() - 30 * 1000);
      try {
        await tx.$executeRaw`
          INSERT INTO analytics_clicks (
            slug,
            button_type,
            session_id
          )
          SELECT
            ${slugRow.fullSlug},
            ${buttonType},
            ${sessionId}
          WHERE NOT EXISTS (
            SELECT 1
            FROM analytics_clicks ac
            WHERE ac.slug = ${slugRow.fullSlug}
              AND ac.button_type = ${buttonType}
              AND ac.session_id = ${sessionId}
              AND ac.clicked_at >= ${dedupeSince}
          )
        `;
      } catch (error) {
        if (!isMissingStorageError(error) && !isMissingModelColumn(error, "AnalyticsClick")) {
          throw error;
        }
        if (tx.analyticsClick) {
          await tx.analyticsClick.create({
            data: {
              slug: slugRow.fullSlug,
              buttonType,
            },
          });
        }
      }
    });

    res.json({ ok: true });
  }),
);

router.post(
  "/:slug/view",
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);

    const slugRow = await findSlugForPrivateAccess(requestedSlug);

    if (!slugRow || !["active", "private"].includes(slugRow.status) || !isPublicOwnerAvailable(slugRow.owner)) {
      res.status(404).json({ error: "Card not found" });
      return;
    }

    void recordView({
      req,
      res,
      ownerSlug: slugRow.fullSlug,
      ownerId: slugRow.ownerId || null,
      sourceInput: req.query?.src || req.body?.src,
      trackTelegram: slugRow.status === "active",
    }).catch((error) => {
      console.error("[express-app] failed to write slug analytics view", error);
    });
    res.json({ ok: true });
  }),
);
router.get(
  "/:slug/vcf",
  asyncHandler(async (req, res) => {
    const requestedSlug = sanitizeSlug(req.params.slug);
    const slugRow = await findSlugForPrivateAccess(requestedSlug);

    if (slugRow && ["active", "private"].includes(slugRow.status) && slugRow.ownerId && isPublicOwnerAvailable(slugRow.owner)) {
      const [user, profileCard] = await Promise.all([
        prisma.user.findUnique({
          where: { id: slugRow.ownerId },
          select: { firstName: true, username: true },
        }),
        prisma.profileCard.findUnique({
          where: { ownerId: slugRow.ownerId },
          select: {
            name: true,
            buttons: true,
            bio: true,
            hashtag: true,
            email: true,
            extraPhone: true,
            address: true,
            postcode: true,
          },
        }),
      ]);

      if (profileCard) {
        const buttons = Array.isArray(profileCard.buttons) ? profileCard.buttons : [];
        const firstPhone = buttons.find((item) => {
          const type = String(item?.type || "").toLowerCase();
          const href = String(item?.href || item?.value || "").toLowerCase();
          return type === "phone" || href.startsWith("tel:");
        });
        const firstEmail = buttons.find((item) => {
          const type = String(item?.type || "").toLowerCase();
          const href = String(item?.href || item?.value || "").toLowerCase();
          return type === "email" || href.startsWith("mailto:");
        });

        const phoneRaw = String(firstPhone?.value || firstPhone?.href || "").replace(/^tel:/i, "");
        const emailRaw = String(firstEmail?.value || firstEmail?.href || "").replace(/^mailto:/i, "");
        const payload = generateVCard({
          slug: slugRow.fullSlug,
          isActive: true,
          name: profileCard.name || user?.firstName || user?.username || slugRow.fullSlug,
          phone: phoneRaw || "+998000000000",
          email: profileCard.email || emailRaw || undefined,
          extraPhone: profileCard.extraPhone || undefined,
          address: profileCard.address || "",
          postcode: profileCard.postcode || "",
          hashtag: profileCard.hashtag || profileCard.bio || "",
        });

        res.setHeader("Content-Type", "text/vcard; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${slugRow.fullSlug}.vcf"`);
        res.setHeader("Cache-Control", "no-store");
        res.send(payload);
        return;
      }
    }

    res.status(404).json({ error: "Card not found" });
  }),
);

module.exports = {
  publicApiRouter: router,
};
