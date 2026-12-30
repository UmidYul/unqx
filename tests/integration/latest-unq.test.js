const express = require("express");
const { randomUUID, randomInt } = require("node:crypto");
const request = require("supertest");

const suite = process.env.INTEGRATION_RUN === "1" ? describe : describe.skip;
suite("latest public UNQ and mandatory credit", () => {
  let prisma;
  const owners = Array.from({ length: 4 }, () => randomUUID());
  const [paid, free, hidden, blocked] = owners;
  const code = String(randomInt(100000000000, 999999999999));
  const prefix = Array.from({ length: 3 }, () => String.fromCharCode(65 + randomInt(26))).join("");
  const at = n => new Date(Date.UTC(2090, 0, 1, 0, 0, n));
  const slug = n => prefix + String(n).padStart(3, "0");

  beforeAll(async () => {
    ({ prisma } = require("../../src/db/prisma"));
    await prisma.user.createMany({ data: [
      { id: paid, firstName: "Owner", plan: "premium", subscriptionStartedAt: new Date(), subscriptionExpiresAt: at(0) },
      { id: free, firstName: "New", freeProfileCode: code, createdAt: at(40) },
      { id: hidden, firstName: "Private", freeProfileCode: String(Number(code) + 1), freeProfileStatus: "private", createdAt: at(44) },
      { id: blocked, firstName: "Blocked", status: "blocked" },
    ] });
    await prisma.profileCard.create({ data: { ownerId: paid, name: "Owner", showBranding: false } });
    const row = (n, status, overrides = {}) => ({
      fullSlug: slug(n), letters: prefix, digits: slug(n).slice(3), ownerId: paid, status, createdAt: at(n), ...overrides,
    });
    await prisma.slug.createMany({ data: [
      ...Array.from({ length: 25 }, (_, i) => row(i, "active")),
      row(30, "approved", { approvedAt: at(39) }),
      row(31, "active", { createdAt: new Date(0), activatedAt: at(41) }),
      row(32, "paused", { activatedAt: at(42) }),
      row(33, "active", { ownerId: blocked, activatedAt: at(43) }),
      row(34, "private", { activatedAt: at(45) }),
    ] });
  });

  afterAll(async () => {
    await prisma.slug.deleteMany({ where: { ownerId: { in: owners } } });
    await prisma.user.deleteMany({ where: { id: { in: owners } } });
    await prisma.$disconnect();
  });

  test("merges activation, approval, creation and free account dates before limiting", async () => {
    const { listLatestUnq } = require("../../src/services/latest-unq");
    const cards = await listLatestUnq();
    expect(cards.map(c => c.slug)).toEqual([slug(31), code, slug(30), ...Array.from({ length: 17 }, (_, i) => slug(24 - i))]);
    expect(cards[1].name).toBe("New");
  });

  test("an old Premium client cannot hide the credit on read or save", async () => {
    const app = express();
    const csrfToken = "c".repeat(48);
    app.use(express.json(), (req, res, next) => {
      req.session = { user: { userId: paid }, csrfToken };
      next();
    });
    app.use("/profile", require("../../src/routes/api/profile").profileApiRouter);
    const previous = await request(app).get("/profile/card").expect(200);
    expect(previous.body.card.showBranding).toBe(true);
    const saved = await request(app).put("/profile/card")
      .set("Origin", require("../../src/config/env").env.APP_URL).set("X-CSRF-Token", csrfToken)
      .send({ name: "Updated", showBranding: false, show_branding: false }).expect(200);
    expect(saved.body.card.showBranding).toBe(true);
    expect(await prisma.profileCard.findUnique({ where: { ownerId: paid } })).toMatchObject({ showBranding: true, name: "Updated" });
  });
});
