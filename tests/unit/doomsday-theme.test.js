const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ejs = require("ejs");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { isSeasonalTheme, listSeasonalThemes } = require("../../src/services/seasonal-themes");
const { prisma } = require("../../src/db/prisma");

const theme = "doomsday_2026";
const card = { theme, seasonalTheme: theme, name: "Амир Каримов", slug: "AKR129", tariff: "none", buttons: [] };
const locals = { resolveBrowserTheme, cspNonce: "nonce", csrfToken: "test", assetVersion: "test", userSession: null };
const render = (view, options) => ejs.renderFile(path.join(__dirname, "../../src/views/public", view + ".ejs"), {
  ...locals, ...options,
});

describe("Doomsday 2026", () => {
  test("appears beside Winter as a free season only, never as a permanent Premium theme", async () => {
    expect(isSeasonalTheme(theme)).toBe(true);
    const query = prisma.$queryRaw;
    prisma.$queryRaw = vi.fn().mockResolvedValue([
      { key: theme, active: true, selected: true },
      { key: "winter_2027", active: true, selected: false },
    ]);
    try {
      const items = await listSeasonalThemes();
      expect(items).toMatchObject([
        { key: theme, title: "Doomsday 2026", selected: true },
        { key: "winter_2027", title: "Зима 2027", selected: false },
      ]);
      expect(fs.existsSync(path.join(__dirname, "../../public", items[0].coverUrl))).toBe(true);
    } finally {
      prisma.$queryRaw = query;
    }
    const themePresets = getProfileEditorPresets();
    expect(themePresets.signatureThemes.some((item) => item.id === theme)).toBe(false);
    expect(CardUpsertSchema.shape.theme.safeParse(theme).success).toBe(false);
    expect(normalizeThemeByPlan(theme, "premium")).toBe("default_dark");

    const profile = await render("profile", {
      themePresets, title: "UNQX", telegramBotUsername: "unqx_bot", reactivationWindowDays: 30,
    });
    expect(profile).toContain('id="profile-seasonal-theme-list"');
    expect(profile).not.toContain('data-theme="doomsday_2026"');
  });

  test("renders a green seasonal card for free users without snow", async () => {
    for (const html of [await render("card", { card }), await render("card", { card, editorPreview: "draft" }),
      await render("slug-private", { theme })]) {
      expect(html).toContain(`data-card-theme="${theme}"`);
      expect(html).toContain('name="theme-color" content="#113a1e"');
      expect(html).toContain('name="color-scheme" content="dark"');
      expect(html).toContain("/css/doomsday-2026.css");
      expect(html).not.toContain("winter-2027.css");
      expect(html).not.toContain("data-seasonal-card-snow");
      expect(html).not.toContain("/js/site-snow.js");
    }
  });

  test("requires an active seasonal selection even on Premium cards", async () => {
    for (const seasonalTheme of [null, "winter_2027"]) {
      const html = await render("card", { card: { ...card, tariff: "premium", seasonalTheme } });
      expect(html).toContain('data-card-theme="default_dark"');
      expect(html).not.toContain("/css/doomsday-2026.css");
    }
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
    expect(window.CardView.renderCardView({ ...card, seasonalTheme: null })).not.toContain("doomsday-panel");
    expect(classList.toggle).toHaveBeenCalledWith("doomsday-motion-paused", false);
    document.hidden = true;
    listeners.visibilitychange();
    expect(classList.toggle).toHaveBeenCalledWith("doomsday-motion-paused", true);
  });
});
