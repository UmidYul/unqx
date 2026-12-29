const express = require("express");
const request = require("supertest");
const { prisma } = require("../../src/db/prisma");
const { adminApiRouter } = require("../../src/routes/api/admin");
const { mobileApiRouter } = require("../../src/routes/api/mobile");
const { publicPagesRouter } = require("../../src/routes/pages/public");
const { systemRouter } = require("../../src/routes/system");
const { getSettingsByGroup } = require("../../src/services/platform-settings");

describe("admin-only resident directory", () => {
  const app = express();
  app.use((req, _res, next) => {
    const role = req.get("x-test-role");
    req.session = {};
    if (role === "user") req.session.user = { userId: "user_1" };
    if (role === "manager" || role === "admin") req.session.admin = { role };
    next();
  });
  app.use("/api/admin", adminApiRouter);
  app.use("/api", mobileApiRouter);
  app.use(systemRouter);
  app.use(publicPagesRouter);

  const { findMany, count } = prisma.slug;
  const settings = prisma.platformSetting.findMany;
  const exclusions = prisma.directoryExclusion.findMany;
  const countDrops = prisma.drop.count;
  beforeEach(() => {
    prisma.slug.findMany = vi.fn(async () => [{ fullSlug: "ABC123", owner: { displayName: "Амир" } }]);
    prisma.slug.count = async () => 1;
    prisma.directoryExclusion.findMany = async () => [];
    prisma.platformSetting.findMany = async () => [{ key: "feature_directory", value: true, group: "platform" }];
    prisma.drop.count = async () => 0;
  });
  afterEach(() => {
    prisma.slug.findMany = findMany;
    prisma.slug.count = count;
    prisma.platformSetting.findMany = settings;
    prisma.directoryExclusion.findMany = exclusions;
    prisma.drop.count = countDrops;
  });

  test.each(["guest", "user"])("no public or mobile listing for %s", async role => {
    await request(app).get("/directory").set("x-test-role", role).expect(404);
    await request(app).get("/api/directory?page=1").set("x-test-role", role).expect(404);
    expect(prisma.slug.findMany).not.toHaveBeenCalled();
  });

  test("the individual mobile card route still requires authentication", async () => {
    await request(app).get("/api/directory/ABC123").expect(401);
  });

  test.each([["guest", 401], ["user", 401], ["manager", 403]])("rejects %s on admin routes", async (role, status) => {
    for (const path of ["directory-entries", "directory-exclusions"]) {
      await request(app).get("/api/admin/" + path).set("x-test-role", role).expect(status);
    }
    expect(prisma.slug.findMany).not.toHaveBeenCalled();
  });

  test("admins can search all active cards independently of public name visibility", async () => {
    const res = await request(app).get("/api/admin/directory-entries?q=ABC").set("x-test-role", "admin").expect(200);
    expect(res.body.items).toMatchObject([{ slug: "ABC123", name: "Амир" }]);
    const { where } = prisma.slug.findMany.mock.calls[0][0];
    expect(where.owner).toEqual({ status: "active" });
    expect(where.OR).toContainEqual({ fullSlug: { contains: "ABC", mode: "insensitive" } });
  });

  test("the old feature flag no longer appears in platform settings", async () => {
    const keys = (await getSettingsByGroup("platform")).map(row => row.key);
    expect(keys).not.toContain("feature_directory");
    expect(keys).toContain("feature_leaderboard");
  });

  test("the sitemap does not enumerate profiles", async () => {
    const res = await request(app).get("/sitemap.xml").expect(200);
    expect(res.text).toContain("/guides");
    expect(res.text).not.toContain("/directory");
    expect(res.text).not.toContain("/ABC123");
    expect(prisma.slug.findMany).not.toHaveBeenCalled();
  });
});
