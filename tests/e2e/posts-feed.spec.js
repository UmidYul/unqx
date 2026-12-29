const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

async function openFeed(page, userSession = null) {
  const post = {
    id: "post1", createdAt: "2026-12-29T02:07:00Z", likesCount: 39, commentsCount: 1,
    content: "Успейте забрать бесплатные свободные LNZ до 3 января!",
    author: { name: "UNQX", handle: "unqx", primarySlug: "UNQ", profileHref: "/UNQ", verified: true },
    viewerFollowState: { canFollow: true },
  };
  const html = await ejs.renderFile("src/views/public/posts.ejs", {
    cspNonce: "test", assetVersion: "test", csrfToken: "test", siteLoader: false,
    userSession, leaderboardEnabled: true, pagination: null,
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
}

test("post headers and reaction icons stay aligned in the feed", async ({ page }) => {
  await openFeed(page);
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
    for (const icon of await icons.all()) {
      await expect(icon).toHaveCSS("color", width === 320 ? "rgb(87, 100, 119)" : "rgb(170, 170, 170)");
    }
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

for (const width of [320, 390, 1024]) {
  test("write, preview, retry and publish from feed at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: width === 390 ? "dark" : "light", reducedMotion: "reduce" });
    await openFeed(page, { userId: "author", login: "writer" });
    const requests = [];
    await page.route("**/api/profile/wall-posts", route => {
      requests.push(route.request().postDataJSON());
      return route.fulfill(requests.length === 1
        ? { status: 503, json: { error: "Повторите попытку" } }
        : { status: 201, json: { ok: true } });
    });
    await page.getByText("Что нового?").click();
    const dialog = page.getByRole("dialog", { name: "Новый пост" });
    const input = dialog.getByRole("textbox");
    const send = dialog.getByRole("button", { name: "Опубликовать" });
    await expect(dialog.getByText("@writer")).toBeVisible();
    await expect(input).toBeFocused();
    await expect(send).toBeDisabled();
    await expect(dialog.locator("#writer-emoji")).toBeHidden();
    await input.fill("Привет");
    await dialog.getByLabel("Эмодзи").click();
    await dialog.getByText("😊").click();
    await dialog.getByLabel("Добавить сердце").click();
    await dialog.getByText("Добавить абзац").click();
    await input.pressSequentially("UNQX");
    const content = "Привет😊❤️\n\nUNQX";
    await expect(input).toHaveValue(content);
    await dialog.locator("label").click();
    await expect(dialog.getByLabel("Разрешить комментарии")).not.toBeChecked();
    await dialog.getByLabel("Предпросмотр").click();
    await expect(dialog.locator(".writer-rendered")).toHaveText(content);
    await dialog.getByLabel("Вернуться к тексту").click();
    await page.setViewportSize({ width, height: 365 });
    await expect(send).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    await send.click();
    await expect(dialog.getByRole("status")).toHaveText("Повторите попытку");
    await expect(input).toHaveValue(content);
    await send.click();
    await expect(dialog).toBeHidden();
    expect(requests).toEqual(Array(2).fill({ content, commentsEnabled: false }));
  });
}

test("long drafts fit above the mobile keyboard and cannot exceed 280 characters", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 810 });
  await openFeed(page, { userId: "writer" });
  await page.getByText("Что нового?").click();
  const dialog = page.getByRole("dialog");
  const editor = dialog.getByRole("textbox");
  await editor.fill("Строка\n".repeat(39) + "1234567");
  await page.setViewportSize({ width: 375, height: 350 });
  await expect(dialog.getByRole("button", { name: "Опубликовать" })).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByText("280/280")).toBeVisible();
  await dialog.getByLabel("Добавить сердце").click();
  expect((await editor.inputValue()).length).toBe(280);
  await dialog.getByText("Отмена").click();
  await expect(dialog).toBeHidden();
  await page.getByText("Что нового?").click();
  await expect(editor).toHaveValue("Строка\n".repeat(39) + "1234567");
});
