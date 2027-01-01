const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

test("fits the shared header and both ranking filters on mobile and preserves filter selections", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("unqx-site-loader-last-shown-at", String(Date.now())));
  const items = Array.from({ length: 5 }, (_, index) => ({
    rank: index + 1, slug: `ABC12${index}`, ownerName: `Resident ${index + 1}`, views: 24 - index, score: 510, telegramId: String(index + 1),
  }));
  Object.assign(items[3], { ownerName: "Искандаров Давлатбек", isVerified: true, slugs: ["ABC123", "XYZ789"] });
  Object.assign(items[4], { ownerName: "Rozimuhammad", views: 1234567 });
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.host !== "unqx.test") return route.abort();
    if (url.pathname === "/leaderboard") {
      const html = await ejs.renderFile(path.resolve("src/views/public/leaderboard.ejs"), {
        title: "UNQ ELITE", description: "Рейтинг UNQX", cspNonce: "test", assetVersion: "test", csrfToken: "test",
        period: url.searchParams.get("period") || "day", type: url.searchParams.get("type") || "all",
        items, userSummary: null, userSession: { userId: "test-user", telegramId: "1" },
      });
      return route.fulfill({ contentType: "text/html", body: html });
    }
    if (!/^\/(css|js|brand)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });

  await page.goto("http://unqx.test/leaderboard");
  const period = page.getByRole("combobox", { name: "Период рейтинга" });
  const type = page.getByRole("combobox", { name: "Тип профиля" });
  await expect(period).toHaveValue("day");
  await expect(type).toHaveValue("all");
  const active = page.locator(".public-site-nav").getByText("UNQ ELITE");
  await expect(active).toHaveAttribute("aria-current", "page");
  await expect(active).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(active).toHaveCSS("color", "rgb(250, 250, 250)");
  const cards = page.locator(".leaderboard-podium-card");
  const checkPodium = async (background) => {
    await expect(cards).toHaveCount(3);
    for (const card of await cards.all()) {
      await expect(card).toHaveCSS("background-image", "none");
      await expect(card).toHaveCSS("background-color", background);
    }
  };
  await checkPodium("rgb(27, 27, 27)");
  await expect(cards.first().getByRole("button", { name: "Поделиться" })).toHaveCSS("color", "rgb(155, 193, 255)");
  await expect(cards.locator(".leaderboard-views svg")).toHaveCount(0);
  await expect(page.locator(".leaderboard-podium")).toHaveCSS("gap", "8px");
  await expect(page.getByRole("columnheader")).toHaveText(["Место", "Владелец", "Просмотры"]);
  const owner = page.getByRole("link", { name: "Искандаров Давлатбек" });
  const ownerRow = page.getByRole("row").filter({ has: owner });
  const rank = ownerRow.getByRole("cell", { name: "#4", exact: true });
  const views = ownerRow.getByRole("cell", { name: "21", exact: true });
  const ownerCell = ownerRow.getByRole("cell").filter({ has: owner });
  const slugs = ownerCell.getByRole("group", { name: "Номера UNQ" });
  await expect(slugs.getByRole("link", { name: "XYZ789" })).toHaveAttribute("href", "/XYZ789");
  await expect(ownerCell.getByRole("img", { name: "Верифицированный профиль" })).toBeVisible();
  await expect(owner).toHaveCSS("font-weight", "680");
  await expect(views).toHaveCSS("font-size", "12px");

  for (const width of [320, 375, 376, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    const [gold, silver, bronze] = await cards.locator(".podium-portrait").evaluateAll(links =>
      links.map(link => link.getBoundingClientRect().toJSON()));
    expect(silver.right).toBeLessThan(gold.left);
    expect(gold.right).toBeLessThan(bronze.left);
    expect(gold.top).toBeLessThan(silver.top);
    expect(gold.width).toBeGreaterThan(silver.width);
    expect(await cards.evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true);
    const [periodBox, typeBox] = await Promise.all([period.boundingBox(), type.boundingBox()]);
    expect(periodBox.y).toBe(typeBox.y);
    expect(periodBox.x + periodBox.width).toBeLessThan(typeBox.x);
    const [rankBox, ownerBox, viewsBox, nameBox, slugsBox] = await Promise.all(
      [rank, ownerCell, views, owner, slugs].map((control) => control.boundingBox()),
    );
    expect(ownerBox.width).toBeGreaterThan(Math.max(rankBox.width, viewsBox.width));
    expect(nameBox.y + nameBox.height).toBeLessThan(slugsBox.y);
    expect(nameBox.height).toBeLessThanOrEqual(40);
    const overflows = await page.locator(".leaderboard-table-shell").evaluate((element) => element.scrollWidth > element.clientWidth);
    expect(overflows).toBe(false);
  }

  await page.emulateMedia({ colorScheme: "light" });
  await checkPodium("rgb(255, 255, 255)");
  await expect(active).toHaveCSS("color", "rgb(32, 32, 32)");
  await period.selectOption("month");
  await expect(page).toHaveURL(/\?period=month&type=all$/);
  await type.selectOption("company");
  await expect(page).toHaveURL(/\?period=month&type=company$/);
  await expect(period).toHaveValue("month");
  await expect(type).toHaveValue("company");
});
