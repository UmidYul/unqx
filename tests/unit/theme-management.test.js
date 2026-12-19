const ejs = require("ejs");
const { prisma } = require("../../src/db/prisma");
const { CardUpsertSchema } = require("../../src/validation/card");
const { normalizeThemeByPlan } = require("../../src/services/profile");
const { getProfileEditorPresetsWithDisplayNames, listAdminVisualStyles } = require("../../src/services/profile-editor-presets");
const { previewThemeDeletion, deleteThemePermanently } = require("../../src/services/theme-deletion");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const base = {
  cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
  siteLoader: false, resolveBrowserTheme,
};

describe("Card theme management", () => {
  const originalQuery = prisma.$queryRaw;
  const originalTransaction = prisma.$transaction;
  let changes;
  let deleted;

  beforeEach(() => {
    changes = [];
    deleted = [];
    prisma.$queryRaw = async (strings) => {
      const sql = strings.join(" ");
      if (sql.includes("unqx_deleted_themes")) return deleted.map((key) => ({ key }));
      if (sql.includes("count(*)")) return [{ count: 2 }];
      if (sql.includes("FROM seasonal_themes")) return [{ theme_key: "winter_2027" }];
      if (sql.includes("unqx_theme_configs")) return [{ id: 10, key: "custom_1", title: "Custom", status: "active" }];
      if (sql.includes("unqx_visual_style_labels")) return [{ styleKind: "theme", styleKey: "ruby_carpet", isActive: false }];
      throw new Error(sql);
    };
    prisma.$transaction = (fn) => fn({
      $queryRaw: prisma.$queryRaw,
      async $executeRaw(strings) {
        const sql = strings.join(" ").trim();
        changes.push(sql);
        return /UPDATE profile_cards|DELETE FROM profile_seasonal_themes/.test(sql) ? 2 : 1;
      },
    });
  });

  afterEach(() => {
    prisma.$queryRaw = originalQuery;
    prisma.$transaction = originalTransaction;
  });

  test("Ruby Carpet renders as a standard Premium card, including draft and password views", async () => {
    const theme = "ruby_carpet";
    const card = { theme, slug: "AMR124", name: "Амир", tariff: "premium" };
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    for (const view of ["card", "slug-private"]) {
      const html = await ejs.renderFile(`src/views/public/${view}.ejs`, {
        ...base, card, theme, slug: card.slug, ownerName: card.name, editorPreview: "draft",
      });
      expect(html).toContain('data-card-theme="ruby_carpet"');
      expect(html).toContain('name="theme-color" content="#650e1a"');
    }
  });

  test("the admin page keeps the catalog and confirmation but drops the builder and its renderer", async () => {
    const html = await ejs.renderFile("src/views/admin/dashboard.ejs", {
      ...base, adminSession: { role: "admin" }, activeTab: "themes", query: {},
    });
    expect(html).toContain('id="visual-style-labels-list"');
    expect(html).toContain('id="theme-deletion-dialog"');
    expect(html).not.toMatch(/theme-builder|theme-create-open|theme-configs-list|\/js\/card-view\.js|\/css\/public-card\.css/);
  });

  test("a paused selection stays visible to its owner, a deleted preset disappears from both lists", async () => {
    const selected = { selectedTheme: "ruby_carpet" };
    const names = async (options) => {
      const editor = await getProfileEditorPresetsWithDisplayNames(options);
      return [...editor.signatureThemes, ...editor.colorThemes].map((item) => item.id);
    };
    expect(await names()).not.toContain("ruby_carpet");
    expect(await names(selected)).toContain("ruby_carpet");
    deleted = ["ruby_carpet", "color_blue"];
    const editor = await names(selected);
    const admin = await listAdminVisualStyles();
    for (const key of deleted) {
      expect(editor).not.toContain(key);
      expect(admin.themes.some((item) => item.key === key)).toBe(false);
    }
    expect(editor).toEqual(expect.arrayContaining(["default_dark", "soviet_carpet", "custom_1"]));
    expect(admin.frames.length).toBeGreaterThan(0);
  });

  test("a missing migration preserves catalog reads but prevents deletion of a built-in theme", async () => {
    const query = prisma.$queryRaw;
    prisma.$queryRaw = (strings, ...values) => {
      if (strings.join("").includes("unqx_deleted_themes")) throw Object.assign(new Error(), { code: "42P01" });
      return query(strings, ...values);
    };
    expect((await listAdminVisualStyles()).themes.some(({ key }) => key === "ruby_carpet")).toBe(true);
    await expect(deleteThemePermanently("ruby_carpet", { confirmKey: "ruby_carpet", expectedCount: 2 }))
      .rejects.toMatchObject({ code: "42P01" });
    expect(changes).toHaveLength(0);
  });

  test("rejects default, unknown, repeated and unconfirmed deletions before mutation", async () => {
    await expect(deleteThemePermanently("default_dark", {})).rejects.toMatchObject({ status: 400 });
    await expect(previewThemeDeletion("chrome_ring")).rejects.toMatchObject({ status: 404 });
    await expect(deleteThemePermanently("ruby_carpet", {})).rejects.toMatchObject({ status: 400 });
    deleted = ["ruby_carpet"];
    await expect(previewThemeDeletion("ruby_carpet")).rejects.toMatchObject({ status: 404 });
    expect(changes).toHaveLength(0);
  });

  test("checks the impact and resets only the selected regular theme", async () => {
    const { key, count } = await previewThemeDeletion("ruby_carpet");
    expect(count).toBe(2);
    await deleteThemePermanently(key, { confirmKey: key, expectedCount: count });
    expect(changes.join(" ")).toContain("INSERT INTO unqx_deleted_themes");
    expect(changes.join(" ")).toContain("UPDATE profile_cards SET theme = 'default_dark', custom_color = NULL");
    expect(changes.join(" ")).not.toMatch(/DELETE FROM (profile_cards|seasonal_themes|unqx_theme_configs)/);
  });

  test("a stale count aborts the transaction", async () => {
    await expect(deleteThemePermanently("linen", { confirmKey: "linen", expectedCount: 1 }))
      .rejects.toMatchObject({ status: 409 });
  });

  test("deletes custom data by numeric ID, including the stored configuration", async () => {
    await deleteThemePermanently("10", { confirmKey: "custom_1", expectedCount: 2 });
    expect(changes.join(" ")).toContain("DELETE FROM unqx_theme_configs WHERE id");
  });

  test("removing a season leaves the owner's base card untouched", async () => {
    await deleteThemePermanently("winter_2027", { confirmKey: "winter_2027", expectedCount: 2 });
    expect(changes.join(" ")).toContain("DELETE FROM seasonal_themes");
    expect(changes.join(" ")).toContain("DELETE FROM profile_seasonal_themes");
    expect(changes.join(" ")).not.toContain("UPDATE profile_cards");
  });
});
