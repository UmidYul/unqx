const ejs = require("ejs");
const fs = require("node:fs");
const vm = require("node:vm");
const { findStaticThemePreset, getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const theme = "prism_nova";
const card = { theme, slug: "AMR124", name: "Амир Камолов", tariff: "premium" };
const renderPage = (view, props) => ejs.renderFile(`src/views/public/${view}.ejs`, {
  cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
  siteLoader: false, resolveBrowserTheme, ...props,
});

describe("Prism Nova", () => {
  test("shows the Premium swatch in the featured collection and accepts the key on save", async () => {
    const preset = findStaticThemePreset(theme);
    expect(preset).toMatchObject({ label: "Призма ночи", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/prism-nova/swatch.webp");
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    const html = await renderPage("profile", {
      themePresets: getProfileEditorPresets(), title: "UNQX", telegramBotUsername: "test_bot", reactivationWindowDays: 30,
    });
    const tiles = html.match(/<button [^>]*data-theme="prism_nova"[^>]*>/g);
    expect(tiles).toHaveLength(1);
    expect(tiles[0]).not.toContain("data-profile-theme-collection-item");
  });

  test("keeps dark color and scheme in public, draft and password views", async () => {
    expect(resolveBrowserTheme(theme)).toEqual({ color: "#10111c", scheme: "dark" });
    for (const page of await Promise.all([
      renderPage("card", { card, editorPreview: null }),
      renderPage("card", { card, editorPreview: "draft" }),
      renderPage("slug-private", { theme, slug: card.slug, ownerName: card.name }),
    ])) {
      expect(page).toContain('data-card-theme="prism_nova"');
      expect(page).toContain('name="theme-color" content="#10111c"');
    }
  });

  test("the decorative stars preserve the standard layout with a framed photo or initials", () => {
    const window = { location: { href: "https://unqx.uz/AMR124", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const render = (key, options) => window.CardView.renderCardView({ ...card, ...options, theme: key }, { wall: { enabled: true } })
      .replace(/<div data-card-view[^>]*>/, "");
    const stars = /<svg class="nova-stars"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>/;
    for (const options of [{}, { avatarUrl: "/brand/default-avatar.svg", avatarFrame: "chrome_ring", showBranding: false }]) {
      const markup = render(theme, options);
      expect(markup).toMatch(stars);
      const expected = render("ruby_carpet", options)
        .replace('data-avatar-frame-theme="ruby-carpet"', 'data-avatar-frame-theme="prism-nova"');
      expect(markup.replace(stars, "")).toBe(expected);
    }
  });
});
