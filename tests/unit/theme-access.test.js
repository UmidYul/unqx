const express = require("express");
const request = require("supertest");
const { env } = require("../../src/config/env");
const { prisma } = require("../../src/db/prisma");
const { adminApiRouter } = require("../../src/routes/api/admin");
const { profileApiRouter } = require("../../src/routes/api/profile");
const { updateThemeAccess } = require("../../src/services/theme-access");

const ownerId = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const csrfToken = "a".repeat(32);
const input = { ownerIds: [ownerId], restricted: true, revision: 1 };

function appFor(role) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.session = { csrfToken, user: { userId: ownerId }, admin: role ? { role } : null };
    next();
  });
  app.use("/api/admin", adminApiRouter);
  app.use("/api/profile", profileApiRouter);
  return app;
}

describe("theme access", () => {
  const original = {
    $transaction: prisma.$transaction, $queryRaw: prisma.$queryRaw, $executeRaw: prisma.$executeRaw,
  };
  const originalFind = prisma.user.findUnique;
  afterEach(() => {
    Object.assign(prisma, original);
    prisma.user.findUnique = originalFind;
  });

  test.each([[null, 401], ["manager", 403]])("denies access management to %s", async (role, status) => {
    const url = "/api/admin/themes/star_bolt/access";
    await request(appFor(role)).get(url).expect(status);
    await request(appFor(role)).put(url).set("Origin", env.APP_URL).set("X-CSRF-Token", csrfToken)
      .send(input).expect(status);
  });

  test("a stale editor cannot submit a hidden theme or spoof the permitted owner", async () => {
    prisma.user.findUnique = async () => ({ id: ownerId, status: "active", plan: "premium", slugs: [] });
    prisma.$executeRaw = vi.fn();
    prisma.$queryRaw = vi.fn(async () => [{ allowed: false }]);
    prisma.$transaction = vi.fn();
    const result = await request(appFor(null)).put("/api/profile/card")
      .set("Origin", env.APP_URL).set("X-CSRF-Token", csrfToken)
      .send({ name: "Амина", theme: "star_bolt", ownerId: "other" }).expect(403);
    expect(result.body.code).toBe("THEME_RESTRICTED");
    expect(prisma.$queryRaw).toHaveBeenCalledWith(expect.anything(), "star_bolt", ownerId);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  test("a change requires a valid target, current revision and confirmation of affected cards", async () => {
    const tx = {
      $queryRaw: async strings => strings.join("").includes("SELECT revision") ? [{ revision: 1 }] : [],
      $executeRaw: vi.fn(async strings => strings.join("").includes("UPDATE profile_cards") ? 2 : 1),
    };
    prisma.$transaction = fn => fn(tx);
    await expect(updateThemeAccess("default_dark", input)).rejects.toMatchObject({ status: 400 });
    await expect(updateThemeAccess("star_bolt", { ...input, ownerIds: ["unknown"] })).rejects.toMatchObject({ status: 400 });
    await expect(updateThemeAccess("star_bolt", { ...input, revision: 0 })).rejects.toMatchObject({ status: 409 });
    await expect(updateThemeAccess("star_bolt", input)).rejects.toMatchObject({ status: 409, reset: 2 });
    await expect(updateThemeAccess("star_bolt", { ...input, confirmReset: 2 })).resolves.toMatchObject({ revision: 2, reset: 2 });
    await expect(updateThemeAccess("star_bolt", { ...input, restricted: false })).resolves.toMatchObject({ reset: 0 });
  });
});
