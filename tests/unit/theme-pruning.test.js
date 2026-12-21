const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const express = require("express");
const request = require("supertest");
const { createThemeAssets } = require("../../src/services/theme-assets");
const { pruneStyles } = require("../../src/services/theme-bundle");
const { planPruning, applyPlan } = require("../../scripts/prune-deleted-themes.cjs");
const retirement = require("../../migrations/142_retire_deleted_card_themes");
const { PROFILE_THEMES } = require("../../src/services/profile");
const { THEME_CANVAS } = require("../../public/js/browser-theme");
const { findStaticThemePreset } = require("../../src/services/profile-editor-presets");

test("the production retirement list has no live preset, renderer, style, or admin swatch", async () => {
  const query = vi.fn();
  await retirement.up({ query });
  const [insert, [keys]] = query.mock.calls[0];
  expect(insert).toMatch(/INSERT INTO unqx_deleted_themes/);
  expect(new Set(keys).size).toBe(42);
  expect(keys).not.toContain("default_dark");
  const sources = [
    "public/js/card-view.js", "public/css/public-card.css", "public/js/admin-dashboard.js",
    "src/views/public/card.ejs", "src/views/public/slug-private.ejs", "prisma/schema.prisma",
  ].map((file) => fs.readFileSync(file, "utf8"));
  for (const key of keys) {
    expect(PROFILE_THEMES.has(key), key).toBe(false);
    expect(findStaticThemePreset(key), key).toBeNull();
    expect(THEME_CANVAS, key).not.toHaveProperty(key);
    const definition = new RegExp(`["']${key}["']|^\\s*${key}\\s*(?:\\:|$)`, "m");
    expect(sources.some((source) => definition.test(source)), key).toBe(false);
  }
});

test("retirement drops only the matching selector and unshared keyframes", () => {
  const css = pruneStyles(`
    :is([data-card-theme="a"], [data-card-theme="b"]) .name { color: white }
    @media (min-width: 400px) {
      [data-preview-theme="a"] { animation: move 1s, glow 3s }
    }
    [data-card-theme="b"], [data-page-theme="a"] { animation: glow 2s }
    @keyframes move { to { opacity: 0 } }
    @keyframes glow { to { opacity: 1 } }
  `, new Set(["a"]));
  expect(css).not.toContain('="a"');
  expect(css).toContain('[data-card-theme="b"]');
  expect(css).not.toContain("@media");
  expect(css).not.toContain("@keyframes move");
  expect(css).toContain("@keyframes glow");
});

test("rebuilds only for committed built-ins and denies retired artwork before express.static", async () => {
  const assets = createThemeAssets(path.resolve("public"));
  const app = express();
  app.use(assets.serve, express.static("public"));
  await assets.retire(["default_dark", "old_custom_theme", "golden_viper"]);
  expect(assets.version).toBe("");
  await Promise.all([assets.retire(["serpent_noir"]), assets.retire(["pony_magic", "polar_atlas"])]);
  const version = assets.version;
  expect(version).toBeTruthy();
  await assets.retire(["polar_atlas"]);
  expect(assets.version).toBe(version);
  await request(app).get("/assets/themes/serpent-noir/swatch.webp?v=old").expect(404);
  await request(app).head("/assets//themes/pony%2Dmagic/cover.webp").expect(404);
  await request(app).get("/assets/themes/cumulus/swatch.webp").expect(200);
  for (const file of ["/js/card-view.js", "/js/browser-theme.js", "/js/admin-dashboard.js", "/css/public-card.css"]) {
    const response = await request(app).get(file).expect(200);
    expect(response.text).not.toMatch(/serpent_noir|pony_magic|polar_atlas|renderAtlasFlight|\/pony-magic\//);
    expect(response.text).toContain("cumulus");
    await request(app).get(file).set("If-None-Match", response.headers.etag).expect(304);
    if (file === "/js/card-view.js") {
      const window = { location: { href: "https://unqx.uz/ABC123" } };
      const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
      vm.runInNewContext(response.text, { window, document, URL });
      const render = (theme) => window.CardView.renderCardView({ theme, name: "Тест", tariff: "premium", avatarFrame: "golden_viper" });
      expect(render("serpent_noir")).toContain('data-card-theme="default_dark"');
      expect(render("cumulus")).toContain('data-card-theme="cumulus"');
      expect(render("cumulus")).toContain("golden-viper");
    }
  }
});

test("local cleanup removes the preset, private tokens and owned artwork without touching other themes", () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "unqx-pruning-test-")));
  try {
    const copy = (file) => {
      const target = path.join(dir, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(file, target);
    };
    for (const file of [
      "public/js/card-view.js", "public/js/browser-theme.js", "public/js/admin-dashboard.js",
      "public/css/public-card.css", "public/assets/themes/pony-magic/swatch.webp", "public/assets/themes/cumulus/swatch.webp",
      "src/services/profile.js", "src/services/profile-editor-presets.js", "src/services/seasonal-themes.js",
      "src/views/public/card.ejs", "src/views/public/profile.ejs", "src/views/public/slug-private.ejs",
    ]) copy(file);
    expect(() => planPruning(dir, ["default_dark"])).toThrow();
    expect(planPruning(dir, ["../", "custom_1"]).removals).toEqual([]);
    const keys = ["pony_magic", "color_blue", "maftun", "arctic"];
    const plan = planPruning(dir, keys);
    expect(plan.removals).toEqual(["public/assets/themes/pony-magic/swatch.webp"]);
    const swatch = path.join(dir, plan.removals[0]);
    expect(fs.existsSync(swatch)).toBe(true);
    applyPlan(dir, plan);
    expect(fs.existsSync(swatch)).toBe(false);
    expect(fs.existsSync(path.join(dir, "public/assets/themes/cumulus/swatch.webp"))).toBe(true);
    for (const file of plan.writes.keys()) {
      const text = fs.readFileSync(path.join(dir, file), "utf8");
      expect(text).not.toMatch(/pony_magic|color_blue|maftunMotion|arctic/);
      expect(text).toContain("cumulus");
    }
    const again = planPruning(dir, keys);
    expect(again.writes.size).toBe(0);
    expect(again.removals).toEqual([]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("frame retirement removes artwork, styles and SVG renderers independently of the theme", async () => {
  const assets = createThemeAssets(path.resolve("public"));
  const app = express();
  app.use(assets.serve, express.static("public"));
  await assets.retire([], ["none", "spirit_cat", "dragon_orbit", "golden_viper", "chrome_ring"]);
  await request(app).get("/assets/frames/spirit-cat.webp?v=old").expect(404);
  await request(app).get("/assets/frames/golden-viper.webp").expect(404);
  await request(app).get("/assets/frames/twin-koi.webp").expect(200);
  await request(app).get("/assets/themes/phantom-garden/garden.webp").expect(200);
  for (const file of ["/js/card-view.js", "/css/public-card.css", "/css/admin-card-editor.css", "/css/profile-dashboard.css"]) {
    const { text } = await request(app).get(file).expect(200);
    expect(text).not.toMatch(/spirit[-_]cat|golden[-_]viper|dragon[-_]orbit|chrome[-_]ring/);
    if (file.includes("card-view")) {
      expect(text).toContain("phantom_garden");
      expect(text).toContain("twin_koi");
      expect(() => new vm.Script(text)).not.toThrow();
    }
  }
}, 15000);
