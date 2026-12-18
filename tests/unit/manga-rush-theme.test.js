const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ejs = require("ejs");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const theme = "manga_rush";
const card = { theme, slug: "TMR124", name: "Тимур Юсупов", tariff: "premium" };
const render = (view, locals) => ejs.renderFile(path.join(process.cwd(), "src/views/public", view + ".ejs"), {
  cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
  siteLoader: false, resolveBrowserTheme, ...locals,
});

describe("Manga Rush theme", () => {
  test("is featured next to Cherry Pop with the same plan access", async () => {
    const themePresets = getProfileEditorPresets();
    expect(themePresets.signatureThemes.find((item) => item.id === theme))
      .toMatchObject({ label: "Manga Rush", premiumRequired: true });
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    const html = await render("profile", {
      themePresets, title: "UNQX", telegramBotUsername: "test_bot", reactivationWindowDays: 30,
    });
    for (const id of [theme, "cherry_pop"]) {
      const tiles = html.match(new RegExp('<button [^>]*data-theme="' + id + '"[^>]*>', "g"));
      expect(tiles).toHaveLength(1);
      expect(tiles[0]).toContain('data-premium-required="1"');
      expect(tiles[0]).not.toContain("data-profile-theme-collection-item");
    }
  });

  test("sets white paper on the public, draft and password screens", async () => {
    const pages = await Promise.all([
      render("card", { card, editorPreview: null }),
      render("card", { card, editorPreview: "draft" }),
      render("slug-private", { theme, slug: card.slug, ownerName: card.name }),
    ]);
    for (const html of pages) {
      expect(html).toContain('data-card-theme="manga_rush"');
      expect(html).toContain('name="theme-color" content="#ffffff"');
    }
  });

  test("uses the same profile markup with and without branding", () => {
    const window = { location: { href: "https://unqx.uz/TMR124", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    for (const showBranding of [true, false]) {
      const profile = {
        ...card, showBranding, avatarFrame: "chrome_ring", emojiBackgroundPack: "stars",
        buttons: [{ type: "telegram", label: "Написать", url: "https://t.me/example", isActive: true }],
      };
      const options = { topBadge: { rank: 9 }, wall: { enabled: true } };
      const html = window.CardView.renderCardView(profile, options);
      const standard = window.CardView.renderCardView({ ...profile, theme: "cherry_pop" }, options);
      const withoutPalette = (markup) => markup
        .replace(/<div data-card-view[^>]*>/, "")
        .replace(/data-avatar-frame-theme="(manga-rush|cherry-pop)"/, "");
      expect(html).toContain('data-card-theme="manga_rush"');
      expect(html).toContain('data-avatar-frame-theme="manga-rush"');
      expect(html.includes('class="unq-ref-brand"')).toBe(showBranding);
      expect(withoutPalette(html)).toBe(withoutPalette(standard));
    }
  });
});
