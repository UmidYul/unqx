const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ejs = require("ejs");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");

const theme = "doomsday_2026";
const card = { theme, name: "Амир Каримов", slug: "AKR129", tariff: "premium", buttons: [] };
const locals = { resolveBrowserTheme, cspNonce: "nonce", csrfToken: "test", assetVersion: "test", userSession: null };
const render = (view, options) => ejs.renderFile(path.join(__dirname, "../../src/views/public", view + ".ejs"), {
  ...locals, ...options,
});

describe("Doomsday 2026", () => {
  test("is a featured Premium theme accepted when saving a card", async () => {
    const themePresets = getProfileEditorPresets();
    expect(themePresets.signatureThemes.find((item) => item.id === theme))
      .toMatchObject({ label: "Doomsday 2026", premiumRequired: true });
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");

    const profile = await render("profile", {
      themePresets, title: "UNQX", telegramBotUsername: "unqx_bot", reactivationWindowDays: 30,
    });
    const tile = profile.match(/<button[^>]*data-theme="doomsday_2026"[^>]*>[\s\S]*?<\/button>/)?.[0];
    expect(tile).toContain("doomsday-2026/doom.svg");
    expect(tile).not.toContain("data-profile-theme-collection-item");
  });

  test("loads the light theme on published and locked pages and supports switching from a different draft", async () => {
    for (const html of [await render("card", { card }), await render("slug-private", { theme })]) {
      expect(html).toContain(`data-card-theme="${theme}"`);
      expect(html).toContain('name="color-scheme" content="light"');
      expect(html).toContain("/css/doomsday-2026.css");
    }
    const other = { ...card, theme: "default_dark" };
    expect(await render("card", { card: other })).not.toContain("/css/doomsday-2026.css");
    expect(await render("card", { card: other, editorPreview: "draft" })).toContain("/css/doomsday-2026.css");
  });

  test("keeps the illustration decorative and pauses the effects in hidden tabs", () => {
    const window = { location: { href: "https://unqx.uz/AKR129", origin: "https://unqx.uz" } };
    const listeners = {};
    const classList = { toggle: vi.fn() };
    const document = {
      documentElement: { classList }, hidden: false,
      addEventListener: (event, fn) => { listeners[event] = fn; },
    };
    vm.runInNewContext(fs.readFileSync(require.resolve("../../public/js/card-view.js"), "utf8"), { window, document, URL });
    const html = window.CardView.renderCardView(card, { wall: { enabled: true }, topBadge: { rank: 9 } });
    expect(html).toContain('class="doomsday-panel" aria-hidden="true"');
    expect(html).toContain('data-card-tab="posts"');
    expect(html).toContain("Топ #9 этой недели");
    expect(html).toContain("data-save-contact");
    expect(window.CardView.renderCardView({ ...card, theme: "default_dark" })).not.toContain("doomsday-panel");
    expect(classList.toggle).toHaveBeenCalledWith("doomsday-motion-paused", false);
    document.hidden = true;
    listeners.visibilitychange();
    expect(classList.toggle).toHaveBeenCalledWith("doomsday-motion-paused", true);
  });
});
