const { randomUUID } = require("node:crypto");
const express = require("express");
const request = require("supertest");

// Use only the isolated, migrated Telegram integration database.
const suite = process.env.TELEGRAM_ORDERS_INTEGRATION_RUN === "1" ? describe : describe.skip;
suite("personal Telegram notifications", () => {
  const owner = randomUUID();
  const visitor = randomUUID();
  const chat = 565656;
  const secret = "test_telegram_visits";
  const csrfToken = "v".repeat(40);
  const app = express();
  const messages = [];
  const slug = "ZKV" + Math.floor(Math.random() * 900 + 100);
  const code = "888" + Math.floor(Math.random() * 900000000 + 100000000);
  let prisma, origin;
  const command = (text, id = chat) => request(app).post("/webhook")
    .set("X-Telegram-Bot-Api-Secret-Token", secret)
    .send({ message: { chat: { type: "private", id }, from: { id }, text } }).expect(200);
  const profile = (path, method = "post") => request(app)[method]("/profile/telegram/" + path)
    .set("Origin", origin).set("X-CSRF-Token", csrfToken);
  const visit = id => request(app).get("/visit").set("User-Agent", "Mozilla/5.0")
    .set("x-viewer", id || "").expect(200);
  const views = () => messages.filter(m => m.text.includes("просмотр визитки"));

  beforeAll(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123456:mock_for_visit_testing");
    vi.stubEnv("TELEGRAM_BOT_USERNAME", "unqx_bot");
    vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", secret);
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      messages.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ ok: true }) };
    }));
    ({ prisma } = require("../../src/db/prisma"));
    origin = require("../../src/config/env").env.APP_URL;
    const { recordView } = require("../../src/services/tap-tracker");
    await prisma.user.create({ data: { id: owner, firstName: "Тест" } });
    await prisma.user.create({ data: { id: visitor, firstName: "А", displayName: "А & Б", freeProfileCode: code } });
    await prisma.slug.create({ data: {
      ownerId: owner, letters: "ZKV", digits: slug.slice(3), fullSlug: slug, isPrimary: true, status: "active",
    } });
    app.use(express.json(), (req, _res, next) => {
      const userId = req.path === "/visit" ? req.get("x-viewer") : owner;
      req.session = { csrfToken, user: userId ? { userId } : null };
      next();
    });
    app.use("/profile", require("../../src/routes/api/profile").profileApiRouter);
    app.use("/", require("../../src/routes/api/telegram").telegramApiRouter);
    app.get("/visit", async (req, res) => {
      res.json(await recordView({ req, res, ownerSlug: slug, ownerId: owner }));
    });
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    if (!prisma) return;
    await prisma.$executeRaw`DELETE FROM tap_events WHERE owner_slug = ${slug}`;
    await prisma.analyticsView.deleteMany({ where: { slug } });
    await prisma.slug.deleteMany({ where: { fullSlug: slug, ownerId: owner } });
    await prisma.user.deleteMany({ where: { id: { in: [owner, visitor] } } });
  });

  it("links a private chat, delivers guest and named visits, and honors /stop", async () => {
    const first = await profile("link/start").send({}).expect(200);
    const { body } = await profile("link/start").send({}).expect(200);
    await command("/start " + new URL(first.body.url).searchParams.get("start"));
    expect(messages.at(-1).text).toContain("истекла");
    const start = "/start " + new URL(body.url).searchParams.get("start");
    await command(start);
    expect(messages.at(-1).text).toContain("Telegram подключён");
    const status = () => profile("link/status", "get").expect(200).then(r => r.body);
    expect(await status()).toEqual({ telegramLinked: true, notificationsEnabled: true });
    const linked = await profile("link/start").send({}).expect(200);
    expect(linked.body.telegramLinked).toBe(true);
    expect(linked.body.url).toBeUndefined();
    await command(start, chat + 1);
    expect(messages.at(-1).text).toContain("истекла");
    await visit(owner);
    await visit();
    await visit(visitor);
    await visit(visitor);
    await vi.waitFor(() => expect(views()).toHaveLength(2), { timeout: 2200 });
    expect(views().every(m => m.chat_id === String(chat))).toBe(true);
    expect(views().some(m => /гость/i.test(m.text))).toBe(true);
    const named = views().find(m => m.text.includes("А &amp; Б"));
    expect(named.reply_markup.inline_keyboard[0][0].url).toBe(origin + "/" + code);
    expect(named.text).toContain(origin + "/" + code);
    const { buildTelegramNotification } = require("../../src/services/telegram-notifications");
    await prisma.user.update({ where: { id: visitor }, data: { showInDirectory: false } });
    const hidden = await buildTelegramNotification({ type: "tap", data: { visitorSlug: code, actorId: visitor } });
    expect(hidden.text).toContain("гость");
    expect(JSON.stringify(hidden)).not.toContain(code);
    await profile("notifications", "patch").send({ enabled: false }).expect(200);
    expect(await status()).toEqual({ telegramLinked: true, notificationsEnabled: false });
    await command("/stop");
    expect(await status()).toEqual({ telegramLinked: false, notificationsEnabled: false });
    await command(start);
    expect(messages.at(-1).text).toContain("истекла");
    expect((await prisma.user.findUnique({ where: { id: owner } })).telegramChatId).toBeNull();
  });
});
