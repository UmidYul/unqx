const { randomUUID } = require("node:crypto");
const express = require("express");
const request = require("supertest");

// Only run against a disposable, migrated database with no order operator.
const suite = process.env.TELEGRAM_ORDERS_INTEGRATION_RUN === "1" ? describe : describe.skip;
suite("order decisions from a paired Telegram chat", () => {
  const app = express();
  const calls = [];
  const owner = randomUUID();
  const csrfToken = "s".repeat(40);
  const secret = "test_telegram_webhook";
  const chatId = 747474;
  const digits = String(Math.floor(Math.random() * 900 + 100));
  let prisma, operator, origin, started = false;
  const send = (path, data, role = "admin") => request(app).post(path).set("Origin", origin)
    .set("X-CSRF-Token", csrfToken).set("x-test-role", role).send(data);
  const webhook = (data) => request(app).post("/api/telegram/webhook")
    .set("X-Telegram-Bot-Api-Secret-Token", secret).send(data).expect(200);
  const decide = (id, action, from = chatId) => webhook({ callback_query: {
    id: randomUUID(), from: { id: from }, message: { chat: { type: "private", id: chatId }, message_id: 3 },
    data: "ord:" + action + ":" + id,
  } });
  const lastOrder = () => calls.filter(c => c.method === "sendMessage" && c.body.reply_markup?.inline_keyboard[0][0].callback_data).at(-1).body;
  const getStatus = async id => (await prisma.slugRequest.findUnique({ where: { id } })).status;

  beforeAll(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123456:mock_token_for_telegram_order_testing");
    vi.stubEnv("TELEGRAM_CHAT_ID", "999999");
    vi.stubEnv("TELEGRAM_BOT_USERNAME", "unqx_bot");
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", secret);
    vi.stubGlobal("fetch", vi.fn(async (url, options) => {
      calls.push({ method: String(url).split("/").pop(), body: JSON.parse(options.body) });
      return { ok: true, json: async () => ({ ok: true }) };
    }));
    ({ prisma } = require("../../src/db/prisma"));
    origin = require("../../src/config/env").env.APP_URL;
    operator = require("../../src/services/telegram-order-operator");
    expect(await prisma.$queryRaw`SELECT 1 FROM telegram_order_operator`).toHaveLength(0);
    started = true;
    await prisma.user.create({ data: { id: owner, firstName: "Тест", telegramChatId: "111111" } });
    await prisma.slug.create({ data: {
      ownerId: owner, letters: "ZKA", digits, fullSlug: "ZKA" + digits, isPrimary: true, status: "active",
    } });
    app.use(express.json(), (req, _res, next) => {
      req.session = req.path === "/api/auth/register"
        ? { csrfToken, cookie: {}, regenerate: done => done(), save: done => done() }
        : { csrfToken, user: { userId: owner } };
      if (req.get("x-test-role")) req.session.admin = { role: req.get("x-test-role"), login: "qa" };
      next();
    });
    app.use("/api/auth", require("../../src/routes/api/auth").authApiRouter);
    app.use("/api/admin", require("../../src/routes/api/admin").adminApiRouter);
    app.use("/api/profile", require("../../src/routes/api/profile").profileApiRouter);
    app.use("/api/cards", require("../../src/routes/api/cards").publicApiRouter);
    app.use("/api/telegram", require("../../src/routes/api/telegram").telegramApiRouter);
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    if (!started) return;
    await operator.unlinkOrderOperator();
    await prisma.slug.deleteMany({ where: { fullSlug: { in: ["ZKA" + digits, "ZKB" + digits] }, ownerId: owner } });
    await prisma.user.deleteMany({ where: { id: owner } });
    await prisma.$disconnect();
  });

  test("one-time admin link, both order types, rejection, duplicate approval and revocation", async () => {
    const endpoint = "/api/admin/telegram-orders";
    await send(endpoint, {}, "manager").expect(403);
    const link = (await send(endpoint, {}).expect(200)).body.url;
    const start = id => webhook({ message: {
      chat: { type: "private", id }, from: { id, username: "operator" },
      text: "/start " + new URL(link).searchParams.get("start"),
    } });
    await start(chatId);
    await start(555555);
    expect((await operator.getOrderOperator()).chatId).toBe(String(chatId));
    const renew = async () => (await send("/api/profile/subscription/renew", { subscriptionMonths: 12 }).expect(201)).body;
    const first = await renew();
    expect(first.telegramDelivered).toBe(true);
    const message = lastOrder();
    expect(message.chat_id).toBe(String(chatId));
    expect(message.text).toContain("12 месяцев");
    expect(message.text).toContain("Premium");
    expect(message.reply_markup.inline_keyboard[0].map(b => b.callback_data)).toEqual(["ord:approved:" + first.order.id, "ord:rejected:" + first.order.id]);
    await decide(first.order.id, "approved", 234567);
    expect(await getStatus(first.order.id)).toBe("new");
    await decide(first.order.id, "rejected");
    expect(await getStatus(first.order.id)).toBe("rejected");
    expect(await prisma.slug.findUnique({ where: { fullSlug: "ZKA" + digits } })).toMatchObject({ ownerId: owner, status: "active", isPrimary: true });
    const next = await renew();
    await Promise.all([decide(next.order.id, "approved"), decide(next.order.id, "approved")]);
    expect(await getStatus(next.order.id)).toBe("approved");
    expect(await prisma.purchase.count({ where: { userId: owner } })).toBe(1);
    expect((await prisma.user.findUnique({ where: { id: owner } })).plan).toBe("premium");
    const buy = async () => (await send("/api/cards/order-request", {
      name: "Тест", letters: "ZKB", digits, tariff: "none", products: { digitalCard: true },
    }).expect(200)).body;
    const rejected = await buy();
    expect(lastOrder().text).toContain("ZKA" + digits);
    expect(lastOrder().text).toContain("ZKB" + digits);
    await decide(rejected.orderId, "rejected");
    expect(await getStatus(rejected.orderId)).toBe("rejected");
    const accepted = await buy();
    await decide(accepted.orderId, "approved");
    expect(await getStatus(accepted.orderId)).toBe("approved");
    expect(await prisma.slug.findUnique({ where: { fullSlug: "ZKB" + digits } })).toMatchObject({ ownerId: owner, status: "active" });
    expect(calls.filter(c => c.method === "editMessageReplyMarkup").at(-1).body.reply_markup.inline_keyboard.flat().some(b => b.callback_data)).toBe(false);
    await request(app).delete(endpoint).set("x-test-role", "admin").set("Origin", origin).set("X-CSRF-Token", csrfToken).expect(200);
    expect(await operator.getOrderOperator()).toBeNull();
  }, 20000);

  async function pairOperator() {
    const url = await operator.createOrderOperatorLink();
    const token = new URL(url).searchParams.get("start").slice("orders_".length);
    expect(await operator.linkOrderOperator(token, String(chatId), "operator")).toBe(true);
  }

  test("new accounts notify the paired operator once, never the old contact chat", async () => {
    await pairOperator();
    const login = "user_" + randomUUID().slice(0, 10);
    const password = randomUUID();
    const data = { login, password, confirmPassword: password, city: "Ташкент", firstName: "Иван & Анна" };
    const notices = () => calls.filter(c => c.method === "sendMessage" && c.body.text.includes("НОВЫЙ АККАУНТ"));
    try {
      await send("/api/auth/register", data, "").expect(200);
      await vi.waitFor(() => expect(notices()).toHaveLength(1));
      expect(notices()[0].body).toMatchObject({ chat_id: String(chatId), text: expect.stringContaining("@" + login) });
      expect(notices()[0].body.text).toContain("Иван &amp; Анна");
      await send("/api/auth/register", data, "").expect(409);
      await operator.unlinkOrderOperator();
      await require("../../src/services/telegram").sendNewAccountToAdmin(data);
      expect(notices()).toHaveLength(1);
    } finally {
      await prisma.user.deleteMany({ where: { login } });
    }
  });

  test("one tap recovers an open order only while the number is still available", async () => {
    await pairOperator();
    const other = randomUUID();
    await prisma.user.create({ data: { id: other, firstName: "Другой" } });
    const slugs = [];
    const order = (slug, userId = owner, status = "new") => prisma.slugRequest.create({
      data: { userId, slug, slugPrice: 0, requestedPlan: "none", status },
    });
    const fixture = async (letters, inventory, status) => {
      const fullSlug = letters + digits;
      if (inventory) await prisma.slug.create({ data: { letters, digits, fullSlug, ...inventory } });
      slugs.push(fullSlug);
      return order(fullSlug, owner, status);
    };
    try {
      for (const item of [
        await fixture("ZKC", { status: "free" }),
        await fixture("ZKD", null),
        await fixture("ZKE", { status: "pending", pendingExpiresAt: new Date(Date.now() - 60000) }, "paid"),
      ]) {
        await Promise.all([decide(item.id, "approved"), decide(item.id, "approved")]);
        expect(await getStatus(item.id)).toBe("approved");
        expect(await prisma.slug.findUnique({ where: { fullSlug: item.slug } }))
          .toMatchObject({ ownerId: owner, status: "active", pendingExpiresAt: null });
        expect(await prisma.purchase.count({ where: { slug: item.slug } })).toBe(1);
      }

      const stale = await fixture("ZKF", { status: "pending" });
      await order(stale.slug, other);
      for (const item of [
        stale,
        await fixture("ZKG", { status: "active", ownerId: other }),
        await fixture("ZKH", { status: "blocked" }),
        await fixture("ZKI", { status: "free" }, "expired"),
        await fixture("ZKJ", { status: "pending", ownerId: other }),
      ]) {
        const where = { fullSlug: item.slug };
        const before = await prisma.slug.findUnique({ where });
        await decide(item.id, "approved");
        expect(await getStatus(item.id)).toBe(item.status);
        expect(await prisma.slug.findUnique({ where })).toEqual(before);
        expect(await prisma.purchase.count({ where: { slug: item.slug } })).toBe(0);
      }
    } finally {
      await prisma.slug.deleteMany({ where: { fullSlug: { in: slugs } } });
      await prisma.user.deleteMany({ where: { id: other } });
    }
  }, 20000);
});
