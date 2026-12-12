const path = require("node:path");
const ejs = require("ejs");

process.env.ADMIN_PASSWORD_HASH ||= "test-admin-hash";
const { EVENT_CARD_CATEGORIES, normalizeEventCardFields, normalizeEventCardPublicId } = require("../../src/services/event-card-releases");

describe("NFC card public IDs", () => {
  test.each([
    ["5", "UQXC-00005"],
    ["10", "UQXC-00010"],
    [" uqxc-00005 ", "UQXC-00005"],
    ["0", null],
    ["100000", null],
    ["1.2", null],
  ])("normalizes %s to %s", (input, expected) => {
    expect(normalizeEventCardPublicId(input)).toBe(expected);
  });

  test("validates category and leaves it unset for older edit requests", () => {
    const fields = { title: "Шахматы", publicId: "5", priceUzs: "200 000" };
    expect(normalizeEventCardFields(fields).category).toBeUndefined();
    expect(normalizeEventCardFields({ ...fields, category: "named" }).category).toBe("named");
    expect(() => normalizeEventCardFields({ ...fields, category: "toString" })).toThrow("Выберите категорию карты.");
  });
});

test("accepts an optional mention with an HTTP link and distinguishes clearing it from an older edit", () => {
  const fields = { title: "Шахматы", publicId: "5", priceUzs: "200 000" };
  expect(normalizeEventCardFields(fields)).not.toHaveProperty("mentionUrl");
  expect(normalizeEventCardFields({ ...fields, mentionName: "", mentionUrl: "" })).toMatchObject({ mentionName: "", mentionUrl: "" });
  expect(normalizeEventCardFields({ ...fields, mentionName: " Имя ", mentionUrl: "https://unqx.uz/AAA000" }))
    .toMatchObject({ mentionName: "Имя", mentionUrl: "https://unqx.uz/AAA000" });
  expect(() => normalizeEventCardFields({ ...fields, mentionName: "Имя" })).toThrow("ссылку");
  expect(() => normalizeEventCardFields({ ...fields, mentionName: "Имя", mentionUrl: "javascript:void(0)" })).toThrow("https://");
});

test("keeps the short canonical URL and renders a mention below the description without a share button", async () => {
  const canonicalUrl = "https://unqx.uz/UQXC-00005";
  const html = await ejs.renderFile(path.resolve("src/views/public/cards-showcase.ejs"), {
    title: "Шахматы | UNQX",
    selected: {
      id: "test-card", publicId: "UQXC-00005", category: "named", title: "Шахматы",
      description: "Описание карты", mentionName: "Имя <участника>", mentionUrl: "https://unqx.uz/AAA000",
      imageFrontUrl: "/front.webp", imageBackUrl: "/back.webp",
    },
    categories: EVENT_CARD_CATEGORIES,
    purchase: { price: "200 000 сум", href: "https://t.me/unqx_uz" },
    likes: { viewerHasLiked: true, likesCount: 2 },
    isSignedIn: true,
    loginPath: "/login?next=%2FUQXC-00005",
    canonicalUrl,
    recommendedCards: Array.from({ length: 4 }, (_, index) => ({
      id: `related-${index}`, publicPath: `/UQXC-0010${index}`, title: `Другая карта ${index}`, thumbnailUrl: `/preview-${index}.webp`,
    })),
  });
  expect(html).toMatch(/<h1>Шахматы<\/h1>\s*<span class="cards-category">Именная<\/span>/);
  expect(html).not.toContain("data-card-share");
  expect(html).toContain(`rel="canonical" href="${canonicalUrl}"`);
  expect(html).toMatch(/<p class="cards-description">Описание карты<\/p>\s*<p class="cards-mention">[\s\S]*?href="https:\/\/unqx\.uz\/AAA000"[\s\S]*?Имя &lt;участника&gt;[\s\S]*?profile-icon-verified/);
  expect(html).toMatch(/class="cards-purchase-actions"[\s\S]*?class="cards-like"[\s\S]*?data-card-like-count>2<\/span>[\s\S]*?class="cards-buy-link"/);
  const recommendations = html.split('class="cards-recommendations"')[1];
  expect(recommendations).toContain("Другие карты");
  expect(recommendations.match(/<li>/g)).toHaveLength(4);
  expect(recommendations).toContain('loading="lazy" decoding="async" fetchpriority="low"');
  expect(html).toContain('class="cards-face cards-back" data-src="/back.webp"');
});

test("shows like totals at the end of catalogue rows and only a heart for zero likes", async () => {
  const html = await ejs.renderFile(path.resolve("src/views/public/cards-showcase.ejs"), {
    title: "Карты | UNQX",
    cards: [0, 3].map((likesCount, index) => ({ id: String(index), title: `Карта ${index}`, category: "general", likesCount })),
    page: 1,
    hasMore: false,
    categories: EVENT_CARD_CATEGORIES,
    cataloguePath: () => "/cards",
  });
  expect(html).not.toContain('class="cards-category"');
  expect(html).toMatch(/Карта 0<\/strong>\s*<span class="cards-catalogue-likes"[\s\S]*?<\/svg>\s*<\/span>/);
  expect(html).toMatch(/Карта 1<\/strong>\s*<span class="cards-catalogue-likes"[\s\S]*?<span aria-hidden="true">3<\/span>/);
});
