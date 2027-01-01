const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");
const sharp = require("sharp");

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
    card: { slug: "ABC123", name: "UNQX", buttons: [], theme: "scarlet_portrait", tariff: "premium" },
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

for (const [theme, paint] of [["halftone_sky", "white"], ["beyond_wall", "black"]]) {
  test("keeps posts readable over contrasting artwork in " + theme, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 1100 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await renderPage(page, "card", "/ABC123", {
      card: { slug: "ABC123", name: "UNQX", verified: true, wallAuthorLabel: "@" + "M".repeat(32), theme, tariff: "premium" },
      wall: { enabled: true, items: [{
        id: "p1", content: "Как вам профиль?", createdAt: "2026-12-18T13:02:00Z",
        likesCount: 1, viewerHasLiked: true, viewerCanLike: true,
      }] },
      wishlist: wishes,
    }, (route) => route.fulfill({ json: {} }));
    await page.goto(origin + "/ABC123#wishlist");
    await page.getByRole("tab", { name: "Посты" }).click();
    const post = page.locator(".unq-wall-post");
    await expect(post).toBeVisible();
    await expect(post.locator(".unq-wall-post-name")).toHaveText("M".repeat(32));
    await expect(post.locator(".unq-wall-post-date")).toHaveText("18.12.2026");
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 1100 });
      const accent = await post.evaluate(el => {
        const probe = document.createElement("span");
        probe.style.color = "var(--theme-accent-color)";
        el.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      await expect(post.locator(".unq-wall-post-verified svg")).toHaveCSS("color", accent);
      await expect(post.locator(".unq-wall-like-btn svg")).toHaveCSS("fill", accent);
      await expect(post.locator(".unq-wall-like-count")).toHaveCSS("color", accent);
      await expect(post.locator(".unq-wall-post-avatar")).toHaveCSS("width", width === 320 ? "35px" : "40px");
      for (const icon of await post.locator(".unq-wall-action-btn svg").all()) {
        await expect(icon).toHaveCSS("width", "19px");
      }
    }
    expect(await post.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

    // Simulate the brightest cloud / darkest ink, then sample the actual paint behind each label.
    await page.addStyleTag({ content: `
      .unq-ref-card-overlay { background: ${paint} !important; opacity: 1 !important }
      .unq-ref-card-overlay::before, .unq-ref-card-overlay::after, .unq-ref-card-overlay > * { display: none !important }
    ` });
    const samples = await post.locator(".unq-wall-post-name, .unq-wall-post-content, .unq-wall-post-date, .unq-wall-like-btn, .unq-wall-share-btn")
      .evaluateAll((elements) => elements.map((el) => {
        const rect = el.getBoundingClientRect();
        const color = getComputedStyle(el).color.match(/[\d.]+/g).map(Number);
        el.style.visibility = "hidden";
        return { label: el.className, x: Math.floor(rect.x + rect.width / 2), y: Math.floor(rect.y + rect.height / 2), color };
      }));
    expect(samples).toHaveLength(5);
    const { data, info } = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const luminance = (rgb) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const c = rgb[i] / 255;
      return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    }, 0.05);
    for (const { label, x, y, color } of samples) {
      const offset = (y * info.width + x) * 3;
      const bg = data.subarray(offset, offset + 3);
      const fg = bg.map((v, i) => v + (color[i] - v) * (color[3] ?? 1));
      const ratio = luminance(fg) / luminance(bg);
      expect(Math.max(ratio, 1 / ratio), label).toBeGreaterThanOrEqual(4.5);
    }
  });
}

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

test("card post shows the first like and reply with motion and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const post = { id: "p1", content: "Привет", createdAt: "2026-12-18T13:02:00Z", viewerCanLike: true };
  await renderPage(page, "card", "/ABC123", {
    card: { slug: "ABC123", name: "UNQX", theme: "default_dark", tariff: "premium" },
    wall: { enabled: true, items: [post] },
  }, (route, url) => {
    if (url.pathname.endsWith("/p1/like")) {
      post.viewerHasLiked = route.request().method() === "PUT";
      post.likesCount = Number(post.viewerHasLiked);
    }
    if (url.pathname.endsWith("/p1/comments")) {
      post.comments = [{ id: "c1", author: { name: "Амир" }, content: "Спасибо" }];
      post.commentsCount = 1;
    }
    return route.fulfill({ json: { ok: true, post } });
  });
  await page.goto(origin + "/ABC123#posts");
  await page.getByRole("tab", { name: "Посты" }).click();
  await page.locator("[data-wall-like]").click();
  await expect(page.locator(".unq-wall-like-count")).toHaveText("1");
  await page.locator("[data-wall-comment-open]").click();
  await page.locator("[data-wall-comment-inline-input]").fill("Спасибо");
  await page.locator("[data-wall-comment-compose]").click();
  await expect(page.locator(".unq-wall-comment-count")).toHaveText("1");
  await expect(page.locator("[data-wall-comment]")).toContainText("Спасибо");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("[data-wall-like]").click();
  await expect(page.locator(".unq-wall-like-count")).toHaveCount(0);
  await page.locator("[data-wall-like]").click();
  await expect(page.locator(".unq-wall-like-count")).toHaveText("1");
  expect(await page.evaluate(() => document.getAnimations().filter(a => a.id.startsWith("post-")).length)).toBe(0);
});
