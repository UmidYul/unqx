const { test, expect } = require("@playwright/test");
const path = require("node:path");
const ejs = require("ejs");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const origin = "http://unqx.test";

async function render(page, view, pathname, data, api) {
  const html = await ejs.renderFile(`src/views/${view}.ejs`, {
    publicSettings: {}, cspNonce: "test", csrfToken: "test", assetVersion: "test",
    userSession: null, resolveBrowserTheme, siteLoader: false, ...data,
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === pathname) return route.fulfill({ contentType: "text/html", body: html });
    if (api && url.pathname.startsWith("/api/")) return api(route, url.pathname);
    if (!/^\/(assets|css|js|brand|images|vendor)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
}

test("Graphite moves only the reflection and respects reduced motion", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    editorPreview: "draft",
    card: { slug: "ABC123", name: "Амир Камолов", theme: "carbon_graphite", tariff: "premium" },
  });
  await page.goto(origin + "/ABC123");
  const overlay = page.locator(".unq-ref-card-overlay");
  const reflection = () => overlay.evaluate(el => getComputedStyle(el, "::before").animationName);
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(reflection).toBe("graphite-reflection");
    const [start, middle, end] = await overlay.evaluate(async el => {
      await document.fonts.ready;
      const effect = document.getAnimations().find(a => a.animationName === "graphite-reflection");
      effect.pause();
      return [0, 0.39, 0.999].map(phase => {
        effect.currentTime = phase * effect.effect.getTiming().duration;
        const profile = [".unq-ref-avatar-wrap", ".unq-ref-name", ".unq-ref-save"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        return { profile, opacity: getComputedStyle(el, "::before").opacity };
      });
    });
    expect(start.opacity).toBe("0");
    expect(middle.opacity).toBe("1");
    expect(middle.profile).toEqual(start.profile);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(reflection).toBe("none");
    await expect(overlay).toHaveCSS("background-image", /graphite\.webp/);
  }
});

test("Serpent Noir and Golden Viper can be selected and animated independently", async ({ page }) => {
  const card = { slug: "ABC123", name: "Алия", tariff: "premium", theme: "serpent_noir" };
  await render(page, "public/card", "/ABC123", { card, editorPreview: "draft" });
  await page.goto(origin + "/ABC123");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.locator(".unq-ref-card-overlay")).toHaveCSS("background-image", /coils\.webp/);
  await expect(page.locator(".unq-ref-avatar-frame")).toHaveCount(0);

  for (const theme of ["serpent_noir", "arctic"]) {
    await render(page, "public/card", "/" + theme, {
      editorPreview: "draft", card: { ...card, theme, avatarFrame: "golden_viper" },
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(origin + "/" + theme);
    const frame = page.locator('.unq-ref-avatar-frame[data-avatar-frame="golden_viper"]');
    await expect(frame).toHaveCSS("background-image", /golden-viper\.webp/);
    const effects = () => page.evaluate(() => document.getAnimations().map(a => a.animationName)
      .filter(name => ["serpent-light", "viper-gleam"].includes(name)).sort());
    await expect.poll(effects).toEqual(theme === "arctic" ? ["viper-gleam"] : ["serpent-light", "viper-gleam"]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(effects).toEqual([]);
    await expect(frame).toBeVisible();
  }
});

test("Vice City keeps the comic panels proportional and the flight outside the reading area", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Тимур", theme: "vice_city", tariff: "premium" },
    topBadge: { rank: 3 },
    wall: { enabled: true, items: [{ id: "post", content: "Летний сет" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".unq-ref-card-overlay");
  const bay = page.locator(".vice-bay");
  const effects = () => page.evaluate(() => document.getAnimations().map(a => a.animationName)
    .filter(name => name?.startsWith("vice-")));
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(effects).toContain("vice-flight");
    const panel = await cover.boundingBox();
    const badge = await page.locator(".unq-ref-top-badge").boundingBox();
    expect(panel.width / panel.height).toBeCloseTo(1.5, 2);
    expect(panel.y).toBeGreaterThanOrEqual(badge.y + badge.height);
    const [first, second] = await bay.evaluate(el => {
      const flight = document.getAnimations().find(a => a.animationName === "vice-flight");
      return [0, 3000].map(ms => {
        flight.currentTime = ms;
        const x = el.querySelector(".vice-flight").getBoundingClientRect().x;
        const layout = [".unq-ref-name", ".unq-ref-avatar-wrap", ".unq-ref-save"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        return { x, layout };
      });
    });
    expect(second.x).toBeGreaterThan(first.x);
    expect(second.layout).toEqual(first.layout);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(effects).toEqual([]);
    await expect(cover).toHaveCSS("background-image", /vice-city\/cover\.webp/);
    await expect(bay).toHaveCSS("background-image", /vice-city\/bay\.webp/);
  }
  await page.getByRole("tab", { name: "Посты" }).click();
  await expect(bay).toBeHidden();
  await expect(page.getByText("Летний сет")).toBeVisible();
});

test("admin keeps checked themes across filters and confirms the full selection once", async ({ page }) => {
  const items = [
    { id: "winter_2027", key: "winter_2027", title: "Зима 2027", seasonal: true, count: 5 },
    { id: "carbon_graphite", key: "carbon_graphite", title: "Матовый графит", count: 11 },
  ];
  const requests = [];
  await page.setViewportSize({ width: 390, height: 804 });
  await render(page, "admin/dashboard", "/admin", {
    adminSession: { role: "admin", name: "Админ" }, activeTab: "themes", query: {},
  }, (route, url) => {
    const active = requests.length ? [] : items;
    if (url === "/api/admin/visual-styles") return route.fulfill({ json: {
      frames: [{ kind: "frame", key: "chrome_ring", displayName: "Хром" }],
      themes: [
        { kind: "theme", key: "default_dark", displayName: "Базовая" },
        ...active.filter(t => !t.seasonal).map(t => ({ kind: "theme", key: t.key, displayName: t.title })),
      ],
    } });
    if (url === "/api/admin/seasonal-themes") return route.fulfill({ json: { items: active.filter(t => t.seasonal) } });
    if (url === "/api/admin/themes/deletion-preview") {
      const { ids } = route.request().postDataJSON();
      return route.fulfill({ json: { items: items.filter(t => ids.includes(t.id)) } });
    }
    if (url === "/api/admin/themes" && route.request().method() === "DELETE") requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto(origin + "/admin?tab=themes");
  await page.locator("#theme-selection-open").click();
  const selection = page.locator("#theme-selection-list");
  await expect(selection.locator("input")).toHaveCount(2);
  const next = page.locator("#theme-selection-next");
  await expect(next).toBeDisabled();
  await selection.locator("input[value=winter_2027]").check();
  await page.locator("#theme-selection-search").fill("графит");
  await selection.locator("input[value=carbon_graphite]").check();
  await next.click();
  await expect(page.locator("#theme-deletion-list strong")).toHaveText(["5", "11"]);
  await page.locator("#theme-deletion-cancel").click();
  await expect(selection.locator("input:checked")).toHaveCount(2);
  expect(requests).toEqual([]);
  await next.click();
  await page.locator("#theme-deletion-submit").click();
  await expect(page.locator("#theme-selection-dialog")).toBeHidden();
  await expect(page.locator("[data-act=theme-delete]")).toHaveCount(0);
  expect(requests).toEqual([{ items: items.map(({ id, key, count }) => ({ id, confirmKey: key, expectedCount: count })) }]);
});
