const fs = require("node:fs");
const vm = require("node:vm");
const ejs = require("ejs");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const theme = "sky_etching";
const card = { theme, slug: "AMR124", name: "Амир", tariff: "premium" };
const render = (view, input) => ejs.renderFile(`src/views/public/${view}.ejs`, {
  cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
  siteLoader: false, resolveBrowserTheme, ...input,
});

describe("Sky Etching", () => {
  test("appears once in featured themes and follows regular Premium access", async () => {
    const themePresets = getProfileEditorPresets();
    const item = themePresets.signatureThemes.find((preset) => preset.id === theme);
    expect(item).toMatchObject({ label: "Небесная гравюра", premiumRequired: true });
    expect(item.swatchStyle).toContain("sky-etching/swatch.webp");
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    const editor = await render("profile", {
      themePresets, title: "UNQX", telegramBotUsername: "test_bot", reactivationWindowDays: 30,
    });
    const choices = editor.match(/<button [^>]*data-theme="sky_etching"[^>]*>/g);
    expect(choices).toHaveLength(1);
    expect(choices[0]).not.toContain("data-profile-theme-collection-item");
  });

  test("uses the same sky color on public, draft and private cards", async () => {
    for (const page of await Promise.all([
      render("card", { card, editorPreview: null }),
      render("card", { card, editorPreview: "draft" }),
      render("slug-private", { theme, slug: card.slug, ownerName: card.name }),
    ])) {
      expect(page).toContain('data-card-theme="sky_etching"');
      expect(page).toContain('name="theme-color" content="#21539b"');
    }
  });

  test("only adds an accessible decorative layer to the shared card layout", () => {
    const window = { location: { href: "https://unqx.uz/AMR124", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const markup = (key) => window.CardView.renderCardView({ ...card, theme: key }, { wall: { enabled: true } })
      .replace(/<div data-card-view[^>]*>/, "");
    const flock = /<svg class="etching-flock"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>/;
    expect(markup(theme)).toMatch(flock);
    expect(markup(theme).replace(flock, "")).toBe(markup("ruby_carpet"));
  });
});
