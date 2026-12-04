const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

const origin = "http://unqx.test";
const wishes = [
  { id: "first", title: "Виниловый проигрыватель", description: "Для коллекции пластинок", priceUsd: 149,
    contactPlatform: "telegram", contactUsername: "unqx", contactUrl: "https://t.me/unqx", isVisible: true, likesCount: 12 },
  { id: "legacy", title: "Книга по архитектуре", priceUsd: 35, contactUrl: "https://t.me/unqx", isVisible: false },
  { id: "gifted", title: "Билет на концерт", priceUsd: 60, isVisible: true, isFulfilled: true, fulfilledBy: "Малика" },
];

async function renderPage(page, view, pathname, extra, routeApi) {
  const html = await ejs.renderFile(path.join(process.cwd(), "src/views/public", view + ".ejs"), {
    title: "UNQX", telegramBotUsername: "unqx_bot", cspNonce: "test", csrfToken: "test", assetVersion: "test",
    baseUrl: origin, canonicalUrl: origin + pathname, userSession: null, publicSettings: {}, reactivationWindowDays: 30, ...extra,
  });
  await page.addInitScript(() => localStorage.setItem("unqx-site-loader-last-shown-at", String(Date.now())));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === pathname) return route.fulfill({ contentType: "text/html", body: html });
    if (url.pathname.startsWith("/api/")) return routeApi(route, url);
    if (!/^\/(css|js|brand|images|vendor)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
}

test("shows compact themed wishes and switches public tabs without remounting the card", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 768 });
  await renderPage(page, "card", "/ABC123", {
    card: { slug: "ABC123", name: "UNQX", buttons: [], theme: "crimson_crown_2d", tariff: "premium" },
    wishlist: wishes,
  }, (route, url) => route.fulfill({ json: url.pathname.endsWith("/first/like")
    ? { item: { ...wishes[0], viewerHasLiked: true, likesCount: 13 } }
    : {} }));
  await page.goto(origin + "/ABC123#wishlist");
  const wishTab = page.getByRole("tab", { name: "Хотелки" });
  const panel = page.locator('[data-card-tab-panel="wishlist"]');
  await expect(wishTab).toHaveAttribute("aria-selected", "true");
  await expect(wishTab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(panel.getByRole("article")).toHaveCount(2);
  await expect(panel.getByText("Подарил(а): Малика")).toBeVisible();
  const first = panel.getByRole("article").first();
  await expect(first.getByRole("link", { name: "Подарить" })).toHaveAttribute("href", "https://t.me/unqx");
  expect(await first.evaluate((row) => row.scrollWidth)).toBeLessThanOrEqual(await first.evaluate((row) => row.clientWidth));

  const cardNode = await page.locator("#card-view-root [data-card-view]").elementHandle();
  await page.getByRole("tab", { name: "Визитка" }).click();
  await expect(panel).toBeHidden();
  await wishTab.click();
  await expect(panel).toBeVisible();
  const like = first.getByRole("button", { name: "Поставить лайк" });
  await like.focus();
  await like.press("Enter");
  const liked = first.getByRole("button", { name: "Убрать лайк" });
  await expect(liked).toHaveText("13");
  await expect(liked).toBeFocused();
  expect(await cardNode.evaluate((node) => node.isConnected)).toBe(true);
});

for (const viewport of [{ width: 390, height: 850 }, { width: 1366, height: 900 }]) {
  test("edits and saves wishlist drafts at " + viewport.width + "px without an eager wishlist request", async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme: viewport.width === 390 ? "dark" : "light" });
    let reads = 0;
    let saved;
    await renderPage(page, "profile", "/profile", {}, (route, url) => {
      if (url.pathname === "/api/profile/wishlist") {
        if (route.request().method() === "PUT") {
          saved = route.request().postDataJSON().items;
          return route.fulfill({ json: { items: saved, limit: 12 } });
        }
        reads++;
        return route.fulfill({ json: { items: wishes.slice(0, 2), limit: 12 } });
      }
      return route.fulfill({ json: { user: { id: "fixture", displayName: "Владелец", login: "unqx", email: "owner@example.test" } } });
    });
    await page.goto(origin + "/profile");
    expect(reads).toBe(0);
    await page.evaluate(() => { location.hash = "wishlist"; });
    const panel = page.locator("#wishlist");
    const editor = panel.locator("form");
    const row = panel.getByRole("button", { name: /Виниловый проигрыватель/ });
    await expect(row).toBeVisible();
    expect(reads).toBe(1);
    await expect(panel.getByText("2 из 12")).toBeVisible();
    if (viewport.width < 1080) await expect(editor).toBeHidden();
    else await expect(editor).toBeVisible();

    await row.click();
    await expect(editor).toBeVisible();
    expect(await editor.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
    await editor.getByLabel("Название").fill("Проигрыватель");
    await editor.getByRole("switch", { name: "Уже подарено" }).check();
    await editor.getByLabel("Кто подарил").fill("Малика");
    await editor.getByRole("button", { name: "Готово" }).click();
    await expect(panel.getByRole("button", { name: /Проигрыватель Подарено/ })).toBeVisible();
    await panel.getByRole("button", { name: "Сохранить", exact: true }).click();
    await expect(panel.getByRole("status")).toHaveText("Список желаний сохранён.");
    expect(saved[0]).toMatchObject({ id: "first", title: "Проигрыватель", isFulfilled: true, fulfilledBy: "Малика" });
    expect(saved[1]).toMatchObject({ id: "legacy", contactUrl: "https://t.me/unqx", isVisible: false });

    await page.evaluate(() => { location.hash = "overview"; });
    await expect(panel).toBeHidden();
    await page.evaluate(() => { location.hash = "wishlist"; });
    await expect(panel.getByRole("button", { name: /Проигрыватель Подарено/ })).toBeVisible();
    expect(reads).toBe(1);
  });
}
