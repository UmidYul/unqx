const fs = require("node:fs");
const vm = require("node:vm");
const { findStaticThemePreset } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const key = "pearl_leopard";

describe("Pearl Leopard", () => {
  test("the Premium swatch, saved card and browser color use the same theme key", () => {
    const preset = findStaticThemePreset(key);
    expect(preset).toMatchObject({ label: "Леопард в жемчуге", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/pearl-leopard/swatch.webp");
    expect(preset.swatchStyle).toContain("/assets/themes/pearl-leopard/silk.webp");
    expect(CardUpsertSchema.shape.theme.parse(key)).toBe(key);
    expect(normalizeThemeByPlan(key, "premium")).toBe(key);
    expect(normalizeThemeByPlan(key, "none")).toBe("default_dark");
    expect(resolveBrowserTheme(key)).toEqual({ color: "#810815", scheme: "dark" });
  });

  test("preserves standard card markup with initials or a custom avatar frame", () => {
    const window = { location: { href: "https://unqx.uz/ABC123", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const render = (theme, options) => window.CardView.renderCardView({
      theme, slug: "ABC123", name: "Амир", tariff: "premium", ...options,
    }, { wall: { enabled: true } }).replace(/<div data-card-view[^>]*>/, "");
    for (const options of [{}, { avatarUrl: "/brand/default-avatar.svg", avatarFrame: "chrome_ring", showBranding: false }]) {
      const standard = render("ruby_carpet", options)
        .replace('data-avatar-frame-theme="ruby-carpet"', 'data-avatar-frame-theme="pearl-leopard"');
      expect(render(key, options)).toBe(standard);
    }
  });
});
