const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ejs = require("ejs");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");

const theme = "chess_fairytale";
const card = {
  slug: "AKR129",
  slugs: ["AKR129", "QTX302", "AMN007"],
  slugSaleListings: { AKR129: { salePrice: 7777777 } },
  name: "Амина Каримова",
  role: "Иллюстратор",
  tariff: "premium",
  buttons: [{ type: "telegram", label: "Написать в Telegram", url: "https://t.me/example", isActive: true }],
};

describe("Chess Fairytale theme", () => {
  test("is available in the regular Premium theme collection", () => {
    expect(getProfileEditorPresets().signatureThemes.find((item) => item.id === theme))
      .toMatchObject({ label: "Шахматная сказка", premiumRequired: true });
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
  });

  test("renders on the public page and in a draft preview", async () => {
    for (const editorPreview of [null, "draft"]) {
      const html = await ejs.renderFile(path.join(process.cwd(), "src/views/public/card.ejs"), {
        card: { ...card, theme }, editorPreview, cspNonce: "test", csrfToken: "test",
        assetVersion: "test", publicSettings: {}, userSession: null,
      });
      expect(html).toContain(`data-card-theme="${theme}"`);
      expect(html).toContain(`"theme":"${theme}"`);
    }
  });

  test("keeps the standard markup for sale, slugs, rank, tabs and contacts", () => {
    const window = { location: { href: "https://unqx.uz/AKR129", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    const script = fs.readFileSync(path.join(process.cwd(), "public/js/card-view.js"), "utf8");
    vm.runInNewContext(script, { window, document, URL });
    const options = { topBadge: { rank: 9 }, wall: { enabled: true } };
    const standard = window.CardView.renderCardView({ ...card, theme: "default_dark" }, options);
    const chess = window.CardView.renderCardView({ ...card, theme }, options);
    const withoutThemePaint = (html) => html
      .replace(/<div data-card-view[^>]*>/, "<div data-card-view>")
      .replace(/(<div class="unq-ref-card-overlay">)[\s\S]*?(<\/div>)/, "$1$2");

    expect(chess.match(/data-profile-slug-chip/g)).toHaveLength(3);
    expect(chess).toContain("unq-ref-sale-bubble");
    expect(chess).toContain("--theme-card-bg:#fff8ed");
    expect(withoutThemePaint(chess)).toBe(withoutThemePaint(standard));
  });
});
