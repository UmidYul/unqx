const { randomBytes, randomUUID } = require("node:crypto");
const { Prisma, SlugStatus } = require("@prisma/client");
const { env } = require("../config/env");
const { prisma } = require("../db/prisma");
const { getSubscriptionSnapshot } = require("./subscription");
const {
  PUBLIC_HANDLE_SLUG_STATUSES, ensureFreeProfileForUser, ensureProfileCardExists, getActivePublicHandle,
} = require("./public-handle");
const { normalizeAssignableSlug, isReservedSlugPath } = require("./slug");
const { getUsdRate, makeQuote, parsePrice, quoteError } = require("./p2p-quote");
const { derivePayoutKey, normalizePayoutCard, encryptPayoutCard, decryptPayoutCard } = require("./p2p-payout");
const { prepareP2pStorage } = require("./p2p-storage");

const PENDING = ["requested", "review"];
const BOOKING_MS = 30 * 60 * 1000;
const HOLDING_STATUSES = [...PUBLIC_HANDLE_SLUG_STATUSES, "resale"];
const ACCOUNT = {
  id: true, status: true, login: true, firstName: true, displayName: true, telegramUsername: true,
  plan: true, planPurchasedAt: true, subscriptionStartedAt: true, subscriptionExpiresAt: true,
  freeProfileCode: true, freeProfileStatus: true, freeProfileDisabledAt: true,
};
const LISTING = {
  id: true, slugId: true, code: true, sellerId: true, price: true, state: true, payoutLast4: true,
  previousStatus: true, wasPrimary: true, closedReason: true, createdAt: true,
};
const OPTIONS = { isolationLevel: "Serializable", timeout: 10000 };
const sitePayoutKey = derivePayoutKey(env.SESSION_SECRET);
const payoutKey = env.P2P_PAYOUT_KEY || sitePayoutKey;
let storageReady = false;
let preparingStorage;
let retryStorageAt = 0;

function isMarketConfigured() {
  return Boolean(
    payoutKey && env.P2P_TELEGRAM_USERNAME && prisma.p2pListing && prisma.p2pDeal &&
    SlugStatus?.resale && Prisma.P2pDealScalarFieldEnum?.cancelRequestedBy && Prisma.P2pDealScalarFieldEnum?.soldAt,
  );
}

function isMarketReady() {
  return storageReady;
}

async function prepareMarket() {
  if (storageReady) return true;
  if (!isMarketConfigured() || Date.now() < retryStorageAt) return false;
  if (!preparingStorage) {
    preparingStorage = prepareP2pStorage().then(() => {
      storageReady = true;
      return true;
    }).catch((error) => {
      console.error("[p2p] market storage unavailable", { code: error.code || error.message });
      retryStorageAt = Date.now() + 15_000;
      return false;
    }).finally(() => {
      preparingStorage = null;
    });
  }
  return preparingStorage;
}

function hasSellerPremium(user, now) {
  return user?.status === "active" && getSubscriptionSnapshot(user, { now }).isActive;
}

function marketTelegram(dealId, code) {
  const name = env.P2P_TELEGRAM_USERNAME.replace(/^@/, "");
  const url = new URL("https://t.me/" + name);
  url.searchParams.set("text", "Здравствуйте! Покупка UNQ " + code + ". Заявка P2P " + dealId);
  return url.toString();
}

function normalizeCode(value) {
  const input = String(value || "").trim().toUpperCase();
  const code = normalizeAssignableSlug(input);
  if (!code || code !== input || isReservedSlugPath(code)) throw quoteError("Номер не найден.", 404);
  return code;
}

function safeId(id) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ""))) {
    throw quoteError("Сделка не найдена.", 404);
  }
  return id;
}

async function runTransaction(work) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, OPTIONS);
    } catch (error) {
      const retryable = error.code === "P2034" || ["40001", "40P01"].includes(error.meta?.code);
      if (retryable && attempt < 2) continue;
      if (error.code === "P2002" || retryable) {
        throw quoteError("Данные сделки изменились или указанная операция уже зарегистрирована. Обновите страницу.", 409);
      }
      throw error;
    }
  }
}

async function lockAccounts(tx, ids) {
  const unique = [...new Set(ids)].sort();
  for (const id of unique) await tx.$queryRaw`SELECT id FROM users WHERE id = ${id}::uuid FOR UPDATE`;
}

function readAccount(id, db = prisma) {
  return db.user.findUnique({ where: { id }, select: ACCOUNT });
}

async function requireActiveAccount(db, id) {
  const user = await readAccount(id, db);
  if (user?.status !== "active") throw quoteError("Войдите в активный аккаунт UNQX.", 403);
  return user;
}

async function lockListing(tx, id) {
  const listingId = safeId(id);
  await tx.$queryRaw`SELECT id FROM p2p_listings WHERE id = ${listingId}::uuid FOR UPDATE`;
  const listing = await tx.p2pListing.findUnique({ where: { id: listingId }, select: LISTING });
  if (!listing) throw quoteError("Объявление не найдено.", 404);
  return listing;
}

function findPending(tx, listingId) {
  return tx.p2pDeal.findFirst({ where: { listingId, state: { in: PENDING } } });
}

function findOwnerSlugs(db, ownerId) {
  return db.slug.findMany({
    where: { ownerId, status: { in: PUBLIC_HANDLE_SLUG_STATUSES } },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    select: { id: true, fullSlug: true, status: true, isPrimary: true },
  });
}

async function sellerForm(userId) {
  const user = await requireActiveAccount(prisma, userId);
  return { user, premium: hasSellerPremium(user), slugs: await findOwnerSlugs(prisma, userId) };
}

async function publishListing({ userId, rawCode, rawPrice, rawCard }) {
  if (!(await prepareMarket())) throw quoteError("Публикация пока недоступна.", 503);
  const code = normalizeCode(rawCode);
  const price = parsePrice(rawPrice);
  const card = normalizePayoutCard(rawCard);
  const id = randomUUID();
  const payoutCipher = encryptPayoutCard(card, id, payoutKey);

  return runTransaction(async (tx) => {
    await lockAccounts(tx, [userId]);
    const seller = await requireActiveAccount(tx, userId);
    if (!hasSellerPremium(seller)) throw quoteError("Для продажи нужен активный Premium.", 403);
    const slugs = await findOwnerSlugs(tx, userId);
    const selected = slugs.find((slug) => slug.fullSlug === code);
    if (!selected) throw quoteError("Этот номер нельзя выставить на продажу.", 409);
    const remaining = slugs.filter((slug) => slug.id !== selected.id);
    await tx.slug.update({
      where: { id: selected.id },
      data: { status: "resale", isPrimary: false, onSale: false, salePrice: null },
    });
    const replacement = remaining.find((slug) => slug.isPrimary) || remaining[0];
    if (replacement && !replacement.isPrimary) {
      await tx.slug.update({ where: { id: replacement.id }, data: { isPrimary: true } });
    }
    if (!replacement) await ensureFreeProfileForUser({ tx, user: seller });
    return tx.p2pListing.create({
      data: {
        id, slugId: selected.id, code, sellerId: userId, price,
        previousStatus: selected.status, wasPrimary: selected.isPrimary,
        payoutCipher, payoutLast4: card.slice(-4),
      },
      select: LISTING,
    });
  });
}

async function restoreListing(tx, listing, reason) {
  await tx.p2pListing.update({
    where: { id: listing.id }, data: { state: "closed", closedReason: reason, payoutCipher: null },
  });
  const slug = await tx.slug.findUnique({ where: { id: listing.slugId }, select: { ownerId: true, status: true } });
  if (slug?.status !== "resale" || slug.ownerId !== listing.sellerId) return;
  const primary = await tx.slug.findFirst({
    where: { ownerId: listing.sellerId, isPrimary: true, status: { in: PUBLIC_HANDLE_SLUG_STATUSES } },
    select: { id: true },
  });
  await tx.slug.update({
    where: { id: listing.slugId },
    data: { status: listing.previousStatus, isPrimary: !primary && listing.wasPrimary },
  });
}

async function reconcileLocked(tx, listing, seller, now = new Date()) {
  let deal = await findPending(tx, listing.id);
  const premium = hasSellerPremium(seller, now);
  if (deal?.state === "requested" && (!premium || deal.expiresAt <= now)) {
    await tx.p2pDeal.update({
      where: { id: deal.id }, data: { state: "cancelled", cancelledNote: premium ? "Срок заявки истёк" : "Premium продавца закончился" },
    });
    deal = null;
  }
  if (!premium && deal?.state !== "review" && listing.state === "open") {
    await restoreListing(tx, listing, "premium");
    return { closed: true, deal: null };
  }
  return { closed: listing.state !== "open", deal };
}

async function reconcileListing(id) {
  return runTransaction(async (tx) => {
    const listing = await lockListing(tx, id);
    if (listing.state !== "open") return;
    await lockAccounts(tx, [listing.sellerId]);
    await reconcileLocked(tx, listing, await readAccount(listing.sellerId, tx));
  });
}

async function reconcileMarket() {
  if (!(await prepareMarket())) return;
  const rows = await prisma.$queryRaw`
    SELECT candidate.id
    FROM p2p_listings candidate
    JOIN users seller ON seller.id = candidate.seller_id
    WHERE candidate.state = 'open'
      AND NOT EXISTS (SELECT 1 FROM p2p_deals d WHERE d.listing_id = candidate.id AND d.state = 'review')
      AND (
        seller.status::text <> 'active' OR seller.plan::text NOT IN ('premium','basic')
        OR COALESCE(seller.subscription_expires_at,
            COALESCE(seller.subscription_started_at, seller.plan_purchased_at) + interval '30 days') <= now()
        OR EXISTS (SELECT 1 FROM p2p_deals d WHERE d.listing_id = candidate.id AND d.state = 'requested' AND d.expires_at <= now())
      )
    ORDER BY candidate.updated_at LIMIT 50
  `;
  for (const { id } of rows) await reconcileListing(id);
}

const PUBLIC_SELECT = {
  id: true, code: true, sellerId: true, price: true, createdAt: true,
  seller: { select: ACCOUNT },
  deals: { where: { state: { in: PENDING } }, select: { id: true, buyerId: true, state: true, expiresAt: true } },
};

async function getListing(code) {
  const normalized = normalizeCode(code);
  let listing = await prisma.p2pListing.findFirst({
    where: { code: normalized, state: "open" }, select: PUBLIC_SELECT,
  });
  if (listing && (!hasSellerPremium(listing.seller) || listing.deals.some((deal) => deal.state === "requested" && deal.expiresAt <= new Date()))) {
    await reconcileListing(listing.id);
    listing = await prisma.p2pListing.findFirst({ where: { code: normalized, state: "open" }, select: PUBLIC_SELECT });
  }
  return listing && { ...listing, available: hasSellerPremium(listing.seller) && !listing.deals.length };
}

async function listMarket(query, sort, page) {
  const size = 24;
  const entries = await prisma.p2pListing.findMany({
    where: {
      state: "open",
      ...(query ? { code: { contains: query } } : {}),
      seller: { status: "active", plan: { in: ["premium", "basic"] }, OR: [
        { subscriptionExpiresAt: null }, { subscriptionExpiresAt: { gt: new Date() } },
      ] },
      deals: { none: { state: { in: PENDING } } },
    },
    select: PUBLIC_SELECT,
    orderBy: [...(sort === "price" ? [{ price: "asc" }] : []), { createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * size, take: size + 1,
  });
  return { items: entries.slice(0, size).filter((row) => hasSellerPremium(row.seller)), more: entries.length > size };
}

async function listSales(page) {
  const size = 24;
  const entries = await prisma.p2pDeal.findMany({
    where: { state: { in: ["transferred", "completed"] }, paymentRef: { not: null } },
    select: { id: true, price: true, soldAt: true, listing: { select: { code: true } } },
    orderBy: [{ soldAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * size,
    take: size + 1,
  });
  return { items: entries.slice(0, size), more: entries.length > size };
}

async function updateListing(userId, id, action, values = {}) {
  return runTransaction(async (tx) => {
    const listing = await lockListing(tx, id);
    if (listing.sellerId !== userId) throw quoteError("Объявление не найдено.", 404);
    if (listing.state !== "open") return;
    await lockAccounts(tx, [userId]);
    const user = await requireActiveAccount(tx, userId);
    const { closed, deal } = await reconcileLocked(tx, listing, user);
    if (closed) return;
    if (deal) throw quoteError("Объявление нельзя изменить, пока по номеру открыта сделка.", 409);
    if (action === "withdraw") {
      await restoreListing(tx, listing, "withdrawn");
      return;
    }
    const price = parsePrice(values.price);
    const payout = values.card ? normalizePayoutCard(values.card) : "";
    await tx.p2pListing.update({
      where: { id }, data: {
        price,
        ...(payout ? { payoutCipher: encryptPayoutCard(payout, id, payoutKey), payoutLast4: payout.slice(-4) } : {}),
      },
    });
  });
}

async function requireRoom(tx, userId) {
  const count = await tx.slug.count({ where: { ownerId: userId, status: { in: HOLDING_STATUSES } } });
  if (count >= 3) throw quoteError("На аккаунте уже три UNQ. Освободите место для номера.", 409);
  return count;
}

async function archiveSellerAnalytics(tx, code) {
  const archiveKey = "~" + randomBytes(14).toString("base64url");
  await tx.analyticsView.updateMany({ where: { slug: code }, data: { slug: archiveKey } });
  await tx.analyticsClick.updateMany({ where: { slug: code }, data: { slug: archiveKey } });
  await tx.$executeRaw`UPDATE tap_events SET owner_slug = ${archiveKey} WHERE owner_slug = ${code}`;
  return archiveKey;
}

async function createDeal({ userId, listingId, quotedTotal }) {
  const rate = await getUsdRate();
  return runTransaction(async (tx) => {
    const listing = await lockListing(tx, listingId);
    if (listing.sellerId === userId) throw quoteError("Вы не можете купить свой номер.");
    await lockAccounts(tx, [userId, listing.sellerId]);
    await requireActiveAccount(tx, userId);
    const { closed, deal } = await reconcileLocked(tx, listing, await readAccount(listing.sellerId, tx));
    if (closed) return null;
    if (deal?.buyerId === userId) return deal.id;
    if (deal) throw quoteError("По этому номеру уже открыта сделка.", 409);
    await requireRoom(tx, userId);
    const quote = makeQuote(listing.price, rate);
    if (String(quotedTotal) !== String(quote.total)) {
      throw quoteError("Цена или курс изменились. Проверьте новый итог перед оформлением.", 409);
    }
    const created = await tx.p2pDeal.create({
      data: { ...quote, listingId, buyerId: userId, expiresAt: new Date(Date.now() + BOOKING_MS) },
      select: { id: true },
    });
    return created.id;
  });
}

const DEAL_LISTING = {
  ...LISTING, seller: { select: ACCOUNT },
};
const DEAL_PROFILE = { listing: { select: DEAL_LISTING }, buyer: { select: ACCOUNT } };
const SELLER_LISTING = {
  ...LISTING,
  deals: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, state: true, cancelRequestedBy: true } },
};

async function getSellerListing(userId, id) {
  await requireActiveAccount(prisma, userId);
  const where = { id: safeId(id), sellerId: userId };
  const listing = await prisma.p2pListing.findFirst({ where, select: SELLER_LISTING });
  if (!listing) throw quoteError("Объявление не найдено.", 404);
  if (listing.state !== "open") return listing;
  await reconcileListing(listing.id);
  return prisma.p2pListing.findFirstOrThrow({ where, select: SELLER_LISTING });
}

async function getMyTrades(userId) {
  await requireActiveAccount(prisma, userId);
  const open = await prisma.p2pListing.findMany({
    where: { sellerId: userId, state: "open" }, select: { id: true },
  });
  for (const { id } of open) await reconcileListing(id);
  const [listings, purchases, user, slugs] = await Promise.all([
    prisma.p2pListing.findMany({
      where: { sellerId: userId }, orderBy: { createdAt: "desc" }, take: 100,
      select: SELLER_LISTING,
    }),
    prisma.p2pDeal.findMany({ where: { buyerId: userId }, include: DEAL_PROFILE, orderBy: { createdAt: "desc" }, take: 100 }),
    readAccount(userId),
    findOwnerSlugs(prisma, userId),
  ]);
  return { listings, purchases, premium: hasSellerPremium(user), handle: getActivePublicHandle({ ...user, slugs }) };
}

async function getDeal(id, userId = null) {
  const record = await prisma.p2pDeal.findUnique({ where: { id: safeId(id) }, include: DEAL_PROFILE });
  if (!record || (userId && userId !== record.buyerId && userId !== record.listing.sellerId)) throw quoteError("Сделка не найдена.", 404);
  if (record.state === "requested" && (record.expiresAt <= new Date() || !hasSellerPremium(record.listing.seller))) {
    await reconcileListing(record.listingId);
    return prisma.p2pDeal.findUnique({ where: { id }, include: DEAL_PROFILE });
  }
  return record;
}

function adminQueue() {
  return prisma.p2pDeal.findMany({
    where: { state: { in: ["requested", "review", "transferred"] } },
    orderBy: { createdAt: "asc" },
    include: DEAL_PROFILE, take: 100,
  });
}

function operationRef(value) {
  const ref = String(value || "").trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9 ._:/-]{2,79}$/.test(ref)) throw quoteError("Укажите корректный номер операции.");
  return ref;
}

async function withLockedDeal(id, work) {
  const dealId = safeId(id);
  return runTransaction(async (tx) => {
    const original = await tx.p2pDeal.findUnique({
      where: { id: dealId }, select: { listingId: true, buyerId: true },
    });
    if (!original) throw quoteError("Сделка не найдена.", 404);
    const listing = await lockListing(tx, original.listingId);
    await lockAccounts(tx, [listing.sellerId, original.buyerId]);
    const deal = await tx.p2pDeal.findUnique({ where: { id: dealId } });
    return work(tx, deal, listing);
  });
}

async function cancelUnpaidDeal(tx, deal, listing, seller, note, now) {
  await tx.p2pDeal.update({
    where: { id: deal.id },
    data: { state: "cancelled", cancelledNote: note, cancelRequestedBy: null },
  });
  if (!hasSellerPremium(seller, now)) await restoreListing(tx, listing, "premium");
  return "cancelled";
}

async function cancelDealByParticipant(id, userId) {
  return withLockedDeal(id, async (tx, deal, listing) => {
    const role = deal.buyerId === userId ? "buyer" : listing.sellerId === userId ? "seller" : null;
    if (!role) throw quoteError("Сделка не найдена.", 404);
    if (deal.state === "cancelled") return "cancelled";
    if (deal.paymentRef || !PENDING.includes(deal.state)) {
      throw quoteError("После подтверждения оплаты сделку отменить нельзя.", 409);
    }
    if (deal.state === "review") {
      if (!deal.cancelRequestedBy) {
        await tx.p2pDeal.update({ where: { id: deal.id }, data: { cancelRequestedBy: role } });
      }
      return "cancel-requested";
    }
    const seller = await readAccount(listing.sellerId, tx);
    const note = role === "buyer" ? "Отменено покупателем" : "Отменено продавцом";
    return cancelUnpaidDeal(tx, deal, listing, seller, note, new Date());
  });
}

async function settleDeal(id, action, actor, values = {}) {
  return withLockedDeal(id, async (tx, deal, listing) => {
    const seller = await readAccount(listing.sellerId, tx);
    const now = new Date();
    if (action === "review" && deal.state === "requested") {
      const reconciled = await reconcileLocked(tx, listing, seller, now);
      if (reconciled.deal?.id !== deal.id || reconciled.closed) return "expired";
      await requireActiveAccount(tx, deal.buyerId);
      await requireRoom(tx, deal.buyerId);
      await tx.p2pDeal.update({ where: { id }, data: { state: "review", reviewedBy: actor } });
      return "review";
    }
    if (action === "transfer" && deal.state === "review" && listing.state === "open") {
      const paymentRef = operationRef(values.reference);
      if (String(values.amount || "").trim().replace(/\s/g, "") !== String(deal.total)) {
        throw quoteError("Полученная сумма должна совпадать с итогом заявки.");
      }
      const buyer = await requireActiveAccount(tx, deal.buyerId);
      const count = await requireRoom(tx, buyer.id);
      const slug = await tx.slug.findUnique({ where: { id: listing.slugId }, select: { status: true, ownerId: true } });
      if (slug?.status !== "resale" || slug.ownerId !== listing.sellerId) throw quoteError("Номер недоступен для переноса.", 409);
      await ensureProfileCardExists({ tx, user: buyer });
      const analyticsArchiveKey = await archiveSellerAnalytics(tx, listing.code);
      await tx.p2pListing.update({ where: { id: listing.id }, data: { state: "sold" } });
      await tx.slug.update({
        where: { id: listing.slugId },
        data: {
          ownerId: buyer.id, status: "active", isPrimary: count === 0, pauseMessage: null,
          onSale: false, salePrice: null, approvedAt: now, activatedAt: now, pendingExpiresAt: null,
          analyticsViewsCount: 0,
        },
      });
      await tx.p2pDeal.update({
        where: { id },
        data: {
          state: "transferred", paymentRef, transferredBy: actor, analyticsArchiveKey,
          soldAt: now, cancelRequestedBy: null,
        },
      });
      return "transferred";
    }
    if (action === "complete" && deal.state === "transferred") {
      const payoutRef = operationRef(values.reference);
      await tx.p2pListing.update({ where: { id: listing.id }, data: { payoutCipher: null } });
      await tx.p2pDeal.update({ where: { id }, data: { state: "completed", payoutRef, completedBy: actor } });
      return "completed";
    }
    if (action === "cancel" && !deal.paymentRef && PENDING.includes(deal.state)) {
      if (values.safeToCancel !== "yes") throw quoteError("Подтвердите, что деньги не получены или уже возвращены.");
      return cancelUnpaidDeal(tx, deal, listing, seller, "Отменено оператором: " + actor, now);
    }
    throw quoteError("Это действие уже выполнено или недоступно для текущего статуса.", 409);
  });
}

async function revealPayout(id, actor) {
  return runTransaction(async (tx) => {
    const deal = await tx.p2pDeal.findUnique({ where: { id: safeId(id) }, select: { listingId: true } });
    if (!deal) throw quoteError("Сделка не найдена.", 404);
    await lockListing(tx, deal.listingId);
    const current = await tx.p2pDeal.findUnique({ where: { id }, select: {
      state: true, listing: { select: { id: true, payoutCipher: true } },
    } });
    if (current.state !== "transferred" || !current.listing.payoutCipher) throw quoteError("Реквизиты недоступны.", 409);
    let card;
    try {
      card = decryptPayoutCard(current.listing.payoutCipher, current.listing.id, payoutKey);
    } catch (error) {
      if (!sitePayoutKey || sitePayoutKey === payoutKey) throw error;
      card = decryptPayoutCard(current.listing.payoutCipher, current.listing.id, sitePayoutKey);
    }
    await tx.p2pDeal.update({ where: { id }, data: { payoutAccessedBy: actor, payoutAccessedAt: new Date() } });
    return card;
  });
}

module.exports = {
  isMarketReady, prepareMarket, marketTelegram, normalizeCode, hasSellerPremium, sellerForm, publishListing,
  reconcileMarket, reconcileListing, getListing, listMarket, listSales, updateListing, createDeal, getMyTrades, getSellerListing,
  getDeal, cancelDealByParticipant, adminQueue, settleDeal, revealPayout,
};
