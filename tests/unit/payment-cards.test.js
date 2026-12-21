const express = require("express");
const session = require("express-session");
const request = require("supertest");

process.env.ADMIN_PASSWORD_HASH ||= require("bcryptjs").hashSync("test-only-password", 10);

const OWNER_ID = "11111111-1111-4111-8111-111111111111";
const CARD_ID = "22222222-2222-4222-8222-222222222222";
const CSRF = "c".repeat(64);

const mockPrisma = {
  user: { findUnique: vi.fn() },
  paymentCard: { findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
};
const prismaPath = require.resolve("../../src/db/prisma");
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: { prisma: mockPrisma } };

const { normalizePaymentCardMethods } = require("../../src/services/payment-cards");
const { profileApiRouter } = require("../../src/routes/api/profile");

// A card as the admin panel creates it: public_slug, title and methods.
function adminCard(overrides = {}) {
  return {
    id: CARD_ID,
    ownerId: OWNER_ID,
    publicSlug: "coffee-point",
    title: "Coffee Point",
    address: "Fergana, Mustaqillik 13",
    postcode: null,
    methods: [{ id: "m1", type: "card", label: "Uzcard", value: "8600 0000", note: "", isActive: true }],
    isPublished: true,
    updatedAt: new Date("2026-05-01T10:00:00.000Z"),
    ...overrides,
  };
}

async function signedIn() {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: "test-session-secret", resave: false, saveUninitialized: false }));
  app.get("/test/sign-in", (req, res) => {
    req.session.user = { userId: OWNER_ID };
    req.session.csrfToken = CSRF;
    res.end();
  });
  app.use("/api/profile", profileApiRouter);
  const agent = request.agent(app);
  await agent.get("/test/sign-in");
  return agent;
}

const save = (agent, body, id = CARD_ID) =>
  agent.put(`/api/profile/payment-cards/${id}`).set("x-csrf-token", CSRF).send(body);

beforeEach(() => {
  vi.clearAllMocks();
  mockPrisma.user.findUnique.mockResolvedValue({
    id: OWNER_ID,
    status: "active",
    plan: "premium",
    subscriptionStartedAt: new Date(Date.now() - 864e5),
    subscriptionExpiresAt: new Date(Date.now() + 864e5),
    slugs: [],
  });
});

describe("payment card methods", () => {
  it("keeps the requisite of a method backfilled from the old buttons column", () => {
    const [fromHref, fromUrl] = normalizePaymentCardMethods([
      { type: "telegram", label: "Telegram", value: "", href: "https://t.me/point" },
      { type: "website", label: "Site", url: "https://example.test" },
    ]);
    expect(fromHref).toMatchObject({ type: "telegram", value: "https://t.me/point" });
    expect(fromUrl.value).toBe("https://example.test");
  });

  it("drops empty rows, limits the list and keeps hidden methods hidden", () => {
    const rows = [{}, ...Array.from({ length: 20 }, (_, i) => ({ label: `M${i}`, isActive: i !== 0 }))];
    const methods = normalizePaymentCardMethods(rows);
    expect(methods).toHaveLength(12);
    expect(methods[0]).toMatchObject({ label: "M0", isActive: false });
  });
});

describe("payment cards in the profile", () => {
  it("shows a card created in the admin panel with its title and link", async () => {
    mockPrisma.paymentCard.findMany.mockResolvedValue([adminCard()]);
    const res = await (await signedIn()).get("/api/profile/payment-cards");

    expect(res.status).toBe(200);
    expect(res.body.paymentCards).toHaveLength(1);
    expect(res.body.paymentCards[0]).toMatchObject({ title: "Coffee Point", publicSlug: "coffee-point", isPublished: true });
    expect(mockPrisma.paymentCard.findMany.mock.calls[0][0].where).toEqual({ ownerId: OWNER_ID });
  });

  it("saves the name, address and requisites but leaves the link and visibility alone", async () => {
    mockPrisma.paymentCard.findFirst.mockResolvedValue(adminCard());
    mockPrisma.paymentCard.update.mockImplementation(async ({ data }) => adminCard(data));

    const res = await save(await signedIn(), {
      title: "  New name  ",
      address: "",
      postcode: "150100",
      methods: [{ type: "payme", label: "Payme", value: "+998 00 000 00 00" }],
      publicSlug: "taken-over",
      isPublished: false,
    });

    expect(res.status).toBe(200);
    const { where, data } = mockPrisma.paymentCard.update.mock.calls[0][0];
    expect(where).toEqual({ id: CARD_ID });
    expect(Object.keys(data).sort()).toEqual(["address", "methods", "postcode", "title"]);
    expect(data).toMatchObject({ title: "New name", address: null, postcode: "150100" });
    expect(res.body.paymentCard).toMatchObject({ publicSlug: "coffee-point", isPublished: true });
  });

  it("rejects a request without a name or without the requisite list", async () => {
    mockPrisma.paymentCard.findFirst.mockResolvedValue(adminCard());
    const agent = await signedIn();

    expect((await save(agent, { name: "old client", methods: [] })).status).toBe(400);
    expect((await save(agent, { title: "Coffee Point" })).status).toBe(400);
    expect(mockPrisma.paymentCard.update).not.toHaveBeenCalled();
  });

  it("does not open somebody else's card or a malformed id", async () => {
    mockPrisma.paymentCard.findFirst.mockResolvedValue(null);
    const agent = await signedIn();

    expect((await save(agent, { title: "x", methods: [] })).status).toBe(404);
    expect(mockPrisma.paymentCard.findFirst.mock.calls[0][0].where).toEqual({ id: CARD_ID, ownerId: OWNER_ID });
    expect((await agent.get("/api/profile/payment-cards/not-a-uuid")).status).toBe(404);
    expect(mockPrisma.paymentCard.findFirst).toHaveBeenCalledTimes(1);
    expect(mockPrisma.paymentCard.update).not.toHaveBeenCalled();
  });
});
