const fs = require("node:fs");
const vm = require("node:vm");
const { findStaticThemePreset } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const key = "jade_cat";

describe("Jade Cat", () => {
  test("the editor, plan check, schema and browser use the same Premium preset", () => {
    const preset = findStaticThemePreset(key);
    expect(preset).toMatchObject({ label: "Изумрудная заводь", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/jade-cat/swatch.webp");
    expect(CardUpsertSchema.shape.theme.parse(key)).toBe(key);
    expect(normalizeThemeByPlan(key, "premium")).toBe(key);
    expect(normalizeThemeByPlan(key, "none")).toBe("default_dark");
    expect(resolveBrowserTheme(key)).toEqual({ color: "#052e29", scheme: "dark" });
  });

  test("the scene is decorative and switching themes preserves the standard avatar and controls", () => {
    const window = { location: { href: "https://unqx.uz/ABC123", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const render = (theme, options) => window.CardView.renderCardView({
      theme, slug: "ABC123", name: "Амир", tariff: "premium", ...options,
    }, { wall: { enabled: true } }).replace(/<div data-card-view[^>]*>/, "");
    const scene = /<div class="pond-scene" aria-hidden="true">[\s\S]*?<\/div>/;
    for (const options of [{}, { avatarUrl: "/brand/default-avatar.svg", avatarFrame: "chrome_ring", showBranding: false }]) {
      const markup = render(key, options);
      expect(markup).toMatch(scene);
      expect(markup).toContain('class="pond-ring"');
      const standard = render("ruby_carpet", options)
        .replace('data-avatar-frame-theme="ruby-carpet"', 'data-avatar-frame-theme="jade-cat"');
      expect(markup.replace(scene, "")).toBe(standard);
    }
  });
});
