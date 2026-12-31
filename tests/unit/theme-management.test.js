const ejs = require("ejs");
const { prisma } = require("../../src/db/prisma");
const { CardUpsertSchema } = require("../../src/validation/card");
const { normalizeThemeByPlan, normalizeAvatarFrameByPlan } = require("../../src/services/profile");
const { getProfileEditorPresetsWithDisplayNames, listAdminVisualStyles } = require("../../src/services/profile-editor-presets");
const {
  previewThemeDeletion, deleteThemePermanently, previewThemeDeletions, deleteThemesPermanently,
} = require("../../src/services/theme-deletion");
const { previewFrameDeletions, deleteFramesPermanently } = require("../../src/services/frame-deletion");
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
  let deletedFrames;

  beforeEach(() => {
    changes = [];
    deleted = [];
    deletedFrames = [];
    prisma.$queryRaw = async (strings) => {
      const sql = strings.join(" ");
      if (sql.includes("FROM unqx_theme_access")) return [];
      if (sql.includes("SELECT frame_key AS key")) return deletedFrames.map((key) => ({ key }));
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

  test.each([
    ["ruby_carpet", "#650e1a"], ["carbon_graphite", "#101112"], ["serpent_noir", "#000000"], ["vice_city", "#10091c"],
    ["street_lens", "#080d0c"], ["intaglio", "#faf8f1"], ["cumulus", "#205478"],
    ["newsprint", "#f2f0eb"],
    ["one_win", "#002533"],
    ["star_bolt", "#e9f8fc"],
    ["celestial_fresco", "#fffaf0"],
    ["crimson_script", "#0b0809"],
    ["spider_verse", "#100f19"],
    ["thunderstrike", "#041727"],
    ["mr_krabs", "#10132b"],
    ["phantom_garden", "#050a11"],
    ["suzuka_26", "#0e0c0d"],
    ["pony_magic", "#ffdfed"],
  ])("%s renders as a standard Premium card, including draft and password views", async (theme, color) => {
    const card = { theme, slug: "AMR124", name: "Амир", tariff: "premium" };
    expect(CardUpsertSchema.shape.theme.parse(theme)).toBe(theme);
    expect(normalizeThemeByPlan(theme, "premium")).toBe(theme);
    expect(normalizeThemeByPlan(theme, "none")).toBe("default_dark");
    for (const view of ["card", "slug-private"]) {
      const html = await ejs.renderFile(`src/views/public/${view}.ejs`, {
        ...base, card, theme, slug: card.slug, ownerName: card.name, editorPreview: "draft",
      });
      expect(html).toContain(`data-card-theme="${theme}"`);
      expect(html).toContain(`name="theme-color" content="${color}"`);
    }
  });

  test.each(["spirit_cat", "sakura_bloom", "twin_koi", "star_compass", "race_bolt"])(
    "%s works with another theme and cannot be reselected once retired", async (avatarFrame) => {
      expect(normalizeAvatarFrameByPlan(avatarFrame, "premium")).toBe(avatarFrame);
      expect(normalizeAvatarFrameByPlan(avatarFrame, "none")).toBe("none");
      const html = await ejs.renderFile("src/views/public/slug-private.ejs", {
        ...base, theme: "arctic", avatarFrame, slug: "ABC123", ownerName: "Алия",
      });
      expect(html).toContain(`data-avatar-frame="${avatarFrame}"`);
      const editor = () => getProfileEditorPresetsWithDisplayNames({ selectedFrame: avatarFrame });
      const frame = (await editor()).avatarFrames.find(f => f.id === avatarFrame);
      expect(frame).toMatchObject({ premiumRequired: true, image: "/assets/frames/" + avatarFrame.replaceAll("_", "-") + ".webp" });
      deletedFrames.push(avatarFrame);
      expect((await editor()).avatarFrames.some(f => f.id === avatarFrame)).toBe(false);
      const admin = await listAdminVisualStyles();
      expect(admin.frames.some(f => f.key === avatarFrame)).toBe(false);
      expect(admin.themes.some(t => t.key === "phantom_garden")).toBe(true);
    },
  );

  test("only confirmed frames can be removed and the blank choice is protected", async () => {
    for (const ids of [[], ["none"], ["twin_koi", "twin_koi"]]) {
      await expect(previewFrameDeletions(ids)).rejects.toMatchObject({ status: 400 });
    }
    await expect(previewFrameDeletions(["phantom_garden"])).rejects.toMatchObject({ status: 404 });
    const frame = { id: "spirit_cat", confirmKey: "spirit_cat", expectedCount: 2 };
    await expect(deleteFramesPermanently([{ ...frame, id: "none", confirmKey: "none" }])).rejects.toMatchObject({ status: 400 });
    await expect(deleteFramesPermanently([{ ...frame, confirmKey: "twin_koi" }])).rejects.toMatchObject({ status: 400 });
    await expect(deleteFramesPermanently([{ ...frame, expectedCount: -1 }])).rejects.toMatchObject({ status: 400 });
    expect(changes).toHaveLength(0);
    await expect(deleteFramesPermanently([{ ...frame, expectedCount: 1 }])).rejects.toMatchObject({ status: 409 });
    expect(changes.join(" ")).not.toContain("DELETE FROM unqx_visual_style_labels");
    await expect(deleteFramesPermanently([frame])).resolves.toEqual([{ key: "spirit_cat", count: 2 }]);
    expect(changes.join(" ")).toContain("UPDATE profile_cards SET avatar_frame = 'none'");
    expect(changes.join(" ")).toContain("DELETE FROM unqx_visual_style_labels WHERE style_kind = 'frame'");
    expect(changes.join(" ")).not.toMatch(/avatar_url|SET theme|DELETE FROM profile_cards/);
  });

  test("the golden snake is a separate Premium frame, even if the theme is removed", async () => {
    const avatarFrame = "golden_viper";
    expect(normalizeAvatarFrameByPlan(avatarFrame, "premium")).toBe(avatarFrame);
    expect(normalizeAvatarFrameByPlan(avatarFrame, "none")).toBe("none");
    deleted.push("serpent_noir");
    const editor = await getProfileEditorPresetsWithDisplayNames();
    expect(editor.signatureThemes.some(t => t.id === "serpent_noir")).toBe(false);
    expect(editor.avatarFrames.find(f => f.id === avatarFrame)).toMatchObject({ label: "Золотая змея", premiumRequired: true });
    const catalog = await listAdminVisualStyles();
    expect(catalog.frames.find(f => f.key === avatarFrame)?.kind).toBe("frame");
    await expect(previewThemeDeletion(avatarFrame)).rejects.toMatchObject({ status: 404 });
    const html = await ejs.renderFile("src/views/public/slug-private.ejs", {
      ...base, theme: "arctic", avatarFrame, slug: "ABC123", ownerName: "Алия",
    });
    expect(html).toContain('data-avatar-frame="golden_viper"');
  });

  test("the admin page keeps the catalog and confirmation but drops the builder and its renderer", async () => {
    const html = await ejs.renderFile("src/views/admin/dashboard.ejs", {
      ...base, adminSession: { role: "admin" }, activeTab: "themes", query: {},
    });
    expect(html).toContain('id="visual-style-labels-list"');
    expect(html).toContain('id="theme-deletion-dialog"');
    expect(html).toContain('id="theme-selection-dialog"');
    expect(html).toContain('id="theme-access-dialog"');
    expect(html).not.toMatch(/theme-builder|theme-create-open|theme-configs-list|\/js\/card-view\.js|\/css\/public-card\.css/);
  });

  test("grants filter built-in, color and custom themes, including an already selected theme", async () => {
    const query = prisma.$queryRaw;
    const restricted = ["star_bolt", "color_red", "custom_1"];
    prisma.$queryRaw = async (strings, ...args) => strings.join("").includes("FROM unqx_theme_access")
      ? (args[0] === "allowed" ? [] : restricted.map(key => ({ key })))
      : query(strings, ...args);
    for (const ownerId of [null, "other", "allowed"]) {
      const editor = await getProfileEditorPresetsWithDisplayNames({ ownerId, selectedTheme: "star_bolt" });
      const keys = [...editor.signatureThemes, ...editor.colorThemes].map(item => item.id);
      expect(keys).toContain("default_dark");
      for (const key of restricted) expect(keys.includes(key)).toBe(ownerId === "allowed");
    }
    const { themes } = await listAdminVisualStyles();
    expect(themes.filter(item => item.restricted).map(item => item.key).sort()).toEqual(restricted.sort());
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
    expect(editor).toEqual(expect.arrayContaining(["default_dark", "street_swing", "custom_1"]));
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
    expect(changes.join(" ")).toContain("INSERT INTO unqx_deleted_themes");
    expect(changes.join(" ")).toContain("DELETE FROM seasonal_themes");
    expect(changes.join(" ")).toContain("DELETE FROM profile_seasonal_themes");
    expect(changes.join(" ")).not.toContain("UPDATE profile_cards");
  });

  test("a mixed selection previews without writes and commits in one transaction", async () => {
    const ids = ["winter_2027", "carbon_graphite", "10"];
    const preview = await previewThemeDeletions(ids);
    expect(preview.map(({ id }) => id)).toEqual(ids);
    expect(preview.map(({ key }) => key)).toEqual(["winter_2027", "carbon_graphite", "custom_1"]);
    expect(changes).toHaveLength(0);
    prisma.$transaction = vi.fn(prisma.$transaction);
    const request = preview.map(({ id, key, count }) => ({ id, confirmKey: key, expectedCount: count }));
    await expect(deleteThemesPermanently(request)).resolves.toHaveLength(3);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(changes.filter((q) => q.includes("UPDATE profile_cards"))).toHaveLength(2);
    expect(changes.join(" ")).toContain("DELETE FROM seasonal_themes");
    expect(changes.join(" ")).toContain("DELETE FROM unqx_theme_configs");
  });

  test("a selection cannot bypass protection or per-theme confirmation", async () => {
    const regular = { id: "carbon_graphite", confirmKey: "carbon_graphite", expectedCount: 2 };
    for (const invalid of [[], [regular, regular], [regular, { id: "default_dark" }], [null]]) {
      await expect(deleteThemesPermanently(invalid)).rejects.toMatchObject({ status: 400 });
    }
    await expect(previewThemeDeletions(["chrome_ring"])).rejects.toMatchObject({ status: 404 });
    await expect(deleteThemesPermanently([{ ...regular, confirmKey: "linen" }])).rejects.toMatchObject({ status: 400 });
    expect(changes).toHaveLength(0);
    await expect(deleteThemesPermanently([regular, { id: "linen", confirmKey: "linen", expectedCount: 1 }]))
      .rejects.toMatchObject({ status: 409 });
  });
});
