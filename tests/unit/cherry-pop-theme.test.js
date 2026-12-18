const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ejs = require("ejs");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const theme = "cherry_pop";
const card = {
  theme,
  slug: "AMI124",
  slugs: ["AMI124", "KDM302", "AMN007"],
  slugSaleListings: { AMI124: { salePrice: 7777777 } },
  name: "Амина Каримова",
  role: "Иллюстратор",
  tariff: "premium",
  buttons: [{ type: "telegram", label: "Написать в Telegram", url: "https://t.me/example", isActive: true }],
};
const render = (view, props) => ejs.renderFile(path.join(process.cwd(), "src/views/public", view + ".ejs"), {
  cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
  siteLoader: false, resolveBrowserTheme, ...props,
});

describe("Cherry Pop theme", () => {
  test("offers the theme in the editor and enforces the regular Premium plan", async () => {
    const themePresets = getProfileEditorPresets();
    expect(themePresets.signatureThemes.find((item) => item.id === theme))
      .toMatchObject({ label: "Cherry Pop", premiumRequired: true });
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    const editor = await render("profile", {
      themePresets, title: "UNQX", telegramBotUsername: "test_bot", reactivationWindowDays: 30,
    });
    const button = editor.match(/<button [^>]*data-theme="cherry_pop"[^>]*>/g);
    expect(button).toHaveLength(1);
    expect(button[0]).toContain('data-premium-required="1"');
    expect(button[0]).not.toContain("data-profile-theme-collection-item");
  });

  test("uses the same theme for the public card, live preview and password prompt", async () => {
    const pages = await Promise.all([
      render("card", { card, editorPreview: null }),
      render("card", { card, editorPreview: "draft" }),
      render("slug-private", { theme, slug: card.slug, ownerName: card.name }),
    ]);
    for (const page of pages) {
      expect(page).toContain('data-card-theme="cherry_pop"');
      expect(page).toContain('name="theme-color" content="#65b5a7"');
    }
  });

  test("retains the standard card DOM including the avatar, badges, tabs and links", () => {
    const window = { location: { href: "https://unqx.uz/AMI124", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    const script = fs.readFileSync(path.join(process.cwd(), "public/js/card-view.js"), "utf8");
    vm.runInNewContext(script, { window, document, URL });
    const options = { topBadge: { rank: 9 }, wall: { enabled: true } };
    const standard = window.CardView.renderCardView({ ...card, theme: "default_dark" }, options);
    const cherry = window.CardView.renderCardView(card, options);
    const layout = (html) => html
      .replace(/<div data-card-view[^>]*>/, "<div data-card-view>")
      .replace(/(<div class="unq-ref-card-overlay">)[\s\S]*?(<\/div>)/, "$1$2");

    expect(cherry).toContain("--theme-card-bg:#fff9dd");
    expect(cherry).toContain('<div class="unq-ref-card-overlay"></div>');
    expect(layout(cherry)).toBe(layout(standard));
  });
});
