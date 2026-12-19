const fs = require("node:fs");
const vm = require("node:vm");
const { findStaticThemePreset } = require("../../src/services/profile-editor-presets");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { CardUpsertSchema } = require("../../src/validation/card");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const key = "medusa_ink";

describe("Medusa Ink", () => {
  test("the editor, saved theme and browser share a Premium preset", () => {
    const preset = findStaticThemePreset(key);
    expect(preset).toMatchObject({ label: "Медуза Горгона", premiumRequired: true });
    expect(preset.swatchStyle).toContain("/assets/themes/medusa-ink/swatch.webp");
    expect(CardUpsertSchema.shape.theme.parse(key)).toBe(key);
    expect(normalizeThemeByPlan(key, "premium")).toBe(key);
    expect(normalizeThemeByPlan(key, "none")).toBe("default_dark");
    expect(resolveBrowserTheme(key)).toEqual({ color: "#080a06", scheme: "dark" });
  });

  test("one decorative panel follows the profile text and leaves the avatar and controls intact", () => {
    const window = { location: { href: "https://unqx.uz/ABC123", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    vm.runInNewContext(fs.readFileSync("public/js/card-view.js", "utf8"), { window, document, URL });
    const render = (theme, options) => window.CardView.renderCardView({
      theme, slug: "ABC123", name: "Амир", tariff: "premium", ...options,
    }, { wall: { enabled: true } }).replace(/<div data-card-view[^>]*>/, "");
    const panel = /<div class="medusa-panel" aria-hidden="true">[\s\S]*?<\/div>/;
    for (const options of [{ bio: "Рисую комиксы" }, { avatarUrl: "/brand/default-avatar.svg", avatarFrame: "chrome_ring", showBranding: false }]) {
      const markup = render(key, options);
      const position = markup.search(panel);
      const text = markup.indexOf(options.bio || 'class="unq-ref-name"');
      expect(text).toBeGreaterThan(-1);
      expect(position).toBeGreaterThan(text);
      expect(position).toBeLessThan(markup.indexOf('class="unq-ref-social-stats"'));
      const standard = render("ruby_carpet", options)
        .replace('data-avatar-frame-theme="ruby-carpet"', 'data-avatar-frame-theme="medusa-ink"');
      expect(markup.replace(panel, "")).toBe(standard);
    }
  });
});
