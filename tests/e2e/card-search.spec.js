const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

async function openCard(page, search, card = {}) {
  const origin = "http://unqx.test";
  const html = await ejs.renderFile(path.join(process.cwd(), "src/views/public/card.ejs"), {
    title: "Визитка UNQX", cspNonce: "test", csrfToken: "test", assetVersion: "test",
    baseUrl: origin, canonicalUrl: origin + "/ABC123", publicSettings: {},
    card: { slug: "ABC123", name: "UNQX", buttons: [], ...card },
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

test("omits the original purchase amount while keeping the owner's current sale listing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openCard(page, (route) => route.fulfill({ json: { items: [] } }), {
    tariff: "premium",
    theme: "crimson_crown_2d",
    slugs: ["ABC123", "DEF456"],
    slugPrice: 320540000,
    slugSaleListings: { DEF456: { salePrice: 500000 } },
  });

  const card = page.locator("#card-view-root");
  const sale = card.locator("[data-slug-sale-bubble]");
  await expect(card.getByRole("link", { name: "# ABC123" })).toBeVisible();
  await expect(card.locator(".unq-ref-slug-price")).toHaveCount(0);
  await expect(page.locator("#card-view-data")).not.toContainText("320540000");
  await expect(sale).toBeHidden();
  await card.getByRole("link", { name: "# DEF456" }).click();
  await expect(sale).toHaveText(/Владелец выставил на продажу за 500\s000 сум/);
  await expect(sale).toBeVisible();
});

for (const theme of ["crimson_crown_2d", "arctic", "default_dark", "looney_tunes", "codex_da_vinci"]) {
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
      await expect(rows.last().getByRole("button", { name: "Отписаться" })).toHaveText("Отписаться");
      await expect(badge).toBeVisible();
      expect(await address.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0);
      await expect(rows.last().getByRole("img", { name: "Подтверждённый профиль" })).toHaveCount(0);
      const [nameBox, badgeBox, addressBox, actionBox, rowBox, nextRowBox] = await Promise.all(
        [name, badge, address, action, row, rows.last()].map((part) => part.boundingBox()),
      );
      expect(nextRowBox.y - rowBox.y - rowBox.height).toBeCloseTo(8, 0);
      expect(addressBox.y - (nameBox.y + nameBox.height)).toBeCloseTo(2, 0);
      expect(addressBox.x).toBe(nameBox.x);
      expect(badgeBox.x + badgeBox.width).toBeLessThan(actionBox.x);
      await dialog.getByRole("button", { name: "Закрыть", exact: true }).click();
    }
  });
}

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
  await expect(results.getByRole("link", { name: /Купить/ })).toHaveCount(0);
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
  }, { tariff: "premium", theme: "kawaii_kitty" });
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
