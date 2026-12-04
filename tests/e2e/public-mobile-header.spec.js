const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

test("shares the same mobile header across home, posts, residents and UNQ ELITE", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("unqx-site-loader-last-shown-at", String(Date.now())));
  const routes = new Map([["/", "home"], ["/posts", "posts"], ["/directory", "directory"], ["/leaderboard", "leaderboard"]]);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.host !== "unqx.test") return route.abort();
    const view = routes.get(url.pathname);
    if (view) {
      const html = await ejs.renderFile(path.resolve("src/views/public", view + ".ejs"), {
        title: "UNQX", description: "UNQX", cspNonce: "test", assetVersion: "test", csrfToken: "test",
        userSession: null, publicSettings: {}, testimonials: [], topWeeklyViews: [], latestCreatedCards: [],
        latestPublishedPosts: [], slugTotalLimit: 17576000, activeFlashSale: null, nextDrop: null,
        telegramBotUsername: "unqx_bot", leaderboardEnabled: true, posts: [], items: [], pagination: null,
        filters: null, period: "day", type: "all", userSummary: null,
      });
      return route.fulfill({ contentType: "text/html", body: html });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: { items: [] } });
    if (!/^\/(css|js|brand|vendor|images)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });

  let homeLayout;
  for (const url of routes.keys()) {
    await page.goto("http://unqx.test" + url);
    const header = page.locator("[data-public-mobile-header]");
    const logo = header.getByRole("link", { name: "Главная UNQX" });
    const theme = header.getByRole("button", { name: "Оформление сайта" });
    const toggle = header.getByRole("button", { name: "Открыть меню" });
    await expect(theme).toBeVisible();
    const layout = await Promise.all([header, logo, theme, toggle].map((element) => element.boundingBox()));
    homeLayout ||= layout;
    expect(layout).toEqual(homeLayout);
    await toggle.click();
    const menu = header.getByRole("navigation", { name: "Навигация UNQX" });
    await expect(menu.locator(".site-mobile-link")).toHaveText(["Резиденты", "UNQ ELITE", "Посты"]);
    if (url !== "/") await expect(menu.locator('[aria-current="page"]')).toHaveAttribute("href", url);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("[data-public-mobile-header]")).toHaveCSS("background-color", "rgb(26, 32, 42)");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator("[data-public-mobile-header]")).toBeHidden();
  await expect(page.locator(".public-site-nav").getByText("UNQ ELITE")).toBeVisible();
});
