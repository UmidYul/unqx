const path = require("node:path");
const { randomUUID } = require("node:crypto");
const express = require("express");
const request = require("supertest");

const describeP2p = process.env.P2P_INTEGRATION_RUN === "1" ? describe : describe.skip;
const testCard = "4242424242424242";
const csrfToken = "c".repeat(64);
const expiry = () => new Date(Date.now() + 86400000);

describeP2p("P2P market lifecycle", () => {
  let market;
  let prisma;
  let app;
  let users;
  let number;
  let secondNumber;
  const date = "04.12.2026";

  beforeAll(async () => {
    process.env.P2P_PAYOUT_KEY = "";
    process.env.SESSION_SECRET = "isolated-p2p-integration-session-secret";
    process.env.P2P_TELEGRAM_USERNAME = "";
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true, json: async () => [{ Ccy: "USD", Rate: "12345.61", Nominal: "1", Date: date }],
    })));
    ({ prisma } = require("../../src/db/prisma"));
    market = require("../../src/services/p2p-market");
    const { p2pPagesRouter } = require("../../src/routes/pages/p2p-market");
    const { publicApiRouter } = require("../../src/routes/api/cards");
    users = await Promise.all(["Seller", "Buyer", "Other"].map(async (firstName, index) => {
      const id = randomUUID();
      const plan = index === 0 ? "premium" : "none";
      await prisma.$executeRaw`
        INSERT INTO users (id, telegram_id, first_name, plan, subscription_expires_at)
        VALUES (${id}::uuid, ${"p2p-" + id}, ${firstName}, ${plan}::"UserPlan", ${index === 0 ? expiry() : null})
      `;
      return { id };
    }));
    const code = Math.floor(Math.random() * 999).toString().padStart(3, "0");
    number = await prisma.slug.create({ data: {
      fullSlug: "ZPX" + code, letters: "ZPX", digits: code, status: "active", ownerId: users[0].id, isPrimary: true,
    } });
    secondNumber = { fullSlug: "ZPY" + code, letters: "ZPY", digits: code };
    app = express();
    app.set("views", path.join(__dirname, "../../src/views"));
    app.set("view engine", "ejs");
    app.use(express.urlencoded({ extended: false }));
    app.use((req, res, next) => {
      const user = users[Number(req.get("x-test-user") ?? NaN)];
      const role = req.get("x-test-admin");
      req.session = { csrfToken };
      if (user) req.session.user = { userId: user.id };
      if (role) req.session.admin = { role, login: "operator" };
      res.locals.csrfToken = csrfToken;
      next();
    });
    app.use("/api/cards", publicApiRouter);
    app.use(p2pPagesRouter);
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    if (!prisma) return;
    const codes = [number?.fullSlug, secondNumber?.fullSlug].filter(Boolean);
    const ids = (users || []).map((user) => user.id);
    const deals = await prisma.p2pDeal.findMany({ where: { buyerId: { in: ids } } });
    const archived = deals.map((deal) => deal.analyticsArchiveKey).filter(Boolean);
    await prisma.analyticsView.deleteMany({ where: { slug: { in: [...codes, ...archived] } } });
    await prisma.p2pDeal.deleteMany({ where: { buyerId: { in: ids } } });
    await prisma.p2pListing.deleteMany({ where: { sellerId: { in: ids } } });
    await prisma.slug.deleteMany({ where: { fullSlug: { in: codes }, ownerId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  test("sells through Telegram, protects payout data and transfers the number exactly once", async () => {
    const [seller, buyer, other] = users;
    const code = number.fullSlug;
    const total = "1498456";
    const price = "1250000";
    const ownerSale = request(app).post("/market/sell").set("x-test-user", "0").type("form");
    await ownerSale.send({ _csrf: csrfToken, code, price, card: testCard }).expect(303).expect("Location", "/market/deals");

    const before = await prisma.user.findUnique({ where: { id: seller.id } });
    expect(before.freeProfileCode).toMatch(/^\d{12}$/);
    const listing = await market.getListing(code);
    expect(listing).toMatchObject({ price: 1250000n, available: true });
    const lookup = "/api/cards/search?view=profile&q=" + code;
    await request(app).get(lookup).expect(200, {
      items: [{ slug: code, name: "На рынке P2P" }], available: false,
    });
    await request(app).get("/api/cards/search?view=profile&q=" + before.freeProfileCode).expect(200, {
      items: [{ slug: before.freeProfileCode, name: "Seller" }],
    });
    const manageUrl = "/market/listings/" + listing.id;
    const sellerListing = await request(app).get(manageUrl).set("x-test-user", "0").expect(200);
    expect(sellerListing.text).toContain("•••• 4242");
    expect(sellerListing.text).not.toContain(testCard);
    await request(app).get(manageUrl).set("x-test-user", "1").expect(404);
    await request(app).post(manageUrl).set("x-test-user", "0").type("form")
      .send({ _csrf: csrfToken, action: "update", price }).expect(303).expect("Location", "/market/deals");
    expect(await prisma.slug.findUnique({ where: { id: number.id } })).toMatchObject({ status: "resale", isPrimary: false });
    const listingPage = await request(app).get("/market/" + code).expect(200);
    expect(listingPage.text).not.toContain(testCard);
    const marketPage = await request(app).get("/market").expect(200);
    expect(marketPage.text).toContain(code);
    expect(marketPage.text).not.toContain("/js/site-loader.js");
    expect(marketPage.text).toContain('href="/market/history"');
    expect((await request(app).get("/market/history").expect(200)).text).not.toContain(code);
    await request(app).get("/market/sell").set("x-test-user", "1").expect(200, /Для продажи нужен Premium/);

    const checkoutUrl = "/market/" + code + "/checkout";
    const checkout = await request(app).get(checkoutUrl).set("x-test-user", "1").expect(200);
    expect(checkout.text).toContain('name="total" value="' + total + '"');
    expect(checkout.text).toMatch(/1\s498\s456 сум/);
    await request(app).post(checkoutUrl).set("x-test-user", "1").type("form")
      .send({ _csrf: csrfToken, total: "10" }).expect(409);
    const reserve = () => market.createDeal({ userId: buyer.id, listingId: listing.id, quotedTotal: total });
    const cancel = (id, user, token = csrfToken) => request(app).post("/market/deals/" + id + "/cancel")
      .set("x-test-user", user).type("form").send({ _csrf: token });
    for (const [user, note] of [["1", "Отменено покупателем"], ["0", "Отменено продавцом"]]) {
      const id = await reserve();
      await cancel(id, "2").expect(404);
      await cancel(id, user, "wrong-token").expect(403);
      await cancel(id, user).expect(303).expect("Location", "/market/deals/" + id);
      expect(await market.getDeal(id)).toMatchObject({ state: "cancelled", cancelledNote: note });
      const cancelled = await request(app).get("/market/deals/" + id).set("x-test-user", "0").expect(200);
      expect(cancelled.text).not.toContain("на карту ••••");
      expect((await request(app).get("/market").expect(200)).text).toContain(code);
    }

    const reviewId = await reserve();
    await market.settleDeal(reviewId, "review", "operator");
    await cancel(reviewId, "0").expect(303);
    expect(await market.getDeal(reviewId)).toMatchObject({ state: "review", cancelRequestedBy: "seller" });
    expect((await market.getListing(code)).available).toBe(false);
    await expect(market.settleDeal(reviewId, "cancel", "operator")).rejects.toMatchObject({ status: 400 });
    await market.settleDeal(reviewId, "cancel", "operator", { safeToCancel: "yes" });
    expect((await market.getListing(code)).available).toBe(true);
    expect((await request(app).get("/market/history").expect(200)).text).not.toContain(code);

    const attempts = await Promise.allSettled([buyer, other].map((user) =>
      market.createDeal({ userId: user.id, listingId: listing.id, quotedTotal: total })));
    const winners = attempts.filter((attempt) => attempt.status === "fulfilled");
    expect(winners).toHaveLength(1);
    expect(attempts.find((attempt) => attempt.status === "rejected").reason.status).toBe(409);
    const deal = await market.getDeal(winners[0].value);
    const winner = deal.buyerId === buyer.id ? "1" : "2";
    const loser = winner === "1" ? "2" : "1";
    const publicDealUrl = "/market/deals/" + deal.id;
    const adminDealUrl = "/admin/p2p/" + deal.id;
    await request(app).get(publicDealUrl).set("x-test-user", loser).expect(404);
    const buyerDeal = await request(app).get(publicDealUrl).set("x-test-user", winner).expect(200);
    expect(buyerDeal.text).toContain("https://t.me/unqx_uz?text=");
    expect(buyerDeal.text).toContain("Отменить сделку");
    expect(buyerDeal.text).not.toContain(testCard);
    expect((await request(app).get("/market/deals").set("x-test-user", "0").expect(200)).text).toContain(before.freeProfileCode);
    const purchases = await request(app).get("/market/deals?tab=purchases").set("x-test-user", winner).expect(200);
    expect(purchases.text).toContain('href="/market/deals?tab=purchases" aria-current="page"');
    expect(purchases.text).toContain('href="' + publicDealUrl + '"');

    const payout = (role) => request(app).post(adminDealUrl + "/payout").set("x-test-admin", role).type("form").send({ _csrf: csrfToken });
    const operate = (action, values = {}) => request(app).post(adminDealUrl + "/action")
      .set("x-test-admin", "admin").type("form").send({ _csrf: csrfToken, action, ...values });
    await request(app).get(adminDealUrl).set("x-test-admin", "admin").expect(200);
    await payout("admin").expect(409);
    await operate("review").expect(303);
    await cancel(deal.id, winner).expect(303);
    const awaitingCancel = await request(app).get(publicDealUrl).set("x-test-user", winner).expect(200);
    expect(awaitingCancel.text).toContain("Запрос на отмену отправлен");
    expect(awaitingCancel.text).not.toContain("https://t.me/unqx_uz?text=");
    await prisma.user.update({ where: { id: seller.id }, data: { subscriptionExpiresAt: new Date(0) } });
    expect((await market.getListing(code)).available).toBe(false);
    await operate("transfer", { amount: "100", reference: "test-payment-" + deal.id }).expect(400);
    await prisma.analyticsView.create({ data: { slug: code, sessionId: "previous-owner" } });
    await operate("transfer", { amount: total, reference: "test-payment-" + deal.id }).expect(303);
    await cancel(deal.id, winner).expect(409);
    await cancel(deal.id, "0").expect(409);
    await operate("cancel", { safeToCancel: "yes" }).expect(409);
    const history = await request(app).get("/market/history").expect(200);
    expect(history.text).toContain(code);
    expect(history.text).toMatch(/1\s250\s000 сум/);
    expect(history.text).toContain("<time datetime=");
    expect(history.text).not.toContain(deal.buyerId);
    expect(history.text).not.toContain(testCard);
    expect(await prisma.slug.findUnique({ where: { id: number.id } })).toMatchObject({ ownerId: deal.buyerId, status: "active", isPrimary: true });
    await request(app).get(lookup).expect(200, {
      items: [{ slug: code, name: winner === "1" ? "Buyer" : "Other" }], available: false,
    });
    await request(app).get("/market/" + code).expect(302).expect("Location", "/" + code);
    expect(await prisma.analyticsView.count({ where: { slug: code } })).toBe(0);
    await payout("manager").expect(302).expect("Location", "/admin/login");
    await payout("admin").expect(200).expect("Cache-Control", "private, no-store").expect(/4242 4242 4242 4242/);
    await operate("complete", { reference: "test-payout-" + deal.id }).expect(303);
    await payout("admin").expect(409);
    expect(await prisma.p2pListing.findUnique({ where: { id: listing.id } })).toMatchObject({ payoutCipher: null, state: "sold" });

    await prisma.user.update({ where: { id: seller.id }, data: { subscriptionExpiresAt: expiry() } });
    const another = await prisma.slug.create({ data: { ...secondNumber, status: "active", ownerId: seller.id, isPrimary: true } });
    const expiredListing = await market.publishListing({ userId: seller.id, rawCode: another.fullSlug, rawPrice: price, rawCard: testCard });
    await prisma.user.update({ where: { id: seller.id }, data: { subscriptionExpiresAt: new Date(0) } });
    await market.reconcileMarket();
    expect(await market.getListing(another.fullSlug)).toBeNull();
    expect(await prisma.slug.findUnique({ where: { id: another.id } })).toMatchObject({ ownerId: seller.id, status: "active", isPrimary: true });
    expect(await prisma.p2pListing.findUnique({ where: { id: expiredListing.id } })).toMatchObject({ payoutCipher: null, state: "closed" });
  }, 20000);
});
