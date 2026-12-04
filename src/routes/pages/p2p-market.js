const express = require("express");
const { prisma } = require("../../db/prisma");
const { asyncHandler } = require("../../middleware/async");
const { getAdminSession, getUserSession, requireAdminPage, requireUserPage } = require("../../middleware/auth");
const { requireCsrfToken } = require("../../middleware/csrf");
const { requireSameOrigin } = require("../../middleware/same-origin");
const market = require("../../services/p2p-market");
const { getUsdRate, makeQuote, quoteError } = require("../../services/p2p-quote");

const router = express.Router();
const uzs = new Intl.NumberFormat("ru-RU");
const saleDate = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "Asia/Tashkent" });
const money = (value) => uzs.format(value ?? 0) + " сум";
const account = (user) => user?.login ? "@" + user.login : user?.displayName || user?.firstName || "Участник UNQX";
const status = {
  open: "На продаже",
  sold: "Продан",
  closed: "Снят с продажи",
  requested: "Ждём оператора",
  review: "Проверяем оплату",
  transferred: "Номер передан",
  completed: "Выплата продавцу завершена",
  cancelled: "Отменена",
};
const viewer = (req) => getUserSession(req)?.userId || null;
const dealTone = (state) => ({
  review: "warning", transferred: "success", completed: "success", sold: "success",
  cancelled: "neutral", closed: "neutral",
})[state] || "accent";

function render(res, view, title, data = {}) {
  res.render("public/market", { view, title, money, account, status, dealTone, noindex: view !== "market", ...data });
}

function route(handler) {
  return asyncHandler(async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      if (!(await market.prepareMarket())) throw quoteError("Рынок номеров временно недоступен.", 503);
      await handler(req, res);
    } catch (error) {
      if (!error.p2p && req.path === "/market/sell" && req.method === "POST") {
        // Do not log a database error that may contain data tied to the submitted card.
        console.error("[p2p] publication failed", { code: error.code || "UNKNOWN" });
        return render(res.status(500), "error", "Объявление не опубликовано", { message: "Попробуйте ещё раз позже.", back: "/market/sell" });
      }
      if (!error.p2p) throw error;
      let back = "/market";
      if (req.path.startsWith("/admin/")) back = "/admin/p2p";
      else if (req.path.endsWith("/cancel")) back = req.path.slice(0, -"/cancel".length);
      else if (req.path.endsWith("/checkout") || req.path === "/market/sell") back = req.path;
      else if (req.method === "POST" && req.path.startsWith("/market/listings/")) back = req.path;
      render(res.status(error.status), "error", "Рынок номеров", { message: error.message, back });
    }
  });
}

const userWrite = [requireUserPage, requireSameOrigin, requireCsrfToken];
const adminWrite = [requireAdminPage, requireSameOrigin, requireCsrfToken];

router.get("/market", asyncHandler(async (req, res) => {
  if (!(await market.prepareMarket())) {
    return res.status(503).render("public/error-500", {
      code: 503,
      title: "Рынок номеров временно недоступен",
      message: "Попробуйте открыть P2P ещё раз через несколько секунд.",
      retryHref: "/market",
    });
  }
  const q = String(req.query.q || "").trim().toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 20);
  const sort = req.query.sort === "price" ? "price" : "new";
  const page = Math.min(2000, Math.max(1, Number.parseInt(req.query.page, 10) || 1));
  const { items, more } = await market.listMarket(q, sort, page);
  const pageHref = (n) => "/market?" + new URLSearchParams({ q, sort, page: n });
  render(res, "market", "Рынок номеров UNQX", { items, more, q, sort, page, pageHref });
}));

router.get("/market/history", route(async (req, res) => {
  const page = Math.min(2000, Math.max(1, Number.parseInt(req.query.page, 10) || 1));
  const { items, more } = await market.listSales(page);
  const pageHref = (number) => "/market/history?page=" + number;
  render(res, "history", "История продаж", { items, more, page, pageHref, formatSaleDate: (date) => saleDate.format(date) });
}));

router.get("/market/sell", requireUserPage, route(async (req, res) => {
  const form = await market.sellerForm(viewer(req));
  const selected = form.slugs.some((slug) => slug.fullSlug === req.query.slug) ? req.query.slug : form.slugs[0]?.fullSlug;
  render(res, "sell", "Продать номер", { ...form, selected });
}));

router.post("/market/sell", ...userWrite, route(async (req, res) => {
  await market.publishListing({ userId: viewer(req), rawCode: req.body.code, rawPrice: req.body.price, rawCard: req.body.card });
  res.redirect(303, "/market/deals");
}));

router.get("/market/deals", requireUserPage, route(async (req, res) => {
  const trades = await market.getMyTrades(viewer(req));
  const tab = ["sales", "purchases"].includes(req.query.tab)
    ? req.query.tab
    : trades.listings.length || !trades.purchases.length ? "sales" : "purchases";
  render(res, "trades", "Мои сделки", { ...trades, tab });
}));

router.get("/market/deals/:id", requireUserPage, route(async (req, res) => {
  const deal = await market.getDeal(req.params.id, viewer(req));
  const ownPurchase = deal.buyerId === viewer(req);
  const telegram = ownPurchase && !deal.cancelRequestedBy && ["requested", "review"].includes(deal.state)
    ? market.marketTelegram(deal.id, deal.listing.code)
    : null;
  render(res, "deal", "Сделка " + deal.listing.code, { deal, ownPurchase, telegram });
}));

router.post("/market/deals/:id/cancel", ...userWrite, route(async (req, res) => {
  await market.cancelDealByParticipant(req.params.id, viewer(req));
  res.redirect(303, "/market/deals/" + encodeURIComponent(req.params.id));
}));

router.get("/market/listings/:id", requireUserPage, route(async (req, res) => {
  const listing = await market.getSellerListing(viewer(req), req.params.id);
  render(res, "manage", "Ваше объявление", { listing });
}));

router.post("/market/listings/:id", ...userWrite, route(async (req, res) => {
  const action = req.body.action;
  if (action !== "withdraw" && action !== "update") throw quoteError("Неизвестное действие.");
  try {
    await market.updateListing(viewer(req), req.params.id, action, req.body);
  } catch (error) {
    if (error.p2p) throw error;
    console.error("[p2p] listing update failed", { code: error.code || "UNKNOWN" });
    throw quoteError("Не удалось обновить объявление.", 500);
  }
  res.redirect(303, "/market/deals");
}));

router.get("/market/:code/checkout", requireUserPage, route(async (req, res) => {
  const listing = await market.getListing(req.params.code);
  if (!listing) throw quoteError("Объявление снято с продажи.", 404);
  if (listing.sellerId === viewer(req)) throw quoteError("Вы не можете купить свой номер.");
  const ownDeal = listing.deals.find((deal) => deal.buyerId === viewer(req));
  if (ownDeal) return res.redirect("/market/deals/" + ownDeal.id);
  if (!listing.available) throw quoteError("По номеру уже открыта сделка.", 409);
  const buyer = await prisma.user.findUnique({
    where: { id: viewer(req) }, select: { status: true, login: true, firstName: true, displayName: true },
  });
  if (buyer?.status !== "active") throw quoteError("Войдите в активный аккаунт UNQX.", 403);
  const quote = makeQuote(listing.price, await getUsdRate());
  render(res, "checkout", "Покупка " + listing.code, { listing, buyer, quote });
}));

router.post("/market/:code/checkout", ...userWrite, route(async (req, res) => {
  const listing = await market.getListing(req.params.code);
  if (!listing) throw quoteError("Объявление снято с продажи.", 404);
  const dealId = await market.createDeal({ listingId: listing.id, userId: viewer(req), quotedTotal: req.body.total });
  if (!dealId) throw quoteError("Объявление снято с продажи.", 409);
  res.redirect(303, "/market/deals/" + dealId);
}));

router.get("/market/:code", route(async (req, res) => {
  const code = market.normalizeCode(req.params.code);
  const listing = await market.getListing(code);
  if (!listing) {
    const slug = await prisma.slug.findUnique({ where: { fullSlug: code }, select: { status: true } });
    if (["active", "approved", "private", "paused"].includes(slug?.status)) return res.redirect("/" + encodeURIComponent(code));
    throw quoteError("Объявление не найдено.", 404);
  }
  const own = listing.sellerId === viewer(req);
  const ownDeal = listing.deals.find((deal) => deal.buyerId === viewer(req));
  render(res, "listing", "Номер " + code, { listing, own, ownDeal });
}));

router.get("/admin/p2p", requireAdminPage, route(async (_req, res) => {
  render(res, "admin", "Сделки P2P", { queue: await market.adminQueue() });
}));

router.get("/admin/p2p/:id", requireAdminPage, route(async (req, res) => {
  const deal = await market.getDeal(req.params.id);
  const [sellerContact, queue] = await Promise.all([
    prisma.user.findUnique({ where: { id: deal.listing.sellerId }, select: { email: true } }),
    market.adminQueue(),
  ]);
  render(res, "admin-deal", "Сделки P2P", { deal, sellerContact, queue });
}));

router.post("/admin/p2p/:id/action", ...adminWrite, route(async (req, res) => {
  const admin = getAdminSession(req);
  await market.settleDeal(req.params.id, req.body.action, String(admin.login || admin.id || admin.name || "admin"), req.body);
  res.redirect(303, "/admin/p2p/" + encodeURIComponent(req.params.id));
}));

router.post("/admin/p2p/:id/payout", ...adminWrite, route(async (req, res) => {
  const admin = getAdminSession(req);
  const card = await market.revealPayout(req.params.id, String(admin.login || admin.id || admin.name || "admin"));
  res.set("Cache-Control", "private, no-store");
  res.render("admin/p2p-payout", { card, dealId: req.params.id });
}));

module.exports = { p2pPagesRouter: router };
