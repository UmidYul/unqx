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

test("renders the category next to the card title, the like before Buy, and a short sharing URL", async () => {
  const shareUrl = "https://unqx.uz/UQXC-00005";
  const html = await ejs.renderFile(path.resolve("src/views/public/cards-showcase.ejs"), {
    title: "Шахматы | UNQX",
    selected: {
      id: "test-card", publicId: "UQXC-00005", category: "named", title: "Шахматы",
      imageFrontUrl: "/front.webp", imageBackUrl: "/back.webp",
    },
    categories: EVENT_CARD_CATEGORIES,
    purchase: { price: "200 000 сум", href: "https://t.me/unqx_uz" },
    likes: { viewerHasLiked: true, likesCount: 2 },
    isSignedIn: true,
    loginPath: "/login?next=%2FUQXC-00005",
    shareUrl,
  });
  expect(html).toMatch(/<h1>Шахматы<\/h1>\s*<span class="cards-category">Именная<\/span>/);
  expect(html).toContain(`data-card-share="${shareUrl}"`);
  expect(html).toContain(`rel="canonical" href="${shareUrl}"`);
  expect(html).toMatch(/class="cards-purchase-actions"[\s\S]*?class="cards-like"[\s\S]*?data-card-like-count>2<\/span>[\s\S]*?class="cards-buy-link"/);
});
