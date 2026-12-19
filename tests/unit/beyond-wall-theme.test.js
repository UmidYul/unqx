const ejs = require("ejs");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const theme = "beyond_wall";
const card = { theme, slug: "AMR124", name: "Амир Камолов", tariff: "premium" };
const render = (view, props) => ejs.renderFile(`src/views/public/${view}.ejs`, {
  cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {},
  userSession: null, siteLoader: false, resolveBrowserTheme, ...props,
});

describe("Beyond Wall", () => {
  test("the editor lists one featured Premium preset and the card accepts its key", async () => {
    const themePresets = getProfileEditorPresets();
    const preset = themePresets.signatureThemes.find((item) => item.id === theme);
    expect(preset).toMatchObject({ label: "За стеной", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/beyond-wall/swatch.webp");
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    const editor = await render("profile", {
      themePresets, title: "UNQX", telegramBotUsername: "test_bot", reactivationWindowDays: 30,
    });
    const buttons = editor.match(/<button [^>]*data-theme="beyond_wall"[^>]*>/g);
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).not.toContain("data-profile-theme-collection-item");
  });

  test("uses the parchment canvas on public, draft and private pages", async () => {
    expect(resolveBrowserTheme(theme)).toEqual({ color: "#d6b98e", scheme: "light" });
    for (const html of await Promise.all([
      render("card", { card, editorPreview: null }),
      render("card", { card, editorPreview: "draft" }),
      render("slug-private", { theme, slug: card.slug, ownerName: card.name }),
    ])) {
      expect(html).toContain('data-card-theme="beyond_wall"');
      expect(html).toContain('name="theme-color" content="#d6b98e"');
    }
  });
});
