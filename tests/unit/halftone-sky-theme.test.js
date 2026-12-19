const fs = require("node:fs");
const vm = require("node:vm");
const { findStaticThemePreset } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const key = "halftone_sky";

describe("Halftone Sky", () => {
  test("the Premium preset and public renderer use the same theme key", () => {
    const preset = findStaticThemePreset(key);
    expect(preset).toMatchObject({ label: "Растровое небо", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/halftone-sky/swatch.webp");
    expect(preset.swatchStyle).toContain("/assets/themes/halftone-sky/bursts.svg");
    expect(CardUpsertSchema.shape.theme.parse(key)).toBe(key);
    expect(normalizeThemeByPlan(key, "premium")).toBe(key);
    expect(normalizeThemeByPlan(key, "none")).toBe("default_dark");
    expect(resolveBrowserTheme(key)).toEqual({ color: "#060606", scheme: "dark" });
  });

  test("the flares are decorative and switching themes restores the standard card", () => {
    const window = { location: { href: "https://unqx.uz/ABC123", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const render = (theme) => window.CardView.renderCardView({
      theme, slug: "ABC123", name: "Амир", tariff: "premium",
    }, { wall: { enabled: true } }).replace(/<div data-card-view[^>]*>/, "");
    const decoration = /<svg class="halftone-flares"[^>]*aria-hidden="true"[^>]*>[^]*?<\/svg>/;
    const printed = render(key);
    expect(printed).toMatch(decoration);
    expect(printed.replace(decoration, "")).toBe(render("ruby_carpet"));
  });
});
