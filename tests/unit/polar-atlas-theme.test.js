const fs = require("node:fs");
const vm = require("node:vm");
const { findStaticThemePreset } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const key = "polar_atlas";

describe("Polar Atlas", () => {
  test("the editor, plan check, schema and public view agree on the Premium preset", () => {
    const preset = findStaticThemePreset(key);
    expect(preset).toMatchObject({ label: "Полярный атлас", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/polar-atlas/swatch.webp");
    expect(CardUpsertSchema.shape.theme.parse(key)).toBe(key);
    expect(normalizeThemeByPlan(key, "premium")).toBe(key);
    expect(normalizeThemeByPlan(key, "none")).toBe("default_dark");
    expect(resolveBrowserTheme(key)).toEqual({ color: "#d3c9ab", scheme: "light" });
  });

  test("the decorative plane follows the printed path without changing the profile or its custom frame", () => {
    const window = { location: { href: "https://unqx.uz/ABC123", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const render = (theme, options) => window.CardView.renderCardView({
      theme, slug: "ABC123", name: "Амир", tariff: "premium", ...options,
    }, { wall: { enabled: true } }).replace(/<div data-card-view[^>]*>/, "");
    const flight = /<svg class="atlas-flight"[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>/;
    for (const options of [{}, { avatarUrl: "/brand/default-avatar.svg", avatarFrame: "chrome_ring", showBranding: false }]) {
      const markup = render(key, options);
      const svg = markup.match(flight)[0];
      const route = svg.match(/<path d="([^"]+)"/)[1];
      expect(svg).toContain(`offset-path:path('${route}')`);
      const standard = render("ruby_carpet", options)
        .replace('data-avatar-frame-theme="ruby-carpet"', 'data-avatar-frame-theme="polar-atlas"');
      expect(markup.replace(flight, "")).toBe(standard);
    }
  });
});
