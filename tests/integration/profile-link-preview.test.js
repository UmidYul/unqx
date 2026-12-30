const { randomInt, randomUUID } = require("node:crypto");
const request = require("supertest");

const suite = process.env.INTEGRATION_RUN === "1" ? describe : describe.skip;

suite("profile link previews", () => {
  const ownerId = randomUUID();
  const letters = Array.from({ length: 3 }, () => String.fromCharCode(65 + randomInt(26))).join("");
  const digits = String(randomInt(100, 1000));
  const fullSlug = letters + digits;
  let app, prisma, origin;

  beforeAll(async () => {
    ({ prisma } = require("../../src/db/prisma"));
    app = require("../../src/app").createApp();
    origin = require("../../src/utils/url").getBaseUrl();
    await prisma.user.create({ data: {
      id: ownerId, firstName: "Амина",
      slugs: { create: { letters, digits, fullSlug, status: "active", isPrimary: true } },
      profileCard: { create: { name: "Амина" } },
    } });
  });

  afterAll(async () => {
    await prisma.slug.deleteMany({ where: { ownerId } });
    await prisma.user.deleteMany({ where: { id: ownerId } });
    await prisma.$disconnect();
  });

  test.each([
    ["/uploads/avatars/photo.webp", "/uploads/avatars/photo.webp"],
    ["https://cdn.example.org/avatar.jpg", "https://cdn.example.org/avatar.jpg"],
    [null, "/brand/unqx-gray.jpg"],
    ["/brand/default-avatar.svg", "/brand/unqx-gray.jpg"],
    ["/brand/logo.PNG", "/brand/unqx-gray.jpg"],
  ])("uses the owner's photo or the gray fallback for %s", async (avatarUrl, expected) => {
    await prisma.profileCard.update({ where: { ownerId }, data: { avatarUrl } });
    const { text } = await request(app).get("/" + fullSlug).set("User-Agent", "TelegramBot").expect(200);
    const image = new URL(expected, origin).href;
    expect(text).toContain('property="og:image" content="' + image + '"');
    expect(text).toContain('name="twitter:image" content="' + image + '"');
    expect(text).toContain('"image":"' + image + '"');
  });

  test("locked cards keep the gray preview", async () => {
    await prisma.profileCard.update({ where: { ownerId }, data: { avatarUrl: "/uploads/avatars/photo.webp" } });
    await prisma.slug.update({ where: { fullSlug }, data: { status: "private" } });
    const { text } = await request(app).get("/" + fullSlug).set("User-Agent", "TelegramBot").expect(200);
    expect(text).toContain('property="og:image" content="' + origin + '/brand/unqx-gray.jpg"');
  });
});
