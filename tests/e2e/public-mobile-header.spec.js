const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

test("shares the mobile header without a public directory on home, posts, cards and UNQ ELITE", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      document.documentElement.dataset.pageTransition = String(Boolean(event.viewTransition));
      event.viewTransition?.ready.then(() => {
        document.documentElement.dataset.pageAnimations = document.getAnimations().map(item => item.animationName).join(" ");
      }, () => {});
    });
  });
  const routes = new Map([["/", "home"], ["/posts", "posts"], ["/leaderboard", "leaderboard"], ["/cards", "cards-showcase"]]);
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
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(245, 245, 245)");
    await expect(page.locator("html")).toHaveCSS("background-color", "rgb(245, 245, 245)");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f5f5f5");
    const header = page.locator("[data-public-mobile-header]");
    const logo = header.getByRole("link", { name: "Главная UNQX" });
    const theme = header.getByRole("button", { name: "Тёмная тема" });
    const toggle = header.getByRole("button", { name: "Открыть меню" });
    await expect(theme).toBeVisible();
    expect(await logo.locator("img").boundingBox()).toMatchObject({ width: 90, height: 36 });
    const layout = await Promise.all([header, logo, theme, toggle].map((element) => element.boundingBox()));
    homeLayout ||= layout;
    expect(layout).toEqual(homeLayout);
    await page.emulateMedia({ colorScheme: "dark" });
    const surface = "rgb(27, 27, 27)";
    for (const selector of ["html", "body", ".public-mobile-bar"]) {
      await expect(page.locator(selector)).toHaveCSS("background-color", surface);
    }
    expect(await header.evaluate(el => getComputedStyle(el, "::before").backgroundColor)).toBe(surface);
    await expect(page.locator("body")).toHaveCSS("background-position", "0px 69px");
    await page.reload();
    await expect(header).toHaveCSS("background-color", surface);
    await expect(page.locator("html")).toHaveCSS("background-color", surface);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1b1b1b");
    await page.evaluate(() => {
      document.body.style.minHeight = "200vh";
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    });
    for (const selector of ["html", "body"]) {
      await expect(page.locator(selector)).toHaveCSS("background-color", "rgb(16, 16, 16)");
    }
    await expect(header).toHaveCSS("background-color", surface);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.locator("html")).toHaveCSS("background-color", surface);
    await page.emulateMedia({ colorScheme: "light" });
    await toggle.click();
    const menu = header.getByRole("navigation", { name: "Навигация UNQX" });
    await expect(menu.locator(".site-mobile-link")).toHaveText(["UNQ ELITE", "Посты", "P2P", "Карты"]);
    if (url !== "/") await expect(menu.locator('[aria-current="page"]')).toHaveAttribute("href", url);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const menu = page.locator("[data-mobile-menu]");
  await expect(menu).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, -12)");
  const menuMotion = await page.locator("[data-menu-toggle]").evaluate((toggle) => {
    toggle.click();
    const panel = document.querySelector("[data-mobile-menu]");
    const slide = panel.getAnimations().find((animation) => animation.transitionProperty === "transform");
    return {
      y: new DOMMatrixReadOnly(slide.effect.getKeyframes()[0].transform).m42,
      duration: slide.effect.getTiming().duration,
    };
  });
  expect(menuMotion).toEqual({ y: -12, duration: 270 });
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("inert", "");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Открыть меню" }).click();
  await menu.getByRole("link", { name: "Посты" }).click();
  await expect(page).toHaveURL("http://unqx.test/posts");
  if (await page.evaluate(() => "onpagereveal" in window && "CSSViewTransitionRule" in window)) {
    await expect(page.locator("html")).toHaveAttribute("data-page-transition", "true");
    await expect(page.locator("html")).toHaveAttribute("data-page-animations", /unqx-push/);
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await page.goBack();
    await expect(page).toHaveURL("http://unqx.test/cards");
    await expect(page.locator("html")).toHaveAttribute("data-page-animations", /unqx-pop/);
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await page.goForward();
    await expect(page).toHaveURL("http://unqx.test/posts");
    await expect(page.locator("html")).toHaveAttribute("data-page-animations", /unqx-push/);
  }

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(27, 27, 27)");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#1b1b1b");
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(27, 27, 27)");
  await expect(page.locator("[data-public-mobile-header]")).toHaveCSS("background-color", "rgb(27, 27, 27)");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator("html")).toHaveCSS("background-color", "rgb(16, 16, 16)");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#101010");
  await expect(page.locator("[data-public-mobile-header]")).toBeHidden();
  await expect(page.locator(".public-site-nav").getByText("UNQ ELITE")).toBeVisible();
});
