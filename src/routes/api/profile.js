const { randomUUID } = require("node:crypto");
const express = require("express");
const multer = require("multer");

const { prisma } = require("../../db/prisma");
const { env } = require("../../config/env");
const { asyncHandler } = require("../../middleware/async");
const { requireUserApi, getUserSession, logoutUserSession } = require("../../middleware/auth");
const { listNotifications, markNotificationsRead, ID_PATTERN } = require("../../services/cabinet-notifications");
const { logUserActivity } = require("../../utils/user-activity");
const { requireSameOrigin } = require("../../middleware/same-origin");
const { requireCsrfToken } = require("../../middleware/csrf");
const {
  PROFILE_THEMES,
  PROFILE_AVATAR_FRAMES,
  PROFILE_EMOJI_BACKGROUNDS,
  getEffectivePlan,
  getSlugLimit,
  getTagLimit,
  getButtonLimit,
  canCreateCard,
  canAccessAnalytics,
  normalizeCardThemeKey,
  normalizeAvatarFrameByPlan,
  normalizeEmojiBackgroundByPlan,
  normalizeColor,
  normalizeTags,
  normalizeButtons,
  normalizeDisplayName,
  getPlanBadgeLabel,
} = require("../../services/profile");
const {
  isWallStorageMissing,
  canUseWall,
  getWallSummary,
  getOwnerWallPostItem,
  listWallPostsByOwner,
  createWallPost,
  updateWallPostContentAsOwner,
  deleteWallPostAsOwner,
  addWallPostComment,
  deleteWallPostComment,
  resolveWallPage,
  resolveWallPageSize,
  WALL_OWNER_PAGE_SIZE,
} = require("../../services/profile-wall");
const {
  FOLLOW_LIST_PAGE_SIZE,
  getFollowSummaryForOwner,
  listFollowItemsByOwner,
  markFollowNotificationsRead,
  normalizeFollowListType,
  resolveFollowPage,
  resolveFollowPageSize: resolveFollowListPageSize,
} = require("../../services/follows");
const {
  isSupportedAvatarBuffer,
  saveAvatarFromBuffer,
  deleteAvatarByPublicPath,
  buildAvatarSlug,
} = require("../../services/avatar");
const { getProfileScoreByUserId, recalculateAndRefreshPercentiles } = require("../../services/unq-score");
const { getPricingSettings, getBraceletPrice, getPlanCharge } = require("../../services/pricing-settings");
const {
  getSubscriptionSnapshot,
  getSubscriptionRenewalWindow,
} = require("../../services/subscription");
const { sendOrderRequestToTelegram, sendVerificationRequestToAdmin, sendViolationReportToAdmin } = require("../../services/telegram");
const { createTelegramLink, unlinkTelegram } = require("../../services/telegram-account");
const { sendAccountDeactivatedEmail } = require("../../services/email");
const { resolveUzbekistanCity } = require("../../constants/uzbekistan-cities");
const { getSetting } = require("../../services/platform-settings");
const { getOrderPaymentReference, buildManualTelegramPaymentUrl, normalizeTelegramUsername } = require("../../services/payment-flow");
const {
  getPetCatalog,
  getPetPriceFromCatalog,
  normalizePetType,
  normalizePetDisplayName,
  resolvePetDisplayName,
  mapProfileCardPet,
  sortProfileCardPets,
  buildPetPaymentUrl,
  mapPetPurchaseRequest,
} = require("../../services/pets");
const {
  PRIVATE_PASSWORD_MIN_LENGTH,
  PRIVATE_PASSWORD_MAX_COUNT,
  normalizePrivatePasswordLabel,
  normalizePrivatePasswordValue,
  validatePrivatePasswordValue,
  hashPrivatePassword,
  comparePrivatePassword,
} = require("../../services/private-access");
const {
  applyProfileSettingsSessionUser,
  buildProfileSettingsUserPayload,
  resolveProfileSettingsLoginUpdate,
} = require("../../services/profile-account-settings");
const {
  findTrackById,
  listTracks,
  normalizeTrackId,
} = require("../../services/profile-music");
const {
  createLibraryPetApplication,
  findLibraryPetById,
  isLibraryPetOwnedByUser,
  listLibraryPets,
  normalizeLibraryPetId,
  updateUserLibraryPetPreferences,
} = require("../../services/profile-pets-library");
const { findPublicThemeConfigByKey, canUseTheme } = require("../../services/theme-configs");
const { readCardMention, searchMentionAccounts, saveCardMention, MentionError } = require("../../services/card-mentions");
const { isSeasonalTheme, listSeasonalThemes, setProfileSeasonalTheme, clearProfileSeasonalTheme } = require("../../services/seasonal-themes");
const {
  PUBLIC_HANDLE_SLUG_STATUSES,
  getActivePublicHandle,
  getFreeProfileHandle,
  getFreeProfileUserSelect,
  hasActivePublicProfile,
} = require("../../services/public-handle");
const { mapCreditForClient } = require("../../services/credits");
const { MAX_WISHLIST_ITEMS, normalizeWishlistItem, listWishlistItems } = require("../../services/profile-wishlist");
const { normalizePaymentCardMethods } = require("../../services/payment-cards");

const { applySubscriptionAppearance, isSubscriptionActive } = require("../../services/subscription");
const { lockSubscriptionOwner } = require("../../services/admin-subscriptions");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const DIRECTORY_SECTORS = new Set(["design", "sales", "marketing", "it", "other"]);
const ACCOUNT_REACTIVATION_WINDOW_DAYS = Number(env.ACCOUNT_REACTIVATION_WINDOW_DAYS || 30);
const UNKNOWN_CITY_LABEL = "Неизвестно";
const FALLBACK_SUPPORT_TELEGRAM = "unqx_uz";
const GEO_CITY_NOISE_ALIASES = new Set([
  "the dalles",
]);
const VIOLATION_REPORT_TYPES = new Set([
  "child_safety",
  "sexual_content",
  "violence",
  "fraud",
  "hate_or_harassment",
  "illegal_goods",
  "other",
]);
const PROFILE_CARD_BASE_COLUMNS = [
  "owner_id",
  "name",
  "role",
  "bio",
  "email",
  "avatar_url",
  "tags",
  "buttons",
  "theme",
  "custom_color",
  "avatar_frame",
  "emoji_background_pack",
  "show_branding",
  "selected_track_id",
  "selected_pet_id",
];
const CARD_THEME_ENUM_CACHE_TTL_MS = 5 * 60 * 1000;
let cardThemeEnumCache = {
  checkedAt: 0,
  values: null,
};

async function touchProfileUserLastSeen(userId) {
  const normalizedUserId = String(userId || "").trim();
  if (!normalizedUserId) {
    return;
  }
  const now = new Date();
  try {
    await prisma.$executeRaw`
      UPDATE users
      SET
        last_seen_at = ${now},
        last_login_at = COALESCE(last_login_at, ${now})
      WHERE id = ${normalizedUserId}
    `;
  } catch (error) {
    try {
      await prisma.user.update({
        where: { id: normalizedUserId },
        data: { lastLoginAt: now },
      });
    } catch (fallbackError) {
      console.error("[profile-api] failed to update user last seen", fallbackError);
    }
  }
}

function toSlugStatusLabel(status) {
  switch (status) {
    case "active":
      return "Активен";
    case "paused":
      return "Пауза";
    case "private":
      return "Приватный";
    case "approved":
      return "Одобрен";
    case "pending":
    case "reserved":
      return "В ожидании";
    case "blocked":
      return "Заблокирован";
    case "free":
      return "Свободен";
    default:
      return status;
  }
}

function toRequestStatusBadge(status) {
  switch (status) {
    case "new":
      return "Новая";
    case "contacted":
      return "Связались";
    case "paid":
      return "Оплачено";
    case "approved":
      return "Активировано";
    case "rejected":
      return "Отклонено";
    case "expired":
      return "Отклонено";
    default:
      return status;
  }
}

function mapProfileRequest(item, options = {}) {
  const supportTelegram = normalizeTelegramUsername(options.supportTelegram || FALLBACK_SUPPORT_TELEGRAM);
  const fullName = String(options.fullName || "").trim();
  const email = String(options.email || "").trim();
  const slugPrice = Number(item.slugPrice || 0);
  const planPrice = Number(item.planPrice || 0);
  const inviteeDiscountApplied = Math.max(0, Number(item.inviteeDiscountApplied || 0));
  const promoDiscountApplied = Math.max(0, Number(item.promoDiscountApplied || 0));
  const promoCode = String(item.promoCode || "").trim();
  const bonusSpent = Math.max(0, Number(item.bonusSpent || 0));
  const slugPayable = Math.max(0, slugPrice);
  const totalAmount = slugPayable + planPrice;
  const slugPriceBeforeDiscount = slugPayable + inviteeDiscountApplied + promoDiscountApplied + bonusSpent;
  const paymentReference = getOrderPaymentReference(item.id);
  return {
    id: item.id,
    slug: item.slug,
    requestedPlan: item.requestedPlan,
    orderKind: item.orderKind || "slug_purchase",
    subscriptionMonths: Number(item.subscriptionMonths || 0),
    planPrice: item.planPrice,
    status: item.status,
    statusBadge: toRequestStatusBadge(item.status),
    adminNote: item.adminNote,
    purchasedAt: item.status === "approved" ? item.updatedAt : null,
    createdAt: item.createdAt,
    paymentReference,
    paymentRequired: totalAmount > 0,
    paymentUrl: buildManualTelegramPaymentUrl({
      orderId: item.id,
      slug: item.slug,
      requestedPlan: item.requestedPlan,
      reference: paymentReference,
      telegramUsername: supportTelegram,
      fullName,
      email,
      slugPrice: slugPayable,
      slugPriceBeforeDiscount,
      inviteeDiscountApplied,
      promoDiscountApplied,
      promoCode,
      bonusSpent,
      planPrice,
      totalAmount,
    }),
    promoCode,
    promoDiscountApplied,
    inviteeDiscountApplied,
    bonusSpent,
    slugPriceBeforeDiscount,
    slugPrice: slugPayable,
    totalOneTime: totalAmount,
  };
}

function sanitizeSlug(value) {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 20);
}

function normalizeAnalyticsPeriod(value, isPremium) {
  const parsed = Number(value);
  if (parsed === 7) return 7;
  if (isPremium && (parsed === 30 || parsed === 90)) return parsed;
  return 7;
}

function normalizeDirectorySector(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  return DIRECTORY_SECTORS.has(normalized) ? normalized : "other";
}

function normalizeAnalyticsCityLabel(value) {
  const raw = String(value || "").trim();
  if (!raw) return UNKNOWN_CITY_LABEL;

  const lower = raw.toLowerCase();
  if (
    lower === "unknown" ||
    lower === "неизвестно" ||
    lower === "null" ||
    lower === "none" ||
    lower === "n/a" ||
    lower === "na" ||
    lower === "-"
  ) {
    return UNKNOWN_CITY_LABEL;
  }

  const normalizedUzbekistanCity = resolveUzbekistanCity(raw);
  if (normalizedUzbekistanCity) {
    return normalizedUzbekistanCity;
  }

  if (GEO_CITY_NOISE_ALIASES.has(lower)) {
    return UNKNOWN_CITY_LABEL;
  }

  return raw.slice(0, 120);
}

function parseJsonArray(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toBool(value, fallback = false) {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1" || value === "t" || value === "true") return true;
  if (value === 0 || value === "0" || value === "f" || value === "false") return false;
  return fallback;
}

function mapProfileCardRow(row) {
  if (!row) return null;
  const ownerId = row.ownerId ?? row.owner_id ?? null;
  const avatarUrl = row.avatarUrl ?? row.avatar_url ?? "";
  const customColor = row.customColor ?? row.custom_color ?? "";
  const avatarFrameRaw = row.avatarFrame ?? row.avatar_frame ?? "";
  const emojiBackgroundPackRaw = row.emojiBackgroundPack ?? row.emoji_background_pack ?? "";
  const extraPhone = row.extraPhone ?? row.extra_phone ?? "";
  const createdAt = row.createdAt ?? row.created_at ?? null;
  const updatedAt = row.updatedAt ?? row.updated_at ?? null;
  const showBrandingRaw = row.showBranding ?? row.show_branding;
  const selectedTrackId = normalizeTrackId(row.selectedTrackId ?? row.selected_track_id);
  const selectedPetId = normalizeLibraryPetId(row.selectedPetId ?? row.selected_pet_id);
  return {
    id: row.id,
    ownerId,
    name: row.name,
    role: row.role || "",
    bio: row.bio || "",
    hashtag: row.hashtag || "",
    address: row.address || "",
    postcode: row.postcode || "",
    email: row.email || "",
    extraPhone: extraPhone || "",
    avatarUrl: avatarUrl || "",
    tags: parseJsonArray(row.tags),
    buttons: parseJsonArray(row.buttons),
    theme: (() => {
      const nextTheme = normalizeCardThemeKey(row.theme);
      return nextTheme || "default_dark";
    })(),
    customColor: customColor || "",
    avatarFrame: (() => {
      const nextFrame = String(avatarFrameRaw || "").trim().toLowerCase();
      return PROFILE_AVATAR_FRAMES.has(nextFrame) ? nextFrame : "none";
    })(),
    emojiBackgroundPack: (() => {
      const nextPack = String(emojiBackgroundPackRaw || "").trim().toLowerCase();
      return PROFILE_EMOJI_BACKGROUNDS.has(nextPack) ? nextPack : "none";
    })(),
    showBranding: toBool(showBrandingRaw, true),
    selectedTrackId,
    selectedTrack: row.selectedTrack || row.selected_track || null,
    selectedPetId,
    selectedPet: row.selectedPet || row.selected_pet || null,
    pets: sortProfileCardPets(row.pets),
    createdAt,
    updatedAt,
  };
}

async function listOwnedPetsByUserId(userId) {
  if (!userId || !prisma.profileCardPet) {
    return [];
  }
  try {
    const rows = await prisma.profileCardPet.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return sortProfileCardPets(rows);
  } catch {
    return [];
  }
}

async function listPetPurchaseRequestsByUserId(userId) {
  if (!userId || !prisma.petPurchaseRequest) {
    return [];
  }
  try {
    return await prisma.petPurchaseRequest.findMany({
      where: { userId },
      orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
    });
  } catch {
    return [];
  }
}

function mergeProfileRequests({ slugRequests = [], petRequests = [], slugRequestOptions = {} }) {
  const items = [
    ...(Array.isArray(slugRequests)
      ? slugRequests.map((item) => ({
        ...mapProfileRequest(item, slugRequestOptions),
        type: "slug",
      }))
      : []),
    ...(Array.isArray(petRequests) ? petRequests.map((item) => mapPetPurchaseRequest(item)).filter(Boolean) : []),
  ];
  return items.sort((a, b) => {
    const timeA = new Date(a?.createdAt || a?.requestedAt || 0).getTime();
    const timeB = new Date(b?.createdAt || b?.requestedAt || 0).getTime();
    if (timeA !== timeB) return timeB - timeA;
    return String(b?.id || "").localeCompare(String(a?.id || ""));
  });
}

async function findProfileCardByOwnerId(ownerId, db = prisma) {
  if (!ownerId) return null;
  const rows = await db.$queryRaw`
    SELECT *
    FROM profile_cards
    WHERE owner_id = ${ownerId}
    LIMIT 1
  `;
  const row = Array.isArray(rows) ? rows[0] || null : null;
  return mapProfileCardRow(row);
}

async function safeDeleteAvatarByPublicPath(publicPath) {
  if (!publicPath) return;
  try {
    const refs = await prisma.profileCard.count({ where: { avatarUrl: publicPath } });
    if (refs > 1) {
      return;
    }
  } catch {
    return;
  }
  await deleteAvatarByPublicPath(publicPath);
}

function buildProfileCardColumnValues(input) {
  return {
    owner_id: input.ownerId,
    name: input.name,
    role: input.role,
    bio: input.bio,
    email: input.email,
    avatar_url: input.avatarUrl,
    tags: JSON.stringify(Array.isArray(input.tags) ? input.tags : []),
    buttons: JSON.stringify(Array.isArray(input.buttons) ? input.buttons : []),
    theme: input.theme,
    custom_color: input.customColor,
    avatar_frame: input.avatarFrame,
    emoji_background_pack: input.emojiBackgroundPack,
    show_branding: Boolean(input.showBranding),
    selected_track_id: input.selectedTrackId,
    selected_pet_id: input.selectedPetId,
  };
}

function buildRawErrorText(error) {
  if (!error || typeof error !== "object") {
    return "";
  }
  const parts = [];
  const push = (value) => {
    if (value === undefined || value === null) return;
    const text = String(value);
    if (text.trim()) parts.push(text);
  };

  push(error.message);
  push(error.code);
  push(error?.meta?.message);
  push(error?.meta?.code);
  push(error?.meta?.dbErrorCode);
  push(error?.meta?.driverAdapterError?.message);
  push(error?.meta?.driverAdapterError?.cause?.message);

  try {
    push(JSON.stringify(error.meta || {}));
  } catch {
    // ignore non-serializable meta
  }

  return parts.join("\n");
}

async function getSupportedCardThemeEnumValues() {
  const now = Date.now();
  if (
    cardThemeEnumCache.values instanceof Set &&
    now - Number(cardThemeEnumCache.checkedAt || 0) < CARD_THEME_ENUM_CACHE_TTL_MS
  ) {
    return cardThemeEnumCache.values;
  }
  try {
    const rows = await prisma.$queryRaw`
      SELECT e.enumlabel::text AS value
      FROM pg_type t
      JOIN pg_enum e ON t.oid = e.enumtypid
      WHERE lower(t.typname::text) = 'cardtheme'
      ORDER BY e.enumsortorder
    `;
    const values = new Set(
      (Array.isArray(rows) ? rows : [])
        .map((row) => String(row?.value || "").trim())
        .filter(Boolean),
    );
    cardThemeEnumCache = {
      checkedAt: now,
      values,
    };
    return values;
  } catch {
    return null;
  }
}

async function normalizeCardThemeForDatabase(theme) {
  const requested = String(theme || "default_dark").trim() || "default_dark";
  if (requested === "default_dark") {
    return requested;
  }
  if (!PROFILE_THEMES.has(requested)) {
    const customTheme = await findPublicThemeConfigByKey(requested);
    if (customTheme?.key !== requested) return "default_dark";
  }
  const supported = await getSupportedCardThemeEnumValues();
  if (!supported || supported.size === 0) {
    console.warn(
      `[express-app] failed to read CardTheme enum values; fallback "${requested}" -> "default_dark"`,
    );
    return "default_dark";
  }
  if (supported.has(requested)) {
    return requested;
  }
  if (requested === "sage_luxe" && supported.has("royal_ivory")) {
    return "royal_ivory";
  }
  if (await ensureCardThemeEnumValue(requested)) {
    return requested;
  }
  return "default_dark";
}

async function ensureCardThemeEnumValue(theme) {
  const requested = String(theme || "").trim();
  if (!/^[a-z][a-z0-9_]{1,79}$/.test(requested)) {
    return false;
  }
  const escapedValue = requested.replace(/'/g, "''");
  const statements = [
    `ALTER TYPE "CardTheme" ADD VALUE IF NOT EXISTS '${escapedValue}'`,
    `ALTER TYPE cardtheme ADD VALUE IF NOT EXISTS '${escapedValue}'`,
  ];
  let addedOrExists = false;
  for (const statement of statements) {
    try {
      await prisma.$executeRawUnsafe(statement);
      addedOrExists = true;
    } catch (error) {
      const message = buildRawErrorText(error);
      if (!/does not exist|type .* does not exist/i.test(message)) {
        console.warn(`[express-app] failed to extend CardTheme enum with "${requested}"`, error);
      }
    }
  }
  if (addedOrExists) {
    cardThemeEnumCache = { checkedAt: 0, values: null };
    const refreshed = await getSupportedCardThemeEnumValues();
    return Boolean(refreshed?.has(requested));
  }
  return false;
}

function extractMissingColumnName(error) {
  const message = buildRawErrorText(error);
  if (!message) return null;
  const patterns = [
    /column\s+"?([a-z0-9_]+)"?\s+does not exist/i,
    /column\s+profile_cards\."?([a-z0-9_]+)"?\s+does not exist/i,
  ];
  for (const pattern of patterns) {
    const match = message.match(pattern);
    if (match && match[1]) {
      return String(match[1]).toLowerCase();
    }
  }
  return null;
}

async function upsertProfileCardCompat(db, input) {
  const requiredColumns = new Set(["owner_id", "name"]);
  const baseValues = buildProfileCardColumnValues(input);
  let enabledColumns = PROFILE_CARD_BASE_COLUMNS.filter((column) => {
    return requiredColumns.has(column) || baseValues[column] !== undefined;
  });
  let effectiveTheme = input.theme;

  for (let attempt = 0; attempt < PROFILE_CARD_BASE_COLUMNS.length + 4; attempt += 1) {
    const valuesMap = buildProfileCardColumnValues({
      ...input,
      theme: effectiveTheme,
    });
    const entries = enabledColumns.map((column) => [column, valuesMap[column]]);
    const columns = entries.map(([column]) => column);
    const values = entries.map(([, value]) => value);
    const placeholders = columns.map((column, index) => {
      const n = index + 1;
      if (column === "tags" || column === "buttons") {
        return `$${n}::jsonb`;
      }
      return `$${n}`;
    });
    const updates = columns
      .filter((column) => column !== "owner_id")
      .map((column) => `"${column}" = EXCLUDED."${column}"`);

    const query = `
      INSERT INTO profile_cards (${columns.map((column) => `"${column}"`).join(", ")})
      VALUES (${placeholders.join(", ")})
      ON CONFLICT (owner_id) DO UPDATE
        SET ${updates.join(", ")}
      RETURNING *
    `;

    try {
      const rows = await db.$queryRawUnsafe(query, ...values);
      const row = Array.isArray(rows) ? rows[0] || null : null;
      return mapProfileCardRow(row);
    } catch (error) {
      if (isCardThemeEnumValueError(error) && String(effectiveTheme || "") !== "default_dark" && columns.includes("theme")) {
        console.warn(
          `[express-app] unsupported CardTheme value "${String(effectiveTheme || "")}" in DB enum; fallback to default_dark`,
        );
        effectiveTheme = "default_dark";
        continue;
      }

      const missingColumn = extractMissingColumnName(error);
      if (missingColumn && enabledColumns.includes(missingColumn) && !requiredColumns.has(missingColumn)) {
        console.warn(`[express-app] profile_cards column "${missingColumn}" is missing; retrying without it`);
        enabledColumns = enabledColumns.filter((column) => column !== missingColumn);
        continue;
      }
      throw error;
    }
  }

  throw new Error("Failed to upsert profile card with available schema");
}

function isMissingColumnError(error) {
  if (!error || typeof error !== "object") return false;
  const code = String(error.code || "");
  const message = String(error.message || "");
  return code === "42703" || /column .* does not exist/i.test(message);
}

function isMissingStorageError(error) {
  if (!error || typeof error !== "object") return false;
  const code = String(error.code || "");
  const message = String(error.message || "");
  const metaCode = String(error?.meta?.code || error?.meta?.dbErrorCode || "");
  return (
    code === "42P01" ||
    code === "42703" ||
    metaCode === "42P01" ||
    metaCode === "42703" ||
    /relation .* does not exist/i.test(message) ||
    /column .* does not exist/i.test(message)
  );
}

function isCardThemeEnumValueError(error) {
  if (!error || typeof error !== "object") return false;
  const code = String(error.code || "");
  const mergedMessage = buildRawErrorText(error);
  const enumInputFailure =
    code === "P2010" || code === "22P02" || /invalid input value for enum/i.test(mergedMessage);
  return enumInputFailure && /cardtheme/i.test(mergedMessage);
}

async function patchOptionalProfileCardFields(db, ownerId, fields) {
  const optionalColumns = {
    hashtag: fields.hashtag ?? null,
    address: fields.address ?? null,
    postcode: fields.postcode ?? null,
    extra_phone: fields.extraPhone ?? null,
  };

  for (const [column, value] of Object.entries(optionalColumns)) {
    try {
      await db.$executeRawUnsafe(`UPDATE profile_cards SET "${column}" = $1 WHERE owner_id = $2`, value, ownerId);
    } catch (error) {
      if (isMissingColumnError(error)) {
        continue;
      }
      throw error;
    }
  }
}

function parseProfileCardRow(row) {
  if (!row) {
    return null;
  }
  return mapProfileCardRow(row);
}

async function getCurrentUser(req) {
  const sessionUser = getUserSession(req);
  if (!sessionUser?.userId) {
    return null;
  }
  const row = await prisma.user.findUnique({
    where: { id: sessionUser.userId },
    select: {
      id: true,
      email: true,
      login: true,
      pendingEmail: true,
      emailVerified: true,
      firstName: true,
      lastName: true,
      city: true,
      username: true,
      profileType: true,
      telegramUsername: true,
      telegramChatId: true,
      telegramNotificationsLinkedAt: true,
      displayName: true,
      plan: true,
      notificationsEnabled: true,
      status: true,
      isVerified: true,
      verifiedCompany: true,
      verifiedAt: true,
      showInDirectory: true,
      hideFollowers: true,
      hideFollowing: true,
      directorySector: true,
      welcomeDismissed: true,
      planPurchasedAt: true,
      planUpgradedAt: true,
      subscriptionStartedAt: true,
      subscriptionExpiresAt: true,
      subscriptionRenewedAt: true,
      ...getFreeProfileUserSelect(),
      slugs: {
        where: {
          status: {
            in: PUBLIC_HANDLE_SLUG_STATUSES,
          },
        },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
        select: {
          fullSlug: true,
          status: true,
          pauseMessage: true,
          isPrimary: true,
          onSale: true,
          salePrice: true,
          createdAt: true,
          approvedAt: true,
          activatedAt: true,
        },
      },
    },
  });
  if (!row) return null;
  return {
    ...row,
    username: row.login || row.username || null,
    telegramUsername: row.telegramUsername || null,
  };
}

async function saveSession(req) {
  if (!req?.session || typeof req.session.save !== "function") {
    return;
  }

  await new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function assertUserActive(user, res) {
  if (!user) {
    res.status(401).json({ error: "Unauthorized", code: "AUTH_REQUIRED" });
    return false;
  }
  if (user.status === "blocked" || user.status === "deactivated" || user.status === "deleted") {
    res.status(403).json({ error: "Account is disabled", code: "ACCOUNT_DISABLED" });
    return false;
  }
  return true;
}

function assertPlanAllowsCard(user, res) {
  if (!canCreateCard(user)) {
    res.status(403).json({ error: "Тариф не активирован", code: "PLAN_REQUIRED" });
    return false;
  }
  return true;
}

function assertPlanAllowsSlugManagement(user, res) {
  if (!hasActivePublicProfile(user)) {
    res.status(403).json({ error: "Тариф не активирован", code: "PLAN_REQUIRED" });
    return false;
  }
  return true;
}

function assertPlanAllowsWall(user, res) {
  if (!canUseWall(user)) {
    res.status(403).json({ error: "Тариф не активирован", code: "PLAN_REQUIRED" });
    return false;
  }
  return true;
}

function findOwnedSlugRecord(user, fullSlug) {
  const normalized = sanitizeSlug(fullSlug);
  return (Array.isArray(user?.slugs) ? user.slugs : []).find(
    (item) => String(item?.fullSlug || "").trim().toUpperCase() === normalized,
  ) || null;
}

function findOwnedFreeHandle(user, fullSlug) {
  const normalized = sanitizeSlug(fullSlug);
  const freeHandle = getFreeProfileHandle(user);
  if (!freeHandle || freeHandle.value !== normalized) {
    return null;
  }
  return freeHandle;
}

async function safeRecalculateScore(userId) {
  try {
    await recalculateAndRefreshPercentiles(userId);
  } catch (error) {
    console.error("[express-app] failed to recalculate score", error);
  }
}

function isPrivateAccessStorageMissing(error) {
  if (!error || typeof error !== "object") return false;
  const code = String(error.code || "");
  return code === "42P01" || code === "42703" || code === "P2021" || code === "P2022";
}

function mapPrivatePasswordRow(row) {
  if (!row) return null;
  return {
    id: String(row.id),
    label: String(row.label || ""),
    createdAt: row.created_at || row.createdAt || null,
    lastUsedAt: row.last_used_at || row.lastUsedAt || null,
  };
}

async function listOwnerPrivatePasswords(ownerId) {
  try {
    const rows = await prisma.$queryRaw`
      SELECT id, label, created_at, last_used_at
      FROM card_private_passwords
      WHERE owner_id = ${ownerId}
        AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT ${PRIVATE_PASSWORD_MAX_COUNT}
    `;
    return (Array.isArray(rows) ? rows : [])
      .map((row) => mapPrivatePasswordRow(row))
      .filter(Boolean);
  } catch (error) {
    if (isPrivateAccessStorageMissing(error)) {
      return [];
    }
    throw error;
  }
}

async function getUserSlugsWithStats(userId) {
  const [user, slugs] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        createdAt: true,
        ...getFreeProfileUserSelect(),
      },
    }),
    prisma.slug.findMany({
      where: { ownerId: userId, status: { not: "resale" } },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    }),
  ]);
  const freeHandle = getFreeProfileHandle(user);
  const fullSlugs = slugs.map((item) => item.fullSlug);
  if (freeHandle?.value) {
    fullSlugs.push(freeHandle.value);
  }

  let viewsBySlug = new Map();
  if (fullSlugs.length > 0 && prisma.analyticsView) {
    const rows = await prisma.analyticsView.findMany({
      where: {
        slug: { in: fullSlugs },
      },
      select: {
        slug: true,
        visitedAt: true,
        sessionId: true,
      },
    });
    const bucket = new Map();
    for (const row of rows) {
      const key = row.slug;
      const current = bucket.get(key) || { since: row.visitedAt, sessions: new Set() };
      if (!current.since || row.visitedAt < current.since) {
        current.since = row.visitedAt;
      }
      current.sessions.add(row.sessionId);
      bucket.set(key, current);
    }
    viewsBySlug = new Map(
      Array.from(bucket.entries()).map(([slug, value]) => [
        slug,
        {
          views: value.sessions.size,
          since: value.since || null,
        },
      ]),
    );
  }

  const clickRows = fullSlugs.length && prisma.analyticsClick
    ? await prisma.analyticsClick.groupBy({
        by: ["slug"],
        where: { slug: { in: fullSlugs } },
        _count: { _all: true },
      })
    : [];
  const clicksBySlug = new Map(clickRows.map((row) => [row.slug, row._count._all]));

  const slugItems = slugs.map((item) => {
    const stat = viewsBySlug.get(item.fullSlug) || { views: 0, since: item.createdAt };
    return {
      id: item.id,
      letters: item.letters,
      digits: item.digits,
      fullSlug: item.fullSlug,
      status: item.status,
      statusLabel: toSlugStatusLabel(item.status),
      isPrimary: item.isPrimary,
      onSale: Boolean(item.onSale),
      salePrice: item.salePrice == null ? null : Number(item.salePrice),
      pauseMessage: item.pauseMessage || "",
      requestedAt: item.requestedAt,
      approvedAt: item.approvedAt,
      activatedAt: item.activatedAt,
      createdAt: item.createdAt,
      stats: {
        views: stat.views,
        clicks: clicksBySlug.get(item.fullSlug) || 0,
        since: stat.since,
      },
    };
  });

  if (freeHandle?.value) {
    const stat = viewsBySlug.get(freeHandle.value) || { views: 0, since: user?.createdAt || null };
    slugItems.push({
      id: `free:${userId}`,
      letters: "",
      digits: freeHandle.value,
      fullSlug: freeHandle.value,
      status: freeHandle.status,
      statusLabel: toSlugStatusLabel(freeHandle.status),
      isPrimary: !slugs.some((item) => PUBLIC_HANDLE_SLUG_STATUSES.includes(String(item.status || "").trim().toLowerCase())),
      onSale: false,
      salePrice: null,
      pauseMessage: freeHandle.pauseMessage || "",
      requestedAt: null,
      approvedAt: user?.createdAt || null,
      activatedAt: user?.createdAt || null,
      createdAt: user?.createdAt || null,
      type: "free",
      stats: {
        views: stat.views,
        clicks: clicksBySlug.get(freeHandle.value) || 0,
        since: stat.since,
      },
    });
  }

  return slugItems;
}

router.use(requireUserApi);
router.use(requireSameOrigin);
router.use(requireCsrfToken);

router.get(
  "/bootstrap",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    await touchProfileUserLastSeen(user.id);

    const [slugs, card, slugRequests, credits, petRequests, pets, petCatalog, score, pricing, supportTelegramRaw, privatePasswords, followSummary, seasonalThemes] = await Promise.all([
      getUserSlugsWithStats(user.id),
      findProfileCardByOwnerId(user.id),
      prisma.slugRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.credit && typeof prisma.credit.findMany === "function"
        ? prisma.credit.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          include: {
            payments: {
              orderBy: { installment: "asc" },
            },
          },
        })
        : [],
      listPetPurchaseRequestsByUserId(user.id),
      listOwnedPetsByUserId(user.id),
      getPetCatalog(),
      getProfileScoreByUserId(user.id),
      getPricingSettings(),
      getSetting("contact_support_telegram", `@${FALLBACK_SUPPORT_TELEGRAM}`),
      listOwnerPrivatePasswords(user.id),
      getFollowSummaryForOwner({
        ownerId: user.id,
        viewerUserId: user.id,
      }),
      listSeasonalThemes({ ownerId: user.id }),
    ]);
    const supportTelegram = normalizeTelegramUsername(supportTelegramRaw);

    const effective = getEffectivePlan(user);
    const publicHandle = getActivePublicHandle(user);
    const capabilityPlan = effective.plan;
    const wallSummary = await getWallSummary(user);
    const requestItems = mergeProfileRequests({
      slugRequests,
      petRequests,
      slugRequestOptions: {
        supportTelegram,
        fullName: normalizeDisplayName(user.displayName, user.firstName),
        email: user.email || "",
      },
    });
    const cardPayload = card ? applySubscriptionAppearance(user, parseProfileCardRow({ ...card, pets })) : null;
    const [mention, tracks, petLibrary] = await Promise.all([
      card ? readCardMention(user.id, true) : null,
      listTracks({
        limit: 200,
        activeOnly: true,
        includeIds: cardPayload?.selectedTrackId ? [cardPayload.selectedTrackId] : [],
      }),
      listLibraryPets({
        limit: 200,
        activeOnly: true,
        userId: user.id,
        includeIds: cardPayload?.selectedPetId ? [cardPayload.selectedPetId] : [],
      }),
    ]);
    if (cardPayload?.selectedPetId && !cardPayload.selectedPet) {
      cardPayload.selectedPet = petLibrary.find((item) => item.id === cardPayload.selectedPetId) || null;
    }

    res.json({
      user: {
        id: user.id,
        email: user.email || "",
        login: user.login || "",
        pendingEmail: user.pendingEmail || "",
        emailVerified: Boolean(user.emailVerified),
        firstName: user.firstName,
        lastName: user.lastName,
        city: resolveUzbekistanCity(user.city) || user.city || "",
        profileType: user.profileType === "company" ? "company" : "person",
        username: user.login || user.username || "",
        telegramUsername: user.telegramUsername || "",
        displayName: normalizeDisplayName(user.displayName, user.firstName),
        plan: user.plan,
        effectivePlan: effective.plan,
        capabilityPlan,
        planPurchasedAt: user.planPurchasedAt,
        planUpgradedAt: user.planUpgradedAt,
        subscriptionStartedAt: user.subscriptionStartedAt || null,
        subscriptionExpiresAt: user.subscriptionExpiresAt || null,
        subscriptionRenewedAt: user.subscriptionRenewedAt || null,
        welcomeDismissed: Boolean(user.welcomeDismissed),
        planBadge: getPlanBadgeLabel(effective.plan),
        notificationsEnabled: Boolean(user.notificationsEnabled),
        telegramLinked: Boolean(user.telegramChatId && user.telegramNotificationsLinkedAt),
        status: user.status,
        isVerified: Boolean(user.isVerified),
        verifiedCompany: user.verifiedCompany || "",
        verifiedAt: user.verifiedAt || null,
        hideFollowers: Boolean(user.hideFollowers),
        hideFollowing: Boolean(user.hideFollowing),
        showInDirectory: typeof user.showInDirectory === "boolean" ? user.showInDirectory : true,
        directorySector: normalizeDirectorySector(user.directorySector),
        freeProfileCode: user.freeProfileCode || "",
        freeProfileStatus: user.freeProfileStatus || "active",
        publicHandle,
        hasPublicProfile: Boolean(publicHandle),
      },
      subscription: {
        isActive: effective.subscription.isActive,
        isExpired: effective.subscription.isExpired,
        startedAt: effective.subscription.startedAt || null,
        renewedAt: effective.subscription.renewedAt || null,
        expiresAt: effective.subscription.expiresAt || null,
        daysLeft: effective.subscription.daysLeft,
      },
      limits: {
        slugs: getSlugLimit(effective.plan),
        tags: getTagLimit(capabilityPlan),
        buttons: getButtonLimit(capabilityPlan),
      },
      slugs,
      card: cardPayload ? { ...cardPayload, mention } : null,
      seasonalThemes,
      pets,
      petCatalog,
      petLibrary,
      tracks,
      requests: requestItems,
      credits: credits.map((credit) => mapCreditForClient(credit)),
      score,
      pricing,
      access: {
        canCreateCard: canCreateCard(user),
        canAccessAnalytics: canAccessAnalytics(user),
      },
      privacy: {
        passwordMinLength: PRIVATE_PASSWORD_MIN_LENGTH,
        passwordLimit: PRIVATE_PASSWORD_MAX_COUNT,
        passwords: privatePasswords,
      },
      wallSummary,
      followSummary,
    });
  }),
);

router.get(
  "/follows",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    const type = normalizeFollowListType(req.query.type);
    const page = resolveFollowPage(req.query.page);
    const pageSize = resolveFollowListPageSize(req.query.pageSize, FOLLOW_LIST_PAGE_SIZE, 50);
    const payload = await listFollowItemsByOwner({
      ownerId: user.id,
      type,
      viewerUserId: user.id,
      page,
      pageSize,
      scope: "owner",
    });

    res.json({
      ok: true,
      type,
      items: Array.isArray(payload?.items) ? payload.items : [],
      pagination: payload?.pagination || { page, pageSize, total: 0, hasMore: false },
    });
  }),
);

router.get("/notifications", asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req);
  if (!assertUserActive(user, res)) return;
  const { category = "all", cursor = null, summary } = req.query;
  if (!["all", "activity", "payments", "unqx"].includes(category) || (cursor !== null && (typeof cursor !== "string" || !ID_PATTERN.test(cursor)))) {
    return res.status(400).json({ error: "Некорректный фильтр уведомлений." });
  }
  res.set("Cache-Control", "no-store");
  res.json(await listNotifications(user.id, { category, cursor, summary: summary === "1" }));
}));

router.post("/notifications/read", asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req);
  if (!assertUserActive(user, res)) return;
  const { id, all } = req.body || {};
  if (all !== true && (typeof id !== "string" || !ID_PATTERN.test(id))) {
    return res.status(400).json({ error: "Выберите уведомление." });
  }
  await markNotificationsRead(user.id, all === true ? null : id);
  res.json({ ok: true });
}));

router.post(
  "/follows/notifications/read-all",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    const payload = await markFollowNotificationsRead(user.id);
    res.json(payload);
  }),
);

router.post(
  "/subscription/renew",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    const subscriptionMonths = Number(req.body?.subscriptionMonths ?? 1);
    if (![1, 12].includes(subscriptionMonths)) {
      res.status(400).json({ error: "Выберите подписку на месяц или год", code: "INVALID_SUBSCRIPTION_TERM" });
      return;
    }
    const pricing = await getPricingSettings();
    const planCharge = getPlanCharge({
      currentPlan: user.plan,
      pricing,
      user,
      forceSubscriptionCharge: true,
      subscriptionMonths,
    });
    if (!Number.isFinite(planCharge) || planCharge <= 0) {
      res.status(409).json({
        error: "Subscription renewal is unavailable",
        code: "SUBSCRIPTION_RENEWAL_UNAVAILABLE",
      });
      return;
    }

    const existingOpenOrder = await prisma.slugRequest.findFirst({
      where: {
        userId: user.id,
        orderKind: "subscription_renewal",
        status: { in: ["new", "contacted", "paid"] },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        requestedPlan: true,
        orderKind: true,
        slugPrice: true,
        planPrice: true,
        subscriptionMonths: true,
        bracelet: true,
        adminNote: true,
        promoCode: true,
        promoDiscountApplied: true,
        inviteeDiscountApplied: true,
        bonusSpent: true,
      },
    });

    const supportTelegram = normalizeTelegramUsername(
      await getSetting("contact_support_telegram", `@${FALLBACK_SUPPORT_TELEGRAM}`),
    );
    if (existingOpenOrder) {
      const payment = await getOrderPaymentReference(existingOpenOrder.id);
      const paymentUrl = buildManualTelegramPaymentUrl({
        orderId: existingOpenOrder.id,
        slug: existingOpenOrder.slug,
        requestedPlan: "premium",
        reference: payment,
        telegramUsername: supportTelegram,
        fullName: normalizeDisplayName(user.displayName, user.firstName),
        email: user.email || "",
        slugPrice: 0,
        slugPriceBeforeDiscount: 0,
        inviteeDiscountApplied: 0,
        promoDiscountApplied: 0,
        promoCode: "",
        bonusSpent: 0,
        planPrice: Number(existingOpenOrder.planPrice || planCharge),
        totalAmount: Number(existingOpenOrder.planPrice || planCharge),
      });
      res.status(409).json({
        error: "You already have an open renewal order",
        code: "SUBSCRIPTION_RENEWAL_PENDING",
        order: mapProfileRequest(existingOpenOrder, {
          supportTelegram,
          fullName: normalizeDisplayName(user.displayName, user.firstName),
          email: user.email || "",
        }),
        paymentUrl,
      });
      return;
    }

    const primarySlug = getActivePublicHandle(user);
    const fallbackSlug = `SUB${String(Date.now()).slice(-3).padStart(3, "0")}`;
    const slugContext = sanitizeSlug(primarySlug?.value || fallbackSlug) || "SUB000";

    const order = await prisma.slugRequest.create({
      data: {
        userId: user.id,
        slug: slugContext,
        slugPrice: 0,
        requestedPlan: "premium",
        orderKind: "subscription_renewal",
        subscriptionMonths,
        planPrice: planCharge,
        status: "new",
      },
      select: {
        id: true,
        slug: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        requestedPlan: true,
        orderKind: true,
        slugPrice: true,
        planPrice: true,
        subscriptionMonths: true,
        bracelet: true,
        adminNote: true,
        promoCode: true,
        promoDiscountApplied: true,
        inviteeDiscountApplied: true,
        bonusSpent: true,
      },
    });

    const paymentReference = await getOrderPaymentReference(order.id);
    const paymentUrl = buildManualTelegramPaymentUrl({
      orderId: order.id,
      slug: order.slug,
      requestedPlan: "premium",
      reference: paymentReference,
      telegramUsername: supportTelegram,
      fullName: normalizeDisplayName(user.displayName, user.firstName),
      email: user.email || "",
      slugPrice: 0,
      slugPriceBeforeDiscount: 0,
      inviteeDiscountApplied: 0,
      promoDiscountApplied: 0,
      promoCode: "",
      bonusSpent: 0,
      planPrice: planCharge,
      totalAmount: planCharge,
    });

    let telegramDelivered = true;
    try {
      await sendOrderRequestToTelegram({
        orderId: order.id, orderKind: order.orderKind, subscriptionMonths,
        name: normalizeDisplayName(user.displayName, user.firstName),
        email: user.email, username: user.telegramUsername,
        contact: user.login ? `@${user.login}` : "",
        ownedSlugs: user.slugs.map((item) => item.fullSlug),
        totalOneTimeLabel: `${planCharge.toLocaleString("ru-RU")} сум`,
      });
    } catch (error) {
      telegramDelivered = false;
      console.error("[subscription/renew] Telegram unavailable", error.name);
    }
    void logUserActivity({ userId: user.id, userLogin: user.login, action: "slug_purchase", detail: `plan=premium order=${order.id}`, req });
    res.status(201).json({
      ok: true,
      telegramDelivered,
      order: mapProfileRequest(order, {
        supportTelegram,
        fullName: normalizeDisplayName(user.displayName, user.firstName),
        email: user.email || "",
      }),
      paymentUrl,
      planCharge,
      monthlyCharge: pricing.planPremiumMonthlyPriceUzs,
      subscriptionMonths,
      renewalWindow: (() => {
        const nextWindow = getSubscriptionRenewalWindow(user, { months: subscriptionMonths });
        return {
          startAt: nextWindow.startAt,
          endAt: nextWindow.endAt,
          months: nextWindow.months,
        };
      })(),
    });
  }),
);

router.get(
  "/slugs",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (getEffectivePlan(user).plan === "none") {
      res.json({ items: [] });
      return;
    }

    const slugs = await getUserSlugsWithStats(user.id);
    res.json({ items: slugs });
  }),
);

router.get(
  "/wall-posts",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsWall(user, res)) {
      return;
    }

    const page = resolveWallPage(req.query.page);
    const pageSize = resolveWallPageSize(req.query.pageSize, WALL_OWNER_PAGE_SIZE, 50);
    const status = String(req.query.status || "");
    try {
      const payload = await listWallPostsByOwner({
        ownerId: user.id,
        viewerUserId: user.id,
        page,
        pageSize,
        statuses: ["published", "hidden"].includes(status) ? [status] : undefined,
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

router.post(
  "/wall-posts",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsWall(user, res)) {
      return;
    }

    try {
      const post = await createWallPost({
        ownerId: user.id,
        content: req.body?.content,
        commentsEnabled: req.body?.commentsEnabled,
      });
      const wallSummary = await getWallSummary(user);
      res.status(201).json({ ok: true, post, wallSummary });
    } catch (error) {
      if (isWallStorageMissing(error)) {
        res.status(503).json({ error: "Wall storage unavailable", code: "WALL_STORAGE_UNAVAILABLE" });
        return;
      }
      if (error?.code === "WALL_POST_LIMIT_REACHED") {
        res.status(409).json({
          error: "Сегодня пост уже опубликован",
          code: error.code,
          nextPostAt: error.nextPostAt || null,
          todayPostCount: Number(error.todayPostCount || 1),
        });
        return;
      }
      if (error?.code === "WALL_POST_CONTENT_REQUIRED") {
        res.status(400).json({ error: "Текст поста обязателен", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.get("/wall-posts/:postId", asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req);
  if (!assertUserActive(user, res) || !assertPlanAllowsWall(user, res)) return;
  if (!ID_PATTERN.test(req.params.postId)) return res.status(404).json({ error: "Пост недоступен." });
  try {
    res.json({ item: await getOwnerWallPostItem({ ownerId: user.id, postId: req.params.postId, viewerUserId: user.id }) });
  } catch (error) {
    if (error.code === "WALL_POST_NOT_FOUND") return res.status(404).json({ error: "Пост недоступен." });
    throw error;
  }
}));

router.patch(
  "/wall-posts/:postId",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsWall(user, res)) {
      return;
    }

    try {
      const post = await updateWallPostContentAsOwner({
        ownerId: user.id,
        postId: req.params.postId,
        content: req.body?.content,
        commentsEnabled: req.body?.commentsEnabled,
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
      if (error?.code === "WALL_POST_CONTENT_REQUIRED") {
        res.status(400).json({ error: "Текст поста обязателен", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.delete(
  "/wall-posts/:postId",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsWall(user, res)) {
      return;
    }

    try {
      const post = await deleteWallPostAsOwner({
        ownerId: user.id,
        postId: req.params.postId,
      });
      const wallSummary = await getWallSummary(user);
      res.json({ ok: true, post, wallSummary });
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

router.post(
  "/wall-posts/:postId/comments",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsWall(user, res)) {
      return;
    }

    try {
      const post = await addWallPostComment({
        ownerId: user.id,
        postId: req.params.postId,
        viewerUserId: user.id,
        content: req.body?.content,
        scope: "owner",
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
      if (error?.code === "WALL_POST_NOT_COMMENTABLE") {
        res.status(409).json({ error: error.message || "Комментарии недоступны для этого поста", code: error.code });
        return;
      }
      if (error?.code === "WALL_COMMENT_CONTENT_REQUIRED") {
        res.status(400).json({ error: "Текст комментария обязателен", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.delete(
  "/wall-posts/:postId/comments/:commentId",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsWall(user, res)) {
      return;
    }

    try {
      const post = await deleteWallPostComment({
        ownerId: user.id,
        postId: req.params.postId,
        commentId: req.params.commentId,
        viewerUserId: user.id,
        scope: "owner",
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
        res.status(403).json({ error: "Можно удалить только свой комментарий", code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.patch(
  "/card/status",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const nextStatus = String(req.body.status || "").trim().toLowerCase();
    if (!["active", "paused", "private"].includes(nextStatus)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }

    const ownedSlugs = await prisma.slug.findMany({
      where: {
        ownerId: user.id,
        status: { in: ["active", "private", "paused", "approved"] },
      },
      select: { fullSlug: true },
    });

    const freeHandle = getFreeProfileHandle(user);
    if (!ownedSlugs.length && !freeHandle) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    if (ownedSlugs.length) {
      await prisma.slug.updateMany({
        where: {
          ownerId: user.id,
          fullSlug: { in: ownedSlugs.map((item) => item.fullSlug) },
        },
        data: { status: nextStatus },
      });
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: { freeProfileStatus: nextStatus },
      });
    }
    await safeRecalculateScore(user.id);

    res.json({
      ok: true,
      status: nextStatus,
      count: ownedSlugs.length || (freeHandle ? 1 : 0),
      slugs: ownedSlugs.length ? ownedSlugs.map((item) => item.fullSlug) : freeHandle ? [freeHandle.value] : [],
    });
  }),
);

router.patch(
  "/slugs/:slug/status",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const fullSlug = sanitizeSlug(req.params.slug);
    const nextStatus = String(req.body.status || "").trim().toLowerCase();
    if (!["active", "paused", "private"].includes(nextStatus)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }

    const existingSlug = findOwnedSlugRecord(user, fullSlug);
    const existingFreeHandle = findOwnedFreeHandle(user, fullSlug);
    if (!existingSlug && !existingFreeHandle) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    if (existingSlug) {
      await prisma.slug.update({
        where: { fullSlug },
        data: { status: nextStatus },
      });
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: { freeProfileStatus: nextStatus },
      });
    }
    await safeRecalculateScore(user.id);

    res.json({ ok: true, slug: fullSlug, status: nextStatus });
  }),
);

router.patch(
  "/slugs/:slug/primary",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const fullSlug = sanitizeSlug(req.params.slug);
    const existingSlug = findOwnedSlugRecord(user, fullSlug);
    const existingFreeHandle = findOwnedFreeHandle(user, fullSlug);
    if (!existingSlug && !existingFreeHandle) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    if (existingSlug) {
      await prisma.$transaction([
        prisma.slug.updateMany({
          where: { ownerId: user.id },
          data: { isPrimary: false },
        }),
        prisma.slug.update({
          where: { fullSlug },
          data: { isPrimary: true },
        }),
      ]);
    }
    await safeRecalculateScore(user.id);

    res.json({ ok: true, slug: fullSlug, isPrimary: true });
  }),
);

router.patch(
  "/slugs/:slug/pause-message",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const fullSlug = sanitizeSlug(req.params.slug);
    const message = String(req.body.message || "").trim().slice(0, 220);
    const existingSlug = findOwnedSlugRecord(user, fullSlug);
    const existingFreeHandle = findOwnedFreeHandle(user, fullSlug);
    if (!existingSlug && !existingFreeHandle) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    if (existingSlug) {
      await prisma.slug.update({
        where: { fullSlug },
        data: { pauseMessage: message || null },
      });
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: { freeProfilePauseMessage: message || null },
      });
    }

    res.json({ ok: true, slug: fullSlug, pauseMessage: message || "" });
  }),
);

router.patch(
  "/slugs/:slug/sale",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const fullSlug = sanitizeSlug(req.params.slug);
    const existingSlug = findOwnedSlugRecord(user, fullSlug);
    if (!existingSlug) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    const onSaleRaw = req.body?.onSale;
    const onSale = onSaleRaw === true || onSaleRaw === 1 || String(onSaleRaw || "").trim().toLowerCase() === "true";
    if (onSale && res.locals.p2pMarketEnabled) {
      res.status(409).json({ error: "Выставите номер через P2P.", href: "/market/sell?slug=" + encodeURIComponent(fullSlug) });
      return;
    }
    const salePriceRaw = String(req.body?.salePrice || "").replace(/[^\d]/g, "");
    const salePrice = Number(salePriceRaw);
    if (onSale && (!Number.isFinite(salePrice) || salePrice <= 0)) {
      res.status(400).json({ error: "Укажите цену продажи" });
      return;
    }
    if (onSale && salePrice > 9_000_000_000_000) {
      res.status(400).json({ error: "Цена слишком большая" });
      return;
    }

    await prisma.slug.update({
      where: { fullSlug },
      data: {
        onSale,
        salePrice: onSale ? BigInt(Math.round(salePrice)) : null,
      },
    });

    res.json({
      ok: true,
      slug: fullSlug,
      onSale,
      salePrice: onSale ? Math.round(salePrice) : null,
    });
  }),
);

router.get(
  "/privacy/passwords",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const items = await listOwnerPrivatePasswords(user.id);
    res.json({
      items,
      minLength: PRIVATE_PASSWORD_MIN_LENGTH,
      limit: PRIVATE_PASSWORD_MAX_COUNT,
    });
  }),
);

router.get(
  "/privacy/access-logs",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    res.json({ items: [] });
  }),
);

router.post(
  "/privacy/passwords",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const label = normalizePrivatePasswordLabel(req.body?.label);
    const password = normalizePrivatePasswordValue(req.body?.password);
    if (!validatePrivatePasswordValue(password)) {
      res.status(400).json({
        error: `Пароль должен содержать минимум ${PRIVATE_PASSWORD_MIN_LENGTH} символа`,
        code: "PRIVATE_PASSWORD_TOO_SHORT",
      });
      return;
    }

    try {
      const countRows = await prisma.$queryRaw`
        SELECT COUNT(*)::int AS count
        FROM card_private_passwords
        WHERE owner_id = ${user.id}
          AND deleted_at IS NULL
      `;
      const currentCount = Number(Array.isArray(countRows) ? countRows[0]?.count || 0 : 0);
      if (currentCount >= PRIVATE_PASSWORD_MAX_COUNT) {
        res.status(400).json({
          error: `Доступно максимум ${PRIVATE_PASSWORD_MAX_COUNT} паролей`,
          code: "PRIVATE_PASSWORD_LIMIT_REACHED",
        });
        return;
      }

      const passwordHash = await hashPrivatePassword(password);
      const inserted = await prisma.$queryRaw`
        INSERT INTO card_private_passwords (
          owner_id,
          label,
          password_hash,
          created_at,
          updated_at
        )
        VALUES (
          ${user.id},
          ${label || null},
          ${passwordHash},
          now(),
          now()
        )
        RETURNING id, label, created_at, last_used_at
      `;
      const row = Array.isArray(inserted) ? inserted[0] : null;
      res.status(201).json({
        ok: true,
        item: mapPrivatePasswordRow(row),
      });
    } catch (error) {
      if (isPrivateAccessStorageMissing(error)) {
        res.status(503).json({ error: "Хранилище приватного доступа недоступно", code: "PRIVATE_ACCESS_UNAVAILABLE" });
        return;
      }
      throw error;
    }
  }),
);

router.post(
  "/privacy/passwords/:passwordId/change",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const passwordId = String(req.params.passwordId || "").trim();
    if (!passwordId) {
      res.status(400).json({ error: "Пароль не найден", code: "PRIVATE_PASSWORD_INVALID_ID" });
      return;
    }

    const oldPassword = normalizePrivatePasswordValue(req.body?.oldPassword);
    const nextPassword = normalizePrivatePasswordValue(req.body?.newPassword);
    if (!validatePrivatePasswordValue(nextPassword)) {
      res.status(400).json({
        error: `Новый пароль должен содержать минимум ${PRIVATE_PASSWORD_MIN_LENGTH} символа`,
        code: "PRIVATE_PASSWORD_TOO_SHORT",
      });
      return;
    }

    try {
      const rows = await prisma.$queryRaw`
        SELECT id, label, password_hash, created_at, last_used_at
        FROM card_private_passwords
        WHERE id = ${passwordId}
          AND owner_id = ${user.id}
          AND deleted_at IS NULL
        LIMIT 1
      `;
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) {
        res.status(404).json({ error: "Пароль не найден", code: "PRIVATE_PASSWORD_NOT_FOUND" });
        return;
      }

      const oldMatches = await comparePrivatePassword(oldPassword, row.password_hash);
      if (!oldMatches) {
        res.status(400).json({ error: "Старый пароль неверный", code: "PRIVATE_PASSWORD_OLD_INVALID" });
        return;
      }

      const nextHash = await hashPrivatePassword(nextPassword);
      const updated = await prisma.$queryRaw`
        UPDATE card_private_passwords
        SET password_hash = ${nextHash},
            updated_at = now()
        WHERE id = ${passwordId}
          AND owner_id = ${user.id}
          AND deleted_at IS NULL
        RETURNING id, label, created_at, last_used_at
      `;
      const updatedRow = Array.isArray(updated) ? updated[0] : null;
      res.json({ ok: true, item: mapPrivatePasswordRow(updatedRow) });
    } catch (error) {
      if (isPrivateAccessStorageMissing(error)) {
        res.status(503).json({ error: "Хранилище приватного доступа недоступно", code: "PRIVATE_ACCESS_UNAVAILABLE" });
        return;
      }
      throw error;
    }
  }),
);

router.delete(
  "/privacy/passwords/:passwordId",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsSlugManagement(user, res)) {
      return;
    }

    const passwordId = String(req.params.passwordId || "").trim();
    if (!passwordId) {
      res.status(400).json({ error: "Пароль не найден", code: "PRIVATE_PASSWORD_INVALID_ID" });
      return;
    }

    try {
      const rows = await prisma.$queryRaw`
        UPDATE card_private_passwords
        SET deleted_at = now(),
            updated_at = now()
        WHERE id = ${passwordId}
          AND owner_id = ${user.id}
          AND deleted_at IS NULL
        RETURNING id
      `;
      const deleted = Array.isArray(rows) ? rows[0] : null;
      if (!deleted) {
        res.status(404).json({ error: "Пароль не найден", code: "PRIVATE_PASSWORD_NOT_FOUND" });
        return;
      }
      res.json({ ok: true, id: String(deleted.id) });
    } catch (error) {
      if (isPrivateAccessStorageMissing(error)) {
        res.status(503).json({ error: "Хранилище приватного доступа недоступно", code: "PRIVATE_ACCESS_UNAVAILABLE" });
        return;
      }
      throw error;
    }
  }),
);

router.get(
  "/card",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    await touchProfileUserLastSeen(user.id);
    if (!canCreateCard(user)) {
      res.json({ card: null });
      return;
    }
    const [row, pets] = await Promise.all([
      findProfileCardByOwnerId(user.id),
      listOwnedPetsByUserId(user.id),
    ]);
    const cardPayload = row ? applySubscriptionAppearance(user, parseProfileCardRow({ ...row, pets })) : null;
    const petLibrary = await listLibraryPets({
      limit: 200,
      activeOnly: true,
      userId: user.id,
      includeIds: cardPayload?.selectedPetId ? [cardPayload.selectedPetId] : [],
    });
    if (cardPayload?.selectedPetId && !cardPayload.selectedPet) {
      cardPayload.selectedPet = petLibrary.find((item) => item.id === cardPayload.selectedPetId) || null;
    }
    if (cardPayload) cardPayload.mention = await readCardMention(user.id, true);
    res.json({ card: cardPayload, pets, petLibrary });
  }),
);

router.patch(
  "/card/seasonal-theme",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;

    const { key } = req.body || {};
    if (key !== null && !isSeasonalTheme(key)) {
      res.status(400).json({ error: "Сезонная тема не найдена." });
      return;
    }
    const result = await setProfileSeasonalTheme(user.id, key);
    if (result !== "applied") {
      const message = {
        "account-unavailable": "Аккаунт недоступен.",
        "theme-restricted": "Тема недоступна для этого аккаунта.",
        "season-ended": "Сезон завершён. Выбери другую тему.",
        "no-card": "Сначала сохрани визитку, чтобы применить тему.",
      }[result];
      res.status(["account-unavailable", "theme-restricted"].includes(result) ? 403 : 409).json({ error: message, code: result });
      return;
    }
    res.json({ seasonalThemes: await listSeasonalThemes({ ownerId: user.id }) });
  }),
);

router.get("/card/mention-accounts", asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req);
  if (!assertUserActive(user, res) || !assertPlanAllowsCard(user, res)) return;
  res.set("Cache-Control", "private, no-store");
  res.json({ accounts: await searchMentionAccounts(user.id, req.query.q) });
}));

router.put(
  "/card",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    await touchProfileUserLastSeen(user.id);
    if (!assertPlanAllowsCard(user, res)) {
      return;
    }

    const effective = getEffectivePlan(user);
    const body = req.body && typeof req.body === "object" ? req.body : {};

    const name = String(body.name || "").trim().slice(0, 120);
    if (!name) {
      res.status(400).json({ error: "Name is required" });
      return;
    }

    const role = String(body.role || "").trim().slice(0, 120) || null;
    const bio = String(body.bio || "").trim().slice(0, 120) || null;
    const hashtag = String(body.hashtag || "").trim().slice(0, 50) || null;
    const address = String(body.address || "").trim() || null;
    const postcode = String(body.postcode || "").trim().slice(0, 20) || null;
    const email = String(body.email || "").trim().slice(0, 100) || null;
    const extraPhone = String(body.extraPhone || "").trim().slice(0, 30) || null;

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Invalid email" });
      return;
    }

    const rawTags = Array.isArray(body.tags) ? body.tags : [];
    const rawButtons = Array.isArray(body.buttons) ? body.buttons : [];
    if (effective.plan !== "premium" && rawTags.length > getTagLimit("none")) {
      res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
      return;
    }
    if (effective.plan !== "premium" && rawButtons.length > getButtonLimit("none")) {
      res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
      return;
    }
    const tags = normalizeTags(body.tags, effective.plan);
    const buttons = normalizeButtons(body.buttons, effective.plan);
    const keepBaseTheme = body.keepBaseTheme === true && body.clearSeasonalTheme !== true;
    const theme = effective.plan === "premium" ? normalizeCardThemeKey(body.theme) : "default_dark";
    if (!keepBaseTheme && !await canUseTheme(theme, user.id)) {
      res.status(403).json({ error: "Тема недоступна для этого аккаунта.", code: "THEME_RESTRICTED" });
      return;
    }
    const themeForDatabase = keepBaseTheme ? undefined : await normalizeCardThemeForDatabase(theme);
    const customColor = keepBaseTheme ? undefined : (effective.plan === "premium" ? normalizeColor(body.customColor) : null);
    const avatarFrame = normalizeAvatarFrameByPlan(body.avatarFrame, effective.plan);
    const emojiBackgroundPack = normalizeEmojiBackgroundByPlan(body.emojiBackgroundPack, effective.plan);
    const requestedTrackId = Object.prototype.hasOwnProperty.call(body, "selectedTrackId")
      ? normalizeTrackId(body.selectedTrackId)
      : normalizeTrackId(body.selected_track_id);
    const selectedTrackId = effective.plan === "premium" ? requestedTrackId : null;
    const requestedPetId = Object.prototype.hasOwnProperty.call(body, "selectedPetId")
      ? normalizeLibraryPetId(body.selectedPetId)
      : normalizeLibraryPetId(body.selected_pet_id);
    const showBranding =
      effective.plan === "premium"
        ? (typeof body.showBranding === "boolean" ? body.showBranding : true)
        : true;
    const petPatches = Array.isArray(body.pets)
      ? body.pets
        .map((item) => ({
          id: String(item?.id || "").trim(),
          displayName: normalizePetDisplayName(item?.displayName),
          isVisible: typeof item?.isVisible === "boolean" ? item.isVisible : null,
        }))
        .filter((item) => item.id)
      : [];
    const libraryPetPatches = Array.isArray(body.libraryPets)
      ? body.libraryPets
        .map((item) => ({
          id: normalizeLibraryPetId(item?.id ?? item?.petId ?? item?.pet_id),
          displayName: normalizePetDisplayName(item?.displayName),
          isVisible: Boolean(item?.isVisible),
        }))
        .filter((item) => item.id)
      : [];
    const visibleLibraryPetIds = libraryPetPatches
      .filter((item) => item.isVisible)
      .map((item) => item.id);
    if (visibleLibraryPetIds.length > 3) {
      res.status(400).json({
        error: "Вы можете показать на визитке не более 3-х животных одновременно.",
        code: "PET_EQUIP_LIMIT",
      });
      return;
    }
    const selectedPetId = effective.plan === "premium"
      ? (visibleLibraryPetIds[0] || requestedPetId || null)
      : null;

    if (effective.plan !== "premium") {
      const requestedTheme = String(body.theme || "").trim();
      if (requestedTheme && requestedTheme !== "default_dark") {
        res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
        return;
      }
      const requestedAvatarFrame = String(body.avatarFrame || "").trim().toLowerCase();
      if (requestedAvatarFrame && requestedAvatarFrame !== "none") {
        res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
        return;
      }
      const requestedEmojiBackgroundPack = String(body.emojiBackgroundPack || "").trim().toLowerCase();
      if (requestedEmojiBackgroundPack && requestedEmojiBackgroundPack !== "none") {
        res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
        return;
      }
      if (requestedTrackId) {
        res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
        return;
      }
      if (requestedPetId) {
        res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
        return;
      }
      if (visibleLibraryPetIds.length) {
        res.status(403).json({ error: "Upgrade required", code: "UPGRADE_REQUIRED" });
        return;
      }
    }

    if (selectedTrackId) {
      const track = await findTrackById(selectedTrackId);
      if (!track) {
        res.status(400).json({ error: "Выбранный трек недоступен.", code: "TRACK_NOT_FOUND" });
        return;
      }
    }
    if (selectedPetId) {
      const pet = await findLibraryPetById(selectedPetId);
      if (!pet) {
        res.status(400).json({ error: "Выбранный питомец недоступен.", code: "PET_NOT_FOUND" });
        return;
      }
      if (Number(pet.price || 0) > 0) {
        const [owned, existingCard] = await Promise.all([
          isLibraryPetOwnedByUser({ userId: user.id, petId: selectedPetId }),
          findProfileCardByOwnerId(user.id),
        ]);
        const alreadySelected = normalizeLibraryPetId(existingCard?.selectedPetId ?? existingCard?.selected_pet_id) === selectedPetId;
        if (!owned) {
          if (!alreadySelected) {
            res.status(402).json({ error: "Сначала купите этого питомца.", code: "PET_PURCHASE_REQUIRED" });
            return;
          }
        }
      }
    }
    for (const petId of visibleLibraryPetIds) {
      const pet = await findLibraryPetById(petId);
      if (!pet) {
        res.status(400).json({ error: "Выбранный питомец недоступен.", code: "PET_NOT_FOUND" });
        return;
      }
      const owned = await isLibraryPetOwnedByUser({ userId: user.id, petId });
      if (!owned) {
        res.status(402).json({ error: "Сначала купите этого питомца.", code: "PET_PURCHASE_REQUIRED" });
        return;
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      const owner = await lockSubscriptionOwner(tx, user.id);
      if (!owner || owner.status !== "active" || (!isSubscriptionActive(owner) && effective.plan === "premium")) return null;
      const savedCard = await upsertProfileCardCompat(tx, {
        ownerId: user.id,
        name,
        role,
        bio,
        hashtag,
        address,
        postcode,
        email,
        extraPhone,
        tags,
        buttons,
        theme: themeForDatabase,
        customColor,
        avatarFrame,
        emojiBackgroundPack,
        selectedTrackId,
        selectedPetId,
        showBranding,
      });
      await patchOptionalProfileCardFields(tx, user.id, {
        hashtag,
        address,
        postcode,
        extraPhone,
      });
      await saveCardMention(tx, user.id, body.mention);
      if (body.clearSeasonalTheme === true) await clearProfileSeasonalTheme(tx, user.id);

      await tx.slug.updateMany({
        where: {
          ownerId: user.id,
          status: "approved",
        },
        data: {
          status: "active",
          activatedAt: new Date(),
        },
      });

      if (petPatches.length && tx.profileCardPet) {
        const ownedPets = await tx.profileCardPet.findMany({
          where: { userId: user.id },
        });
        const ownedMap = new Map(ownedPets.map((item) => [String(item.id), item]));
        for (const patch of petPatches) {
          const existingPet = ownedMap.get(patch.id);
          if (!existingPet) {
            continue;
          }
          await tx.profileCardPet.update({
            where: { id: existingPet.id },
            data: {
              displayName: resolvePetDisplayName(patch.displayName, existingPet.petType),
              isVisible: patch.isVisible == null ? existingPet.isVisible : Boolean(patch.isVisible),
              profileCardId: savedCard.id,
            },
          });
        }
      }

      if (libraryPetPatches.length) {
        await updateUserLibraryPetPreferences({
          userId: user.id,
          pets: libraryPetPatches,
        });
      }

      const freshPets = tx.profileCardPet
        ? await tx.profileCardPet.findMany({
          where: { userId: user.id },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        })
        : [];
      return {
        card: await findProfileCardByOwnerId(user.id, tx),
        pets: sortProfileCardPets(freshPets),
      };
    }).catch(error => {
      if (error instanceof MentionError) return error;
      throw error;
    });
    if (saved instanceof MentionError) {
      return res.status(400).json({ error: saved.message, code: "INVALID_MENTION" });
    }
    if (!saved) {
      res.status(403).json({ error: "Доступ к премиум-темам изменился. Обновите страницу.", code: "UPGRADE_REQUIRED" });
      return;
    }
    await safeRecalculateScore(user.id);

    void logUserActivity({ userId: user.id, userLogin: user.login, action: "card_update", detail: name, req });
    res.json({
      ok: true,
      card: {
        ...parseProfileCardRow({ ...saved.card, pets: saved.pets }),
        mention: await readCardMention(user.id, true),
      },
      pets: saved.pets,
    });
  }),
);

router.post(
  "/pets/library/:id/purchase",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsCard(user, res)) {
      return;
    }
    const application = await createLibraryPetApplication({
      userId: user.id,
      petId: req.params.id,
    });
    if (!application) {
      res.status(404).json({ error: "Питомец недоступен.", code: "PET_NOT_FOUND" });
      return;
    }
    const card = await findProfileCardByOwnerId(user.id);
    const petLibrary = await listLibraryPets({
      limit: 200,
      activeOnly: true,
      userId: user.id,
      includeIds: card?.selectedPetId ? [card.selectedPetId] : [],
    });
    res.status(application.alreadyOwned ? 200 : 201).json({ ok: true, application, item: application.pet, petLibrary });
  }),
);

router.post(
  "/pets/apply",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsCard(user, res)) {
      return;
    }
    const application = await createLibraryPetApplication({
      userId: user.id,
      petId: req.body?.petId ?? req.body?.pet_id,
    });
    if (!application) {
      res.status(404).json({ error: "Питомец недоступен.", code: "PET_NOT_FOUND" });
      return;
    }
    const card = await findProfileCardByOwnerId(user.id);
    const petLibrary = await listLibraryPets({
      limit: 200,
      activeOnly: true,
      userId: user.id,
      includeIds: card?.selectedPetId ? [card.selectedPetId] : [],
    });
    res.status(application.alreadyOwned ? 200 : 201).json({ ok: true, application, item: application.pet, petLibrary });
  }),
);

router.post(
  "/pet-requests",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsCard(user, res)) {
      return;
    }

    const petType = normalizePetType(req.body?.petType);
    if (!petType) {
      res.status(400).json({ error: "Некорректный тип питомца", code: "PET_TYPE_INVALID" });
      return;
    }

    const displayName = normalizePetDisplayName(req.body?.displayName);
    if (!displayName) {
      res.status(400).json({ error: "Имя питомца обязательно", code: "PET_NAME_REQUIRED" });
      return;
    }

    const [card, petCatalog, supportTelegramRaw] = await Promise.all([
      findProfileCardByOwnerId(user.id),
      getPetCatalog(),
      getSetting("contact_support_telegram", `@${FALLBACK_SUPPORT_TELEGRAM}`),
    ]);

    if (!card?.id) {
      res.status(400).json({ error: "Сначала сохрани визитку", code: "CARD_REQUIRED" });
      return;
    }

    const priceSnapshot = getPetPriceFromCatalog(petCatalog, petType);
    const requestId = randomUUID();
    const paymentReference = getOrderPaymentReference(requestId);
    const paymentUrl = buildPetPaymentUrl({
      requestId,
      petType,
      displayName,
      priceSnapshot,
      telegramUsername: supportTelegramRaw,
      fullName: normalizeDisplayName(user.displayName, user.firstName),
      email: user.email || "",
      paymentReference,
    });

    try {
      const created = await prisma.$transaction(async (tx) => {
        if (tx.profileCardPet) {
          const owned = await tx.profileCardPet.findFirst({
            where: { userId: user.id, petType },
            select: { id: true },
          });
          if (owned) {
            const error = new Error("Питомец этого вида уже выдан");
            error.code = "PET_ALREADY_OWNED";
            throw error;
          }
        }

        if (tx.petPurchaseRequest) {
          const pending = await tx.petPurchaseRequest.findFirst({
            where: { userId: user.id, petType, status: "pending" },
            select: { id: true },
          });
          if (pending) {
            const error = new Error("Заявка на этого питомца уже в обработке");
            error.code = "PET_REQUEST_ALREADY_EXISTS";
            throw error;
          }
        }

        return tx.petPurchaseRequest.create({
          data: {
            id: requestId,
            userId: user.id,
            profileCardId: card.id,
            petType,
            displayName,
            priceSnapshot,
            status: "pending",
            paymentReference,
            paymentUrl,
          },
        });
      });

      const request = mapPetPurchaseRequest(created);
      res.status(201).json({
        ok: true,
        request,
        paymentReference: request.paymentReference,
        paymentUrl: request.paymentUrl,
      });
    } catch (error) {
      if (error?.code === "PET_ALREADY_OWNED") {
        res.status(409).json({ error: error.message, code: error.code });
        return;
      }
      if (error?.code === "PET_REQUEST_ALREADY_EXISTS") {
        res.status(409).json({ error: error.message, code: error.code });
        return;
      }
      throw error;
    }
  }),
);

router.post(
  "/card/avatar",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsCard(user, res)) {
      return;
    }

    const card = await findProfileCardByOwnerId(user.id);

    if (!card) {
      res.status(400).json({ error: "Сначала сохрани визитку" });
      return;
    }

    if (!req.file || !ALLOWED_MIME.has(req.file.mimetype)) {
      res.status(400).json({ error: "Unsupported file type" });
      return;
    }

    const okBuffer = await isSupportedAvatarBuffer(req.file.buffer);
    if (!okBuffer) {
      res.status(400).json({ error: "Invalid image payload" });
      return;
    }

    const avatarSlug = buildAvatarSlug(`profile_${String(user.id)}`);
    const avatarUrl = await saveAvatarFromBuffer(avatarSlug, req.file.buffer);
    if (card.avatarUrl && card.avatarUrl !== avatarUrl) {
      await safeDeleteAvatarByPublicPath(card.avatarUrl);
    }

    await prisma.$executeRaw`
      UPDATE profile_cards
      SET avatar_url = ${avatarUrl},
          updated_at = now()
      WHERE owner_id = ${user.id}
    `;

    void logUserActivity({ userId: user.id, userLogin: user.login, action: "avatar_update", req });
    res.json({ ok: true, avatarUrl });
  }),
);

router.delete(
  "/card/avatar",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }
    if (!assertPlanAllowsCard(user, res)) {
      return;
    }

    const card = await findProfileCardByOwnerId(user.id);
    if (!card) {
      res.status(404).json({ error: "Card not found" });
      return;
    }

    if (card.avatarUrl) {
      await safeDeleteAvatarByPublicPath(card.avatarUrl);
    }
    await prisma.$executeRaw`
      UPDATE profile_cards
      SET avatar_url = NULL,
          updated_at = now()
      WHERE owner_id = ${user.id}
    `;

    void logUserActivity({ userId: user.id, userLogin: user.login, action: "avatar_delete", req });
    res.json({ ok: true, avatarUrl: null });
  }),
);

router.get(
  "/slugs/:slug/qr",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;

    const fullSlug = sanitizeSlug(req.params.slug);
    const ownedFreeHandle = findOwnedFreeHandle(user, fullSlug);
    const slugRow = ownedFreeHandle
      ? {
          fullSlug,
          status: ownedFreeHandle.status,
          ownerId: user.id,
          owner: {
            firstName: user.firstName,
            displayName: user.displayName,
            profileCard: null,
          },
        }
      : await prisma.slug.findFirst({
          where: { fullSlug, ownerId: user.id },
          select: {
            fullSlug: true,
            status: true,
            ownerId: true,
            owner: {
              select: {
                firstName: true,
                displayName: true,
                profileCard: { select: { name: true, role: true } },
              },
            },
          },
        });
    if (!slugRow) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    const score = await getProfileScoreByUserId(user.id);
    const ownerName = slugRow.owner?.profileCard?.name || slugRow.owner?.displayName || slugRow.owner?.firstName || "UNQX User";
    const ownerRole = slugRow.owner?.profileCard?.role || "";
    res.json({
      slug: slugRow.fullSlug,
      url: `https://unqx.uz/${slugRow.fullSlug}`,
      ownerName,
      ownerRole,
      score: Number(score?.score || 0),
      isAvailableForPublicQr: ["active", "private"].includes(slugRow.status),
    });
  }),
);

router.get(
  "/analytics/bootstrap",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    const slugs = await getUserSlugsWithStats(user.id);
    const effectivePlan = getEffectivePlan(user).plan;
    const capabilityPlan = canCreateCard(user) ? "premium" : effectivePlan;
    const selectedSlug = getActivePublicHandle(user)?.value || slugs.find((item) => item.isPrimary)?.fullSlug || slugs[0]?.fullSlug || null;
    res.json({
      slugs: slugs.map((item) => ({
        fullSlug: item.fullSlug,
        isPrimary: item.isPrimary,
        status: item.status,
      })),
      currentPlan: capabilityPlan,
      selectedSlug,
      periods: capabilityPlan === "premium" ? [7, 30, 90] : [7],
    });
  }),
);

router.get(
  "/analytics",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    const fullSlug = sanitizeSlug(req.query.slug);
    if (!fullSlug) {
      res.status(400).json({ error: "Slug is required" });
      return;
    }
    const owned = findOwnedFreeHandle(user, fullSlug)
      ? { fullSlug }
      : await prisma.slug.findFirst({
          where: { fullSlug, ownerId: user.id },
          select: { fullSlug: true },
        });
    if (!owned) {
      res.status(404).json({ error: "UNQ not found" });
      return;
    }

    const effectivePlan = canCreateCard(user) ? "premium" : getEffectivePlan(user).plan;
    const period = normalizeAnalyticsPeriod(req.query.period, effectivePlan === "premium");
    const now = new Date();
    const from = new Date(now.getTime() - period * 24 * 60 * 60 * 1000);
    const previousFrom = new Date(from.getTime() - period * 24 * 60 * 60 * 1000);

    const [views, prevViews, clicks, prevClicks, score, tapGeoRows] = await Promise.all([
      prisma.analyticsView
        ? prisma.analyticsView.findMany({ where: { slug: fullSlug, visitedAt: { gte: from } } })
        : Promise.resolve([]),
      prisma.analyticsView
        ? prisma.analyticsView.findMany({ where: { slug: fullSlug, visitedAt: { gte: previousFrom, lt: from } } })
        : Promise.resolve([]),
      prisma.analyticsClick
        ? prisma.analyticsClick.findMany({ where: { slug: fullSlug, clickedAt: { gte: from } } })
        : Promise.resolve([]),
      prisma.analyticsClick
        ? prisma.analyticsClick.findMany({ where: { slug: fullSlug, clickedAt: { gte: previousFrom, lt: from } } })
        : Promise.resolve([]),
      getProfileScoreByUserId(user.id),
      (async () => {
        try {
          const rows = await prisma.$queryRaw`
            SELECT
              COALESCE(NULLIF(BTRIM(u.city), ''), NULLIF(BTRIM(te.city), '')) AS city,
              COALESCE(
                NULLIF(BTRIM(COALESCE(te.visitor_user_id::text, '')), ''),
                NULLIF(BTRIM(COALESCE(te.visitor_slug, '')), ''),
                NULLIF(BTRIM(COALESCE(te.visitor_ip, '')), ''),
                CONCAT('row:', te.id::text)
              ) AS visitor_key
            FROM tap_events te
            LEFT JOIN users u ON u.id = te.visitor_user_id
            WHERE te.owner_slug = ${fullSlug}
              AND te.created_at >= ${from}
          `;
          return Array.isArray(rows) ? rows : [];
        } catch (error) {
          if (isMissingStorageError(error)) {
            return [];
          }
          throw error;
        }
      })(),
    ]);

    const uniqueVisitors = new Set(views.map((item) => item.sessionId)).size;
    const prevUniqueVisitors = new Set(prevViews.map((item) => item.sessionId)).size;
    const uniqueClickers = new Set(
      clicks.map((item) => {
        const sessionId = String(item.sessionId || "").trim();
        return sessionId || `legacy:${item.id}`;
      }),
    ).size;
    const prevUniqueClickers = new Set(
      prevClicks.map((item) => {
        const sessionId = String(item.sessionId || "").trim();
        return sessionId || `legacy:${item.id}`;
      }),
    ).size;
    const ctr = uniqueVisitors ? Number(((uniqueClickers / uniqueVisitors) * 100).toFixed(1)) : 0;
    const prevCtr = prevUniqueVisitors ? Number(((prevUniqueClickers / prevUniqueVisitors) * 100).toFixed(1)) : 0;

    const byDaySessions = new Map();
    const bySourceSessions = new Map();
    const byCitySessions = new Map();
    const byDeviceSessions = new Map();

    views.forEach((item) => {
      const sessionId = String(item.sessionId || "");
      const dayKey = item.visitedAt.toISOString().slice(0, 10);
      if (!byDaySessions.has(dayKey)) byDaySessions.set(dayKey, new Set());
      byDaySessions.get(dayKey).add(sessionId);

      const sourceKey = String(item.source || "direct");
      if (!bySourceSessions.has(sourceKey)) bySourceSessions.set(sourceKey, new Set());
      bySourceSessions.get(sourceKey).add(sessionId);

      const cityKey = normalizeAnalyticsCityLabel(item.city);
      if (!byCitySessions.has(cityKey)) byCitySessions.set(cityKey, new Set());
      byCitySessions.get(cityKey).add(sessionId);

      const deviceKey = String(item.device || "desktop");
      if (!byDeviceSessions.has(deviceKey)) byDeviceSessions.set(deviceKey, new Set());
      byDeviceSessions.get(deviceKey).add(sessionId);
    });

    // NFC/mobile taps are written to tap_events, not analytics_views.
    // Merge known cities from tap_events so profile geography shows real locations.
    tapGeoRows.forEach((item) => {
      const visitorKey = String(item?.visitor_key || "").trim();
      if (!visitorKey) return;
      const cityKey = normalizeAnalyticsCityLabel(item?.city);
      if (cityKey === UNKNOWN_CITY_LABEL) return;
      if (!byCitySessions.has(cityKey)) byCitySessions.set(cityKey, new Set());
      byCitySessions.get(cityKey).add(`tap:${visitorKey}`);
    });

    const byDay = new Map(Array.from(byDaySessions.entries()).map(([k, s]) => [k, s.size]));
    const bySource = Object.fromEntries(Array.from(bySourceSessions.entries()).map(([k, s]) => [k, s.size]));
    const byCity = Object.fromEntries(Array.from(byCitySessions.entries()).map(([k, s]) => [k, s.size]));
    const byDevice = Object.fromEntries(Array.from(byDeviceSessions.entries()).map(([k, s]) => [k, s.size]));
    const byButton = {};
    clicks.forEach((item) => {
      const key = String(item.buttonType || "other");
      byButton[key] = (byButton[key] || 0) + 1;
    });
    const byHour = {};
    views.forEach((item) => {
      const d = new Date(item.visitedAt);
      const key = `${d.getUTCDay()}-${d.getUTCHours()}`;
      byHour[key] = (byHour[key] || 0) + 1;
    });

    res.json({
      slug: fullSlug,
      period,
      kpi: {
        views: uniqueVisitors,
        uniqueVisitors,
        clicks: uniqueClickers,
        ctr,
        trends: {
          views: uniqueVisitors - prevUniqueVisitors,
          uniqueVisitors: uniqueVisitors - prevUniqueVisitors,
          clicks: uniqueClickers - prevUniqueClickers,
          ctr: Number((ctr - prevCtr).toFixed(1)),
        },
      },
      chart: {
        viewsByDay: Array.from(byDay.entries()).map(([date, value]) => ({ date, value })),
        trafficSources: bySource,
        geography: byCity,
        devices: byDevice,
        buttonActivity: byButton,
        peakHours: byHour,
      },
      score,
      flags: {
        isPremium: effectivePlan === "premium",
        lockedPeriods: effectivePlan === "premium" ? [] : [30, 90],
      },
    });
  }),
);

router.get(
  "/verification",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    const latest = prisma.verificationRequest
      ? await prisma.verificationRequest.findFirst({
        where: { userId: user.id },
        orderBy: { requestedAt: "desc" },
      })
      : null;
    const latestStatus = String(latest?.status || "").toLowerCase();
    const canSubmitRequest = latestStatus !== "pending";
    const canSendCorrection = latestStatus === "pending";
    res.json({
      isVerified: Boolean(user.isVerified),
      latestRequest: latest,
      canSubmitRequest,
      canSendCorrection,
    });
  }),
);

router.post(
  "/verification-request",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    if (!prisma.verificationRequest) {
      res.status(503).json({ error: "Verification storage unavailable" });
      return;
    }
    const latest = await prisma.verificationRequest.findFirst({
      where: { userId: user.id },
      orderBy: { requestedAt: "desc" },
    });
    const latestStatus = String(latest?.status || "").toLowerCase();
    if (latest && latestStatus === "pending") {
      res.status(409).json({ error: "Verification request already submitted", code: "VERIFICATION_ALREADY_SUBMITTED" });
      return;
    }

    const companyName = String(req.body?.companyName || "").trim().slice(0, 160);
    const role = String(req.body?.role || "").trim().slice(0, 160);
    const sector = normalizeDirectorySector(req.body?.sector);
    const proofType = String(req.body?.proofType || "").trim().toLowerCase();
    const proofValue = String(req.body?.proofValue || "").trim().slice(0, 320);
    const comment = String(req.body?.comment || "").trim().slice(0, 1000);
    if (!companyName || !role || !["email", "linkedin", "website"].includes(proofType) || !proofValue) {
      res.status(400).json({ error: "Invalid request payload" });
      return;
    }

    const primarySlug = getActivePublicHandle(user);
    const verificationSlug = primarySlug?.value || "PROFILE";

    const request = await prisma.verificationRequest.create({
      data: {
        userId: user.id,
        slug: verificationSlug,
        companyName,
        role,
        sector,
        proofType,
        proofValue,
        comment: comment || null,
      },
    });

    void sendVerificationRequestToAdmin({
      telegramId: user.telegramChatId || "",
      slug: verificationSlug,
      companyName,
      role,
      sector,
      proofType,
      proofValue,
      comment,
    }).catch((error) => {
      console.error("[express-app] failed to send verification request to telegram", error);
    });

    res.status(201).json({ ok: true, request });
  }),
);

router.post(
  "/verification-request/correction",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    if (!prisma.verificationRequest) {
      res.status(503).json({ error: "Verification storage unavailable" });
      return;
    }
    const correction = String(req.body?.comment || "").trim().slice(0, 1000);
    if (correction.length < 5) {
      res.status(400).json({ error: "Correction text is too short" });
      return;
    }

    const pendingRequest = await prisma.verificationRequest.findFirst({
      where: {
        userId: user.id,
        status: "pending",
      },
      orderBy: { requestedAt: "desc" },
    });
    if (!pendingRequest) {
      res.status(409).json({ error: "No pending request to correct", code: "VERIFICATION_CORRECTION_NOT_ALLOWED" });
      return;
    }

    const correctionLabel = `[Исправление ${new Date().toISOString()}] ${correction}`;
    const nextComment = pendingRequest.comment
      ? `${pendingRequest.comment}\n\n${correctionLabel}`
      : correctionLabel;

    const updated = await prisma.verificationRequest.update({
      where: { id: pendingRequest.id },
      data: {
        comment: nextComment,
      },
    });

    res.json({ ok: true, request: updated });
  }),
);

// ── Badge applications ──────────────────────────────────────────────

const BADGE_TYPES = new Set(["government", "unqx_staff"]);

router.get(
  "/badge-applications",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    if (!prisma.badgeApplication) {
      res.json({ items: [] });
      return;
    }
    const rows = await prisma.badgeApplication.findMany({
      where: { userId: user.id },
      orderBy: { requestedAt: "desc" },
    });
    const byType = {};
    for (const row of rows) {
      const t = row.badgeType;
      if (!byType[t]) byType[t] = row;
    }
    res.json({ items: Object.values(byType) });
  }),
);

router.post(
  "/badge-application",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    if (!prisma.badgeApplication) {
      res.status(503).json({ error: "Badge applications unavailable" });
      return;
    }
    const badgeType = String(req.body?.badgeType || "").trim().toLowerCase();
    if (!BADGE_TYPES.has(badgeType)) {
      res.status(400).json({ error: "Invalid badge type" });
      return;
    }
    const workplace = String(req.body?.workplace || "").trim().slice(0, 200);
    const role = String(req.body?.role || "").trim().slice(0, 160);
    const proofText = String(req.body?.proofText || "").trim().slice(0, 2000);
    const proofLink = String(req.body?.proofLink || "").trim().slice(0, 500);
    const comment = String(req.body?.comment || "").trim().slice(0, 1000);
    if (!workplace || !role) {
      res.status(400).json({ error: "Workplace and role are required" });
      return;
    }
    if (proofLink && !/^https?:\/\//i.test(proofLink)) {
      res.status(400).json({ error: "Proof link must be a valid URL" });
      return;
    }
    const pending = await prisma.badgeApplication.findFirst({
      where: { userId: user.id, badgeType, status: "pending" },
    });
    if (pending) {
      res.status(409).json({ error: "Badge application already pending", code: "BADGE_ALREADY_PENDING" });
      return;
    }
    const record = await prisma.badgeApplication.create({
      data: {
        userId: user.id,
        badgeType,
        workplace,
        role,
        proofText: proofText || null,
        proofLink: proofLink || null,
        comment: comment || null,
      },
    });
    res.status(201).json({ ok: true, application: record });
  }),
);

router.post(
  "/report-violation",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;

    const violationTypeRaw = String(req.body?.type || "")
      .trim()
      .toLowerCase();
    const violationType = VIOLATION_REPORT_TYPES.has(violationTypeRaw) ? violationTypeRaw : "other";
    const message = String(req.body?.message || "")
      .trim()
      .slice(0, 3000);

    if (message.length < 10) {
      res.status(400).json({ error: "Message is too short", code: "VALIDATION_ERROR" });
      return;
    }

    const userSnapshot = {
      id: user.id,
      email: String(user.email || ""),
      login: String(user.login || ""),
      displayName: normalizeDisplayName(user.displayName, user.firstName),
      city: String(user.city || ""),
      telegramUsername: String(user.telegramUsername || ""),
      plan: String(getEffectivePlan(user).plan || "none"),
      status: String(user.status || "active"),
    };

    const forwardedFor = String(req.headers["x-forwarded-for"] || "").trim();
    const reporterIp = (forwardedFor.split(",")[0] || req.ip || "").trim().slice(0, 120);
    const userAgent = String(req.headers["user-agent"] || "").trim().slice(0, 500);

    const rows = await prisma.$queryRawUnsafe(
      `
        INSERT INTO violation_reports (
          user_id,
          violation_type,
          message,
          user_snapshot,
          reporter_ip,
          user_agent
        )
        VALUES ($1, $2, $3, $4::jsonb, $5, $6)
        RETURNING id, created_at
      `,
      user.id,
      violationType,
      message,
      JSON.stringify(userSnapshot),
      reporterIp || null,
      userAgent || null,
    );
    const row = Array.isArray(rows) ? rows[0] || null : null;

    void sendViolationReportToAdmin({
      type: violationType,
      message,
      userId: user.id,
      displayName: userSnapshot.displayName,
      email: userSnapshot.email,
      login: userSnapshot.login,
      telegramUsername: userSnapshot.telegramUsername,
      city: userSnapshot.city,
      reporterIp: reporterIp || "—",
      userAgent: userAgent || "—",
    }).catch((error) => {
      console.error("[express-app] failed to send violation report to telegram", error);
    });

    res.status(201).json({
      ok: true,
      report: {
        id: String(row?.id || ""),
        createdAt: row?.created_at || null,
        type: violationType,
      },
    });
  }),
);

router.get(
  "/requests",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    const [slugRows, petRows, supportTelegramRaw] = await Promise.all([
      prisma.slugRequest.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      }),
      listPetPurchaseRequestsByUserId(user.id),
      getSetting("contact_support_telegram", `@${FALLBACK_SUPPORT_TELEGRAM}`),
    ]);
    const supportTelegram = normalizeTelegramUsername(supportTelegramRaw);
    res.json({
      items: mergeProfileRequests({
        slugRequests: slugRows,
        petRequests: petRows,
        slugRequestOptions: {
          supportTelegram,
          fullName: normalizeDisplayName(user.displayName, user.firstName),
          email: user.email || "",
        },
      }),
    });
  }),
);

router.patch(
  "/welcome-dismiss",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { welcomeDismissed: true },
    });

    res.json({ ok: true, welcomeDismissed: true });
  }),
);

router.patch(
  "/settings/follow-privacy",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    const { list, hidden } = req.body || {};
    if (!["followers", "following"].includes(list) || typeof hidden !== "boolean") {
      return res.status(400).json({ error: "Укажите список и его видимость" });
    }
    const key = list === "followers" ? "hideFollowers" : "hideFollowing";
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { [key]: hidden },
      select: { [key]: true },
    });
    res.json({ list, hidden: updated[key] });
  }),
);

// This legacy preference controls mention search and Telegram visit attribution.
router.patch(
  "/settings/directory",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    const showInDirectory = req.body?.showInDirectory;
    if (typeof showInDirectory !== "boolean") {
      return res.status(400).json({ error: "Укажите, показывать ли имя" });
    }
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { showInDirectory },
      select: { showInDirectory: true },
    });
    res.json(updated);
  }),
);

router.patch(
  "/settings",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    const displayName = normalizeDisplayName(req.body.displayName, user.firstName);
    const notificationsEnabled = req.body.notificationsEnabled;
    const showInDirectory = req.body.showInDirectory;
    const telegramUsername = String(req.body.telegramUsername || "")
      .replace(/^@+/, "")
      .trim()
      .slice(0, 120);
    const city = resolveUzbekistanCity(req.body.city);
    const hasLoginField = Object.prototype.hasOwnProperty.call(req.body || {}, "login");

    if (!city) {
      res.status(400).json({ error: "Город обязателен" });
      return;
    }

    let loginUpdate;
    try {
      loginUpdate = await resolveProfileSettingsLoginUpdate({
        viewerUserId: user.id,
        currentLogin: user.login,
        requestedLogin: req.body?.login,
        hasRequestedLogin: hasLoginField,
        findUserByLogin: (login) =>
          prisma.user.findFirst({
            where: { login },
            select: { id: true },
          }),
      });
    } catch (error) {
      res.status(error.status || 400).json({
        error: error.message || "Не удалось сохранить логин",
        code: error.code || "LOGIN_UPDATE_FAILED",
      });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        displayName,
        city,
        ...(loginUpdate?.shouldUpdate ? { login: loginUpdate.login } : {}),
        telegramUsername: telegramUsername || null,
        ...(typeof notificationsEnabled === "boolean" ? { notificationsEnabled } : {}),
        ...(typeof showInDirectory === "boolean" ? { showInDirectory } : {}),
      },
    });

    if (req.session?.user) {
      req.session.user = applyProfileSettingsSessionUser(req.session.user, updated);
      await saveSession(req);
    }

    res.json({
      ok: true,
      user: buildProfileSettingsUserPayload(updated),
    });
  }),
);

async function telegramAccount(req) {
  const id = getUserSession(req)?.userId;
  if (!id) return null;
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, status: true, telegramChatId: true, telegramNotificationsLinkedAt: true, notificationsEnabled: true },
  });
}

router.post(
  "/telegram/link/start",
  asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const user = await telegramAccount(req);
      if (!assertUserActive(user, res)) return;
      if (user.telegramChatId && user.telegramNotificationsLinkedAt) {
        return res.json({ ok: true, telegramLinked: true, notificationsEnabled: user.notificationsEnabled });
      }
      const url = await createTelegramLink(user.id);
      if (url) return res.json({ ok: true, url });
      res.status(503).json({ error: "Бот временно недоступен. Попробуй позже.", code: "TELEGRAM_BOT_NOT_CONFIGURED" });
    } catch (error) {
      console.error("[telegram] cannot prepare account link", { code: error.code, column: error.column, table: error.table });
      res.status(503).json({ error: "Не удалось подготовить ссылку. Попробуй ещё раз.", code: "TELEGRAM_LINK_UNAVAILABLE" });
    }
  }),
);

router.get(
  "/telegram/link/status",
  asyncHandler(async (req, res) => {
    const user = await telegramAccount(req);
    if (!assertUserActive(user, res)) return;
    const telegramLinked = Boolean(user.telegramChatId && user.telegramNotificationsLinkedAt);
    res.set("Cache-Control", "no-store").json({
      telegramLinked,
      notificationsEnabled: telegramLinked && user.notificationsEnabled,
    });
  }),
);

router.post(
  "/telegram/link/unlink",
  asyncHandler(async (req, res) => {
    const user = await telegramAccount(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    await unlinkTelegram({ userId: user.id });
    res.json({ ok: true, telegramLinked: false, notificationsEnabled: false });
  }),
);

router.patch(
  "/telegram/notifications",
  asyncHandler(async (req, res) => {
    const user = await telegramAccount(req);
    if (!assertUserActive(user, res)) return;

    const { enabled } = req.body || {};
    if (typeof enabled !== "boolean") {
      res.status(400).json({ error: "Укажи, включены ли уведомления" });
      return;
    }
    const updated = await prisma.user.updateMany({
      where: {
        id: user.id, status: "active", telegramChatId: { not: null }, telegramNotificationsLinkedAt: { not: null },
      },
      data: { notificationsEnabled: enabled },
    });
    if (!updated.count) {
      res.status(409).json({ error: "Сначала подключи Telegram" });
      return;
    }
    res.json({ notificationsEnabled: enabled });
  }),
);

router.post(
  "/deactivate",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) {
      return;
    }

    const deadline = new Date(Date.now() + ACCOUNT_REACTIVATION_WINDOW_DAYS * 24 * 60 * 60 * 1000);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          status: "deactivated",
          deactivatedAt: new Date(),
          reactivationDeadlineAt: deadline,
          reactivationOtpCode: null,
          reactivationOtpExpiresAt: null,
          reactivationOtpSentAt: null,
          deletionReminder7SentAt: null,
          deletionReminder1SentAt: null,
          deletedAt: null,
        },
      }),
      prisma.slug.updateMany({
        where: { ownerId: user.id },
        data: { status: "paused" },
      }),
    ]);
    await safeRecalculateScore(user.id);
    await logoutUserSession(req);

    if (user.email) {
      void sendAccountDeactivatedEmail({
        email: user.email,
        firstName: user.firstName,
        restoreUntil: deadline,
      }).catch((error) => {
        console.error("[express-app] failed to send deactivation email", error);
      });
    }

    res.json({ ok: true, restoreUntil: deadline.toISOString(), reactivationWindowDays: ACCOUNT_REACTIVATION_WINDOW_DAYS });
  }),
);

/* ─── Payment Cards (user-facing) ─── */

// The owner edits the point name, address and requisites. The link and visibility stay with staff.
const PAYMENT_CARD_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapOwnPaymentCard(card) {
  return {
    id: card.id,
    publicSlug: card.publicSlug,
    title: card.title,
    address: card.address || "",
    postcode: card.postcode || "",
    methods: normalizePaymentCardMethods(card.methods),
    isPublished: card.isPublished,
    updatedAt: card.updatedAt,
  };
}

async function findOwnPaymentCard(user, rawId) {
  const id = String(rawId || "").trim();
  if (!PAYMENT_CARD_ID_PATTERN.test(id)) return null;
  return prisma.paymentCard.findFirst({ where: { id, ownerId: user.id } });
}

router.get(
  "/payment-cards",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;

    const cards = await prisma.paymentCard.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "asc" },
    });
    res.json({ ok: true, paymentCards: cards.map(mapOwnPaymentCard) });
  }),
);

router.get(
  "/payment-cards/:id",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;

    const card = await findOwnPaymentCard(user, req.params.id);
    if (!card) {
      res.status(404).json({ error: "Payment card not found" });
      return;
    }
    res.json({ ok: true, paymentCard: mapOwnPaymentCard(card) });
  }),
);

router.put(
  "/payment-cards/:id",
  asyncHandler(async (req, res) => {
    const user = await getCurrentUser(req);
    if (!assertUserActive(user, res)) return;
    if (!assertPlanAllowsCard(user, res)) return;

    const card = await findOwnPaymentCard(user, req.params.id);
    if (!card) {
      res.status(404).json({ error: "Payment card not found" });
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = String(body.title || "").trim().slice(0, 140);
    if (!title) {
      res.status(400).json({ error: "Укажите название" });
      return;
    }
    // A missing list must not wipe the saved requisites.
    if (!Array.isArray(body.methods)) {
      res.status(400).json({ error: "Обновите страницу и повторите сохранение" });
      return;
    }

    const updated = await prisma.paymentCard.update({
      where: { id: card.id },
      data: {
        title,
        address: String(body.address || "").trim().slice(0, 1000) || null,
        postcode: String(body.postcode || "").trim().slice(0, 20) || null,
        methods: normalizePaymentCardMethods(body.methods),
      },
    });
    res.json({ ok: true, paymentCard: mapOwnPaymentCard(updated) });
  }),
);

router.get("/wishlist", requireUserApi, asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  res.json({ items: await listWishlistItems(user.id), limit: MAX_WISHLIST_ITEMS });
}));

router.put("/wishlist", requireUserApi, requireSameOrigin, requireCsrfToken, asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length > MAX_WISHLIST_ITEMS) return res.status(400).json({ error: `Не более ${MAX_WISHLIST_ITEMS} хотелок` });
  const items = rawItems.map(normalizeWishlistItem);
  if (items.some((item) => !item)) return res.status(400).json({ error: "Проверь название, цену и ссылку для связи каждой хотелки" });
  await prisma.$transaction(async (tx) => {
    const existingRows = await tx.$queryRawUnsafe("SELECT id FROM profile_wishlist_items WHERE owner_id = $1::uuid FOR UPDATE", user.id);
    const existingIds = new Set(existingRows.map((row) => String(row.id)));
    const retainedIds = new Set();
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const keepId = item.id && existingIds.has(item.id) && !retainedIds.has(item.id) ? item.id : "";
      if (keepId) {
        retainedIds.add(keepId);
        await tx.$executeRawUnsafe("UPDATE profile_wishlist_items SET title = $3, description = $4, price_usd = $5, action_label = $6, contact_platform = $7, contact_username = $8, contact_url = $9, is_fulfilled = $10, fulfilled_by = $11, sort_order = $12, is_visible = $13, updated_at = now() WHERE id = $1::uuid AND owner_id = $2::uuid", keepId, user.id, item.title, item.description, item.priceUsd, item.actionLabel, item.contactPlatform, item.contactUsername, item.contactUrl, item.isFulfilled, item.fulfilledBy, index, item.isVisible);
      } else {
        await tx.$executeRawUnsafe("INSERT INTO profile_wishlist_items (owner_id, title, description, price_usd, action_label, contact_platform, contact_username, contact_url, is_fulfilled, fulfilled_by, sort_order, is_visible) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)", user.id, item.title, item.description, item.priceUsd, item.actionLabel, item.contactPlatform, item.contactUsername, item.contactUrl, item.isFulfilled, item.fulfilledBy, index, item.isVisible);
      }
    }
    const removedIds = [...existingIds].filter((id) => !retainedIds.has(id));
    if (removedIds.length) await tx.$executeRawUnsafe("DELETE FROM profile_wishlist_items WHERE owner_id = $1::uuid AND id = ANY($2::uuid[])", user.id, removedIds);
  });
  res.json({ ok: true, items: await listWishlistItems(user.id), limit: MAX_WISHLIST_ITEMS });
}));

module.exports = {
  profileApiRouter: router,
  __test: {
    saveSession,
  },
};
