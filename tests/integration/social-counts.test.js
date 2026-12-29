const express = require("express");
const request = require("supertest");
const { randomUUID } = require("node:crypto");
const describeSocial = process.env.SOCIAL_INTEGRATION_RUN === "1" ? describe : describe.skip;

describeSocial("social counters and private lists", () => {
  const owner = randomUUID();
  const other = randomUUID();
  const token = "x".repeat(48);
  const app = express();
  const endpoint = "/api/admin/users/" + owner + "/social-counts";
  const patch = (url, data, role = "admin") => request(app).patch(url)
    .set("Origin", require("../../src/config/env").env.APP_URL)
    .set("x-csrf-token", token).set("x-test-role", role).send(data);
  let prisma, slug, post;
  beforeAll(async () => {
    ({ prisma } = require("../../src/db/prisma"));
    app.use(express.json(), (req, res, next) => {
      req.session = { csrfToken: token };
      if (req.get("x-test-role")) req.session.admin = { role: req.get("x-test-role") };
      if (req.path.startsWith("/api/profile/")) req.session.user = { userId: owner };
      next();
    });
    app.use("/api/admin", require("../../src/routes/api/admin").adminApiRouter);
    app.use("/api/profile", require("../../src/routes/api/profile").profileApiRouter);
    app.use("/api/cards", require("../../src/routes/api/cards").publicApiRouter);
    await prisma.user.createMany({ data: [owner, other].map(id => ({ id, firstName: "Test" })) });
    const digits = String(Math.floor(Math.random() * 900 + 100));
    slug = "XSC" + digits;
    await prisma.slug.create({ data: { letters: "XSC", digits, fullSlug: slug, ownerId: owner, status: "active", isPrimary: true } });
    post = await prisma.profileWallPost.create({ data: { ownerId: owner, content: "Post" } });
    await prisma.profileWallPostLike.create({ data: { postId: post.id, userId: other } });
    await prisma.userFollow.createMany({ data: [
      { followerId: owner, followeeId: other }, { followerId: other, followeeId: owner },
    ] });
  });

  afterAll(async () => {
    await prisma.slug.deleteMany({ where: { ownerId: owner } });
    await prisma.user.deleteMany({ where: { id: { in: [owner, other] } } });
    await prisma.$disconnect();
  });

  test("only admins can adjust totals, repeated saves preserve real activity", async () => {
    const counts = { followersBoost: 90, followingBoost: 7 };
    await patch(endpoint, counts, "manager").expect(403);
    await patch(endpoint, counts, "").expect(401);
    await patch(endpoint, { ...counts, followersBoost: -1 }).expect(400);
    await patch(endpoint, counts).expect(200);
    await patch(endpoint, counts).expect(200);
    const detail = await request(app).get(endpoint.replace("social-counts", "card")).set("x-test-role", "admin").expect(200);
    expect(detail.body.user).toMatchObject({ ...counts, _count: { followers: 1, following: 1 } });
    const likes = { postId: post.id, likesBoost: 50 };
    await patch(endpoint.replace(owner, other), likes).expect(404);
    await patch(endpoint, likes).expect(200, { likesCount: 51, likesBoost: 50 });
    const wall = require("../../src/services/profile-wall");
    const published = await wall.getPublicWallPostItem({ ownerId: owner, postId: post.id });
    expect(published).toMatchObject({ likesCount: 51, viewerHasLiked: false, updatedAt: post.updatedAt });
    expect(published).not.toHaveProperty("likesBoost");
    expect((await wall.listAdminWallPosts({ ownerId: owner })).items[0]).toMatchObject({ likesBoost: 50, likesCount: 51 });
    const { body } = await request(app).get("/api/cards/" + slug + "/follows?type=followers").expect(200);
    expect(body.summary.counts).toEqual({ followers: 91, following: 8 });
    expect(body.pagination.total).toBe(1);
    await patch(endpoint, { ...likes, likesBoost: 0 }).expect(200, { likesCount: 1, likesBoost: 0 });
    await patch(endpoint, { followersBoost: 0, followingBoost: 0 }).expect(200);
  });

  test("privacy hides public list pages and previews while the owner retains access", async () => {
    const privacy = "/api/profile/settings/follow-privacy";
    const lists = "/api/cards/" + slug + "/follows?type=";
    await patch(privacy, { list: "followers", hidden: "false" }, "").expect(400);
    await patch(privacy, { list: "following", hidden: true }, "").expect(200);
    const open = await request(app).get(lists + "followers").expect(200);
    expect(open.body.hidden).toBe(false);
    expect(open.body.summary.previews.following).toEqual([]);
    await patch(privacy, { list: "followers", hidden: true }, "").expect(200);
    for (const list of ["followers", "following"]) {
      const { body } = await request(app).get(lists + list).expect(200);
      expect(body).toMatchObject({ hidden: true, items: [], pagination: { total: 0, hasMore: false } });
      expect(body.summary.previews.following).toEqual([]);
      const own = await request(app).get("/api/profile/follows?type=" + list).expect(200);
      expect(own.body.pagination.total).toBe(1);
    }
    await patch(privacy, { list: "following", hidden: false }, "").expect(200);
    expect((await request(app).get(lists + "following")).body.hidden).toBe(false);
    expect((await request(app).get(lists + "followers")).body.hidden).toBe(true);
  });
});
