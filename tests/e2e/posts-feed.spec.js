const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

test("post headers and reaction icons stay aligned in the feed", async ({ page }) => {
  const post = {
    id: "post1", createdAt: "2026-12-29T02:07:00Z", likesCount: 39, commentsCount: 1,
    content: "Успейте забрать бесплатные свободные LNZ до 3 января!",
    author: { name: "UNQX", handle: "unqx", primarySlug: "UNQ", profileHref: "/UNQ", verified: true },
    viewerFollowState: { canFollow: true },
  };
  const html = await ejs.renderFile("src/views/public/posts.ejs", {
    cspNonce: "test", assetVersion: "test", csrfToken: "test", siteLoader: false,
    userSession: null, leaderboardEnabled: true, pagination: null,
    posts: [post, {
      ...post, id: "post2", author: { ...post.author, verified: false, handle: "very_long_username_example" },
      likesCount: 998900, commentsCount: 999900,
    }],
  });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.host !== "unqx.test") return route.abort();
    if (url.pathname === "/posts") return route.fulfill({ contentType: "text/html", body: html });
    if (!/^\/(css|js|brand|vendor|images)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
  await page.goto("http://unqx.test/posts");
  const first = page.locator(".posts-item").first();
  await expect(first.locator(".posts-author")).toHaveText("@unqx");
  await expect(first.locator("time")).toHaveText("07:07 29.12.2026");
  await expect(page.locator(".posts-item-head .posts-verified")).toHaveCount(1);
  await expect(page.locator(".posts-item").last().locator("[data-home-post-comment] span")).toHaveText("1M");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: width === 320 ? "light" : "dark", reducedMotion: "reduce" });
    const icons = first.locator(".posts-reaction svg");
    await expect(icons).toHaveCount(3);
    const centers = await icons.evaluateAll(nodes => nodes.map(node => {
      const rect = node.getBoundingClientRect();
      return rect.y + rect.height / 2;
    }));
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(0.5);
    for (const item of await page.locator(".posts-item").all()) {
      expect(await item.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
  await first.locator("summary").click();
  await expect(first.getByText("Подписаться")).toBeVisible();
});
