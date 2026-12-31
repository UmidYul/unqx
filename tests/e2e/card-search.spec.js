const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

async function openCard(page, search, card = {}) {
  const origin = "http://unqx.test";
  const html = await ejs.renderFile(path.join(process.cwd(), "src/views/public/card.ejs"), {
    title: "Визитка UNQX", cspNonce: "test", csrfToken: "test", assetVersion: "test",
    baseUrl: origin, canonicalUrl: origin + "/ABC123", publicSettings: {},
    card: { slug: "ABC123", name: "UNQX", wallAuthorLabel: "@resident", buttons: [], ...card },
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/ABC123") return route.fulfill({ contentType: "text/html", body: html });
    if (url.pathname === "/api/cards/search") return search(route, url.searchParams.get("q"));
    if (!/^\/(css|js|brand|images)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
  await page.addInitScript(() => localStorage.setItem("unqx-site-loader-last-shown-at", String(Date.now())));
  await page.goto(origin + "/ABC123");
}

test("keeps both purchase and legacy sale prices off cards when switching UNQs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCard(page, (route) => route.fulfill({ json: { items: [] } }), {
    tariff: "premium",
    theme: "scarlet_portrait",
    slugs: ["ABC123", "DEF456"],
    slugPrice: 320540000,
    slugSaleListings: { ABC123: { salePrice: 500000 }, DEF456: { salePrice: 600000 } },
  });

  const card = page.locator("#card-view-root");
  const sale = card.locator("[data-slug-sale-bubble]");
  await expect(card.getByRole("link", { name: "# ABC123" })).toBeVisible();
  await expect(card.locator(".unq-ref-slug-price")).toHaveCount(0);
  await expect(page.locator("#card-view-data")).not.toContainText(/320540000|slugSaleListings|salePrice/);
  await expect(card.locator("[data-sale-price]")).toHaveCount(0);
  await expect(sale).toHaveCount(0);
  const next = card.getByRole("link", { name: "# DEF456" });
  await next.click();
  await expect(next).toHaveClass(/is-active/);
  await expect(card.locator("[data-card-view]")).toHaveAttribute("data-share-url", "http://unqx.test/DEF456");
  await expect(page).toHaveURL("http://unqx.test/DEF456");
  await expect(sale).toHaveCount(0);
  await expect(card).not.toContainText("выставил на продажу");
});

for (const theme of ["scarlet_portrait", "arctic", "default_dark", "cherry_pop", "arcadia_painted"]) {
  test(`shows compact, borderless follow rows in ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCard(page, (route) => route.fulfill({ json: { items: [] } }), { tariff: "premium", theme });
    await page.route("**/api/cards/ABC123/follows?*", (route) => route.fulfill({ json: {
      items: [
        { userId: "verified", name: "Резидент с очень длинным именем", primarySlug: "BBB001", verified: true },
        { userId: "ordinary", name: "Classic", primarySlug: "CCC002", verified: false, isFollowing: true },
      ],
    } }));

    for (const [type, title] of [["followers", "Подписчики"], ["following", "Подписки"]]) {
      await page.locator(`[data-follow-open="${type}"]`).click();
      const dialog = page.getByRole("dialog", { name: title });
      const rows = dialog.getByRole("article");
      await expect(rows).toHaveCount(2);
      expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width: 320, height: 720 });
      await expect(dialog.getByText("UNQX", { exact: true })).toHaveCount(0);
      await expect(dialog.getByRole("heading", { name: "@resident" })).toBeVisible();
      const close = dialog.getByRole("button", { name: "Назад", exact: true });
      await expect(close).toHaveCSS("border-top-width", "0px");
      await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(close).toHaveCSS("border-radius", "0px");
      await expect(close).toHaveCSS("width", "44px");
      await expect(close).toHaveCSS("height", "44px");
      const row = rows.first();
      const name = row.getByRole("link", { name: "Резидент с очень длинным именем" });
      const badge = row.getByRole("img", { name: "Подтверждённый профиль" });
      const address = row.getByText("unqx.uz/BBB001");
      const action = row.getByRole("button", { name: "Подписаться" });
      await expect(row).toHaveCSS("border-top-width", "0px");
      await expect(row).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(row).toHaveCSS("box-shadow", "none");
      await expect(action).toHaveText("Подписаться");
      expect(await action.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
      const unfollow = rows.last().getByRole("button", { name: "Отписаться" });
      await expect(unfollow).toHaveText("Отписаться");
      for (const button of [action, unfollow]) {
        await expect(button).toHaveCSS("height", "44px");
        await expect(button.locator("span")).toHaveCSS("height", "32px");
      }
      await expect(badge).toBeVisible();
      expect(await address.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
      await expect(rows.last().getByRole("img", { name: "Подтверждённый профиль" })).toHaveCount(0);
      const [nameBox, badgeBox, addressBox, actionBox, rowBox, nextRowBox] = await Promise.all(
        [name, badge, address, action.locator("span"), row, rows.last()].map((part) => part.boundingBox()),
      );
      expect(nextRowBox.y - rowBox.y - rowBox.height).toBeCloseTo(8, 0);
      expect(addressBox.y - (nameBox.y + nameBox.height)).toBeCloseTo(2, 0);
      expect(addressBox.x).toBe(nameBox.x);
      expect(badgeBox.x + badgeBox.width).toBeLessThan(actionBox.x);
      const identityCenter = (nameBox.y + addressBox.y + addressBox.height) / 2;
      expect(Math.abs(actionBox.y + actionBox.height / 2 - identityCenter)).toBeLessThanOrEqual(1);
      await close.click();
      await expect(page.locator(`[data-follow-open="${type}"]`)).toBeFocused();
    }
  });
}

test("switches full-screen lists with a delayed loader and keeps the header fixed during paging", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openCard(page, (route) => route.fulfill({ json: { items: [] } }));
  const pending = new Map();
  await page.route("**/api/cards/ABC123/follows?*", (route) => new Promise((done) => {
    const { searchParams } = new URL(route.request().url());
    const key = `${searchParams.get("type")}:${searchParams.get("page")}`;
    pending.set(key, (items, hasMore = false) => route.fulfill({
      json: { items, pagination: { page: Number(searchParams.get("page")), hasMore } },
    }).catch(() => {}).finally(done));
  }));

  const opening = await page.locator('[data-follow-open="followers"]').evaluate((trigger) => {
    trigger.click();
    const screen = document.querySelector("[data-follows-dialog][data-open]");
    const slide = screen.getAnimations().find((animation) => animation.transitionProperty === "transform");
    const duration = slide.effect.getTiming().duration;
    slide.currentTime = 0;
    return { x: screen.getBoundingClientRect().x, duration, scrollWidth: document.documentElement.scrollWidth };
  });
  expect(opening).toEqual({ x: 390, duration: 270, scrollWidth: 390 });
  const slideScreen = await page.locator("[data-follows-dialog][data-open]").elementHandle();
  const followers = page.getByRole("dialog", { name: "Подписчики" });
  await expect.poll(() => pending.has("followers:1")).toBe(true);
  await expect(followers.locator(".unq-follow-dialog-body")).toHaveAttribute("aria-busy", "true");
  await expect(followers.locator(".unq-follow-dialog-empty")).toHaveCount(0);
  await expect(page.locator("#public-card-layout")).toHaveAttribute("inert", "");
  await expect(followers.locator(".unq-follow-loader")).toBeVisible();
  await expect(followers.locator(".unq-follow-loader span").first()).toHaveCSS("animation-name", "unq-follow-loader-bounce");

  await followers.getByRole("button", { name: /Подписки/ }).click();
  const following = page.getByRole("dialog", { name: "Подписки" });
  const body = following.locator(".unq-follow-dialog-body");
  await expect(following.getByRole("button", { name: /Подписки/ })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => pending.has("following:1")).toBe(true);
  await pending.get("followers:1")([{ name: "Устаревший ответ", primarySlug: "OLD123" }]);
  const items = Array.from({ length: 20 }, (_, index) => ({
    name: `Резидент ${index}`, primarySlug: `ABC${String(index).padStart(3, "0")}`,
  }));
  await pending.get("following:1")(items, true);
  await expect(following.getByRole("article")).toHaveCount(20);
  expect(await slideScreen.evaluate((screen) => screen.isConnected && screen.querySelectorAll("article").length === 20)).toBe(true);
  await expect(following.locator(".unq-follow-loader")).toHaveCount(0);
  await expect(followers).toBeHidden();
  expect(await body.evaluate((element) => element.scrollTop)).toBe(0);

  const heading = following.getByRole("heading", { name: "@resident" });
  const pinnedTop = (await heading.boundingBox()).y;
  await following.getByRole("button", { name: "Показать ещё" }).click();
  await expect.poll(() => pending.has("following:2")).toBe(true);
  await expect(following.getByRole("article")).toHaveCount(20);
  await expect(following.getByRole("button", { name: "Показать ещё" })).toBeDisabled();
  const scrollTop = await body.evaluate((element) => element.scrollTop);
  expect(scrollTop).toBeGreaterThan(0);
  expect((await heading.boundingBox()).y).toBe(pinnedTop);
  await pending.get("following:2")([{ name: "Новый резидент", primarySlug: "NEW001" }]);
  await expect(following.getByRole("article")).toHaveCount(21);
  expect(await body.evaluate((element) => element.scrollTop)).toBe(scrollTop);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => following.boundingBox()).toEqual({ x: 0, y: 0, width: 1280, height: 900 });
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-follow-open="followers"]')).toBeFocused();
  await expect(page.locator("#public-card-layout")).not.toHaveAttribute("inert", "");
  await expect(page.locator("[data-follows-dialog]")).toBeHidden();
});

test("starts lookup immediately on the sixth character and does not duplicate it on submit", async ({ page }) => {
  await openCard(page, (route) => route.fulfill({
    json: { items: [{ slug: "BBB001", name: "Резидент", slugPrice: 90000 }], available: false },
  }));
  const calls = await page.evaluate(() => {
    const originalFetch = window.fetch;
    let count = 0;
    window.fetch = (resource, options) => {
      if (String(resource).startsWith("/api/cards/search?")) count += 1;
      return originalFetch(resource, options);
    };
    const input = document.getElementById("card-slug-search-input");
    input.value = "BBB001";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    const afterInput = count;
    input.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    return [afterInput, count];
  });
  expect(calls).toEqual([1, 1]);
  const results = page.locator("#card-slug-search-results");
  await expect(results.getByRole("link", { name: /BBB001.*Резидент/ })).toHaveAttribute("href", "/BBB001");
  await expect(results).not.toContainText("сум");
  await expect(results.getByRole("link", { name: /Купить/ })).toHaveCount(0);
});

test("opens existing profiles from copied links, Cyrillic lookalikes and numeric handles", async ({ page }) => {
  await openCard(page, (route, slug) => route.fulfill({ json: { items: [{ slug, name: "Резидент" }] } }));
  const input = page.getByRole("textbox", { name: "Поиск UNQ" });
  const results = page.locator("#card-slug-search-results");
  for (const [text, slug] of [
    ["https://unqx.uz/bbb001?ref=foo", "BBB001"],
    ["ВВВ 001", "BBB001"],
    ["123456789012", "123456789012"],
    ["7", "7"],
  ]) {
    const search = page.waitForRequest((request) => {
      const url = new URL(request.url());
      return url.pathname === "/api/cards/search" && url.searchParams.get("q") === slug
        && url.searchParams.get("view") === "profile";
    });
    await input.fill(text);
    if (text === "7") await input.press("Enter");
    await search;
    await expect(results.getByRole("link", { name: new RegExp(slug) })).toHaveAttribute("href", "/" + slug);
  }
});

test("offers to buy only after a confirmed free result and ignores stale search responses", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  let releaseStale;
  await openCard(page, (route, slug) => {
    if (slug === "BBB001") {
      return new Promise((resolve) => {
        releaseStale = () => route.fulfill({
          json: { items: [{ slug, name: "Устаревший ответ" }], available: false },
        }).catch(() => {}).finally(resolve);
      });
    }
    if (slug === "CCC002") return route.fulfill({ json: { items: [], available: false } });
    if (slug === "DDD003") return route.fulfill({ status: 503, json: { error: "Unavailable" } });
    return route.fulfill({ json: { items: [], available: true } });
  }, { tariff: "premium", theme: "sakura_blossom" });
  const input = page.getByRole("textbox", { name: "Поиск UNQ" });
  await expect(input).toHaveCSS("font-weight", "400");
  const results = page.locator("#card-slug-search-results");
  await input.fill("BBB001");
  await expect.poll(() => Boolean(releaseStale)).toBe(true);
  await input.fill("CCC002");
  await expect(results).toHaveText("Этот UNQ недоступен.");
  await releaseStale();
  await expect(results.getByRole("link")).toHaveCount(0);

  await input.fill("DDD003");
  await expect(results).toContainText("Не удалось выполнить поиск");
  await expect(results.getByRole("link")).toHaveCount(0);

  await input.fill("BBB003");
  const status = results.getByText("Этот UNQ свободен");
  const buy = results.getByRole("link", { name: "Купить BBB003" });
  await expect(buy).toHaveAttribute("href", "/?calcSlug=BBB003#calculator");
  await expect(buy).toHaveText("Купить");
  const [statusBox, buyBox] = await Promise.all([status.boundingBox(), buy.boundingBox()]);
  expect(statusBox.x + statusBox.width).toBeLessThan(buyBox.x);
  expect(statusBox.y + statusBox.height / 2).toBeCloseTo(buyBox.y + buyBox.height / 2, 0);
});
