const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ejs = require("ejs");
const { getProfileEditorPresets } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const theme = "street_swing";
const card = { theme, slug: "AMR124", name: "Амир Камолов", tariff: "premium" };

describe("Street Swing theme", () => {
  test("registers alongside both illustrated Premium themes with a working preview", () => {
    const presets = getProfileEditorPresets().signatureThemes;
    for (const id of [theme, "manga_rush", "cherry_pop"]) {
      expect(presets.find((item) => item.id === id)?.premiumRequired).toBe(true);
    }
    const item = presets.find((preset) => preset.id === theme);
    expect(item.label).toBe("Street Swing");
    const assets = [...item.swatchStyle.matchAll(/url\(([^)]+)\)/g)].map(([, url]) => url);
    expect(assets).toHaveLength(2);
    for (const url of assets) expect(fs.existsSync(path.join("public", url))).toBe(true);
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
  });

  test("uses the matching canvas on the card, in the draft and on the locked page", async () => {
    const base = {
      cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
      siteLoader: false, resolveBrowserTheme,
    };
    const render = (view, data) => ejs.renderFile(path.join("src/views/public", view + ".ejs"), { ...base, ...data });
    for (const page of await Promise.all([
      render("card", { card, editorPreview: null }),
      render("card", { card, editorPreview: "draft" }),
      render("slug-private", { theme, slug: card.slug, ownerName: card.name }),
    ])) {
      expect(page).toContain('data-card-theme="street_swing"');
      expect(page).toContain('name="theme-color" content="#fff1d9"');
    }
  });

  test("confines the new artwork to the decorative overlay in the standard template", () => {
    const window = { location: { href: "https://unqx.uz/AMR124", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const options = { topBadge: { rank: 9 }, wall: { enabled: true } };
    const render = (theme) => window.CardView.renderCardView({ ...card, theme }, options)
      .replace(/<div data-card-view[^>]*>/, "");
    const html = render(theme);
    const decoration = /<svg class="swing-graffiti"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>/;
    expect(html).toMatch(decoration);
    expect(html.replace(decoration, "")).toBe(render("cherry_pop"));
  });
});
