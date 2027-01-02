const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

const categories = {
  named: { label: "Именные" }, general: { label: "Общие" },
  permanent: { label: "Постоянные" }, seasonal: { label: "Сезонные" },
};
function cataloguePath(category, page = 1) {
  const params = new URLSearchParams();
  if (category !== "general") params.set("category", category);
  if (page > 1) params.set("page", page);
  return params.size ? "/cards?" + params : "/cards";
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.host !== "unqx.test") return route.abort();
    if (url.pathname === "/cards") {
      const category = url.searchParams.get("category") || "general";
      const number = Number(url.searchParams.get("page") || 1);
      const partial = route.request().headers()["x-unqx-catalogue"] === "1";
      const view = partial ? "partials/nfc-card-content" : "public/cards-showcase";
      const body = await ejs.renderFile(path.resolve("src/views", view + ".ejs"), {
        title: "Карты", categories, category, cataloguePath, page: number, hasMore: number === 1,
        cards: category === "permanent" ? [] : [{
          id: "1", title: category + number, thumbnailUrl: "/images/nfc-cards/vvv051-front.webp",
        }],
      });
      return route.fulfill({ contentType: "text/html", body });
    }
    if (!/^\/(css|js|brand|vendor|images)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
});

test("slides between categories in the same document, including pagination and browser history", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://unqx.test/cards");
  const nav = page.locator(".cards-categories");
  await nav.evaluate((element) => {
    window.initialNav = element;
    window.reveals = [];
    document.addEventListener("animationstart", (event) => window.reveals.push(event.animationName));
  });
  const seasonal = nav.getByText("Сезонные");
  await seasonal.click();
  await expect(page.locator(".cards-catalogue strong")).toHaveText("seasonal1");
  await expect(page).toHaveURL("http://unqx.test/cards?category=seasonal");
  await expect.poll(() => page.evaluate(() => window.reveals)).toContain("cards-rise");
  await expect.poll(() => nav.evaluate((element) => {
    const active = element.querySelector("[aria-current]").getBoundingClientRect();
    if (getComputedStyle(element.querySelector(".cards-category-indicator"), "::after").content !== "none") return false;
    const marker = element.querySelector(".cards-category-indicator").getBoundingClientRect();
    return Math.abs(active.left - marker.left) < 1 && active.right <= innerWidth;
  })).toBe(true);
  await page.locator(".cards-pages [rel=next]").click();
  await expect(page.locator(".cards-catalogue strong")).toHaveText("seasonal2");
  await page.goBack();
  await expect(page.locator(".cards-catalogue strong")).toHaveText("seasonal1");
  await page.goBack();
  await expect(nav.getByText("Общие")).toHaveAttribute("aria-current", "page");
  await page.goForward();
  await expect(page.locator(".cards-catalogue strong")).toHaveText("seasonal1");
  expect(await nav.evaluate((element) => element === window.initialNav)).toBe(true);
});

test("keeps the last selection, respects reduced motion and recovers after a failed load", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("http://unqx.test/cards");
  const nav = page.locator(".cards-categories");
  let release;
  const delay = new Promise((resolve) => { release = resolve; });
  await page.route("**/cards?category=named", async (route) => {
    await delay;
    await route.fallback();
  });
  const request = page.waitForRequest("**/cards?category=named");
  await nav.getByText("Именные").click();
  await request;
  await nav.getByText("Постоянные").click();
  release();
  await expect(page.locator(".cards-empty")).toBeVisible();
  await expect(page.locator(".cards-results")).toHaveCSS("animation-name", "none");
  await page.route("**/cards?category=seasonal", (route) => route.fulfill({ status: 503 }), { times: 1 });
  await nav.getByText("Сезонные").click();
  await expect(page.locator("[data-catalogue-error]")).toBeVisible();
  await expect(nav.getByText("Постоянные")).toHaveAttribute("aria-current", "page");
  await nav.getByText("Сезонные").click();
  await expect(page.locator(".cards-catalogue strong")).toHaveText("seasonal1");
  await expect(page.locator("[data-catalogue-error]")).toBeHidden();
});

test("card detail aligns the back arrow, title, category and ID in one row", async ({ page }) => {
  await page.route("http://unqx.test/UQXC-00013", async route => route.fulfill({
    contentType: "text/html",
    body: await ejs.renderFile(path.resolve("src/views/public/cards-showcase.ejs"), {
      title: "Flory", selected: { id: "13", title: "Flory", publicId: "UQXC-00013", category: "general",
        imageFrontUrl: "/images/nfc-cards/vvv051-front.webp", imageBackUrl: "/back.webp" },
      categories: { general: { singular: "Общая" } }, purchase: { price: "100 000 сум", href: "#" },
    }),
  }));
  await page.goto("http://unqx.test/UQXC-00013");
  const header = page.locator(".cards-heading-detail");
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: 844 });
    for (const title of ["Flory", "Название карты ".repeat(8)]) {
      await header.locator("h1").evaluate((el, value) => { el.textContent = value; }, title);
      const boxes = await header.locator(".unqx-back, h1, .cards-category, .cards-id").evaluateAll(nodes =>
        nodes.map(node => {
          const box = node.getBoundingClientRect();
          return { left: box.left, right: box.right, center: box.y + box.height / 2, clipped: node.scrollWidth > node.clientWidth };
        }));
      expect(boxes).toHaveLength(4);
      for (const [index, box] of boxes.entries()) {
        expect(Math.abs(box.center - boxes[0].center)).toBeLessThan(1);
        if (index) expect(box.left).toBeGreaterThanOrEqual(boxes[index - 1].right);
        expect(box.right).toBeLessThanOrEqual(width);
        if (index !== 1 || title === "Flory") expect(box.clipped).toBe(false);
      }
    }
  }
  await header.locator(".unqx-back").click();
  await expect(page).toHaveURL("http://unqx.test/cards");
});
