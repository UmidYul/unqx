const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

async function openFeed(page, userSession = null, { emptyFollowing = false, infinite = false } = {}) {
  const post = {
    id: "post1", createdAt: "2026-12-29T02:07:00Z", likesCount: 39, commentsCount: 1,
    content: "Успейте забрать бесплатные свободные LNZ до 3 января!",
    author: { name: "UNQX", handle: "unqx", primarySlug: "UNQ", profileHref: "/UNQ", verified: true },
    viewerFollowState: { canFollow: true },
  };
  const second = {
    ...post, id: "post2", author: { ...post.author, verified: false, handle: "very_long_username_example" },
    likesCount: 998900, commentsCount: 999900,
  };
  const followed = { ...post, id: "post3", commentsCount: 0, content: "Новый пост из подписок", commentsEnabled: true };
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.host !== "unqx.test") return route.abort();
    if (url.pathname === "/posts") {
      const following = url.searchParams.get("feed") === "following";
      const number = Number(url.searchParams.get("page") || 1);
      const pagination = infinite ? { page: number, totalPages: 3, total: 36 } : null;
      const posts = infinite ? Array.from({ length: 12 }, (_, index) => ({
        ...(following ? followed : post), id: (following ? "sub" : "post") + ((number - 1) * 12 + index + 1),
      })) : following ? (emptyFollowing ? [] : [followed]) : [post, second];
      const html = await ejs.renderFile("src/views/public/posts.ejs", {
        cspNonce: "test", assetVersion: "test", csrfToken: "test", siteLoader: false,
        userSession, leaderboardEnabled: true, pagination, posts, following,
        discussion: userSession && !url.searchParams.has("post") && posts[0], feedOnly: route.request().headers()["x-unqx-posts"] === "1",
      });
      return route.fulfill({ contentType: "text/html", body: html });
    }
    if (!/^\/(css|js|brand|vendor|images)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
  await page.goto("http://unqx.test/posts");
}

for (const width of [320, 1280]) {
  test("feed tabs keep their position and switch content in place at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openFeed(page, { userId: "writer" });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator(".posts-intro")).toHaveCSS("position", "absolute");
    for (const node of await page.locator(".posts-surface, .posts-filters, .posts-item, .posts-reader-bar").all()) {
      await expect(node).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(node).toHaveCSS("box-shadow", "none");
    }
    const nav = page.locator(".posts-filters nav");
    const tab = nav.getByText("Подписки");
    await tab.click({ trial: true });
    const box = await tab.boundingBox();
    await nav.evaluate(node => { node.dataset.original = "yes"; });
    const request = page.waitForRequest(req => req.url().endsWith("?feed=following"));
    await tab.click();
    expect((await request).headers()["x-unqx-posts"]).toBe("1");
    await expect(page.locator(".posts-item-text")).toHaveText(["Новый пост из подписок"]);
    await expect(page.locator(".posts-results")).toHaveCSS("animation-name", "posts-feed-in");
    await expect(page.locator(".posts-intro span")).toHaveText("1 публикация");
    await expect(nav).toHaveAttribute("data-original", "yes");
    await expect(tab).toHaveAttribute("aria-current", "page");
    expect(await tab.boundingBox()).toEqual(box);
    expect(await nav.evaluate(node => node.parentElement.scrollWidth - node.parentElement.clientWidth)).toBeLessThanOrEqual(1);
    if (width > 767) {
      await expect(page.locator(".posts-reader-text")).toHaveText("Новый пост из подписок");
      await page.route("**/wall-posts/post3/comments", route => route.fulfill({ status: 503, json: { error: "Попробуйте снова" } }));
      await page.getByPlaceholder("Написать комментарий…").fill("Тест");
      await page.getByLabel("Отправить комментарий").click();
      await expect(page.locator(".posts-comment-form [role=status]")).toHaveText("Попробуйте снова");
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goBack();
    await expect(page.locator(".posts-item")).toHaveCount(2);
    await expect(page.locator(".posts-results")).toHaveCSS("animation-name", "none");
    await page.goForward();
    await expect(page.locator(".posts-item")).toHaveCount(1);
    await nav.getByText("Все посты").click();
    await expect(page.locator(".posts-item")).toHaveCount(2);
    await expect(nav).toHaveAttribute("data-original", "yes");
  });
}

test("feed keeps current posts on cancellation or failure and handles empty subscriptions", async ({ page }) => {
  await openFeed(page, { userId: "writer" }, { emptyFollowing: true });
  const nav = page.locator(".posts-filters nav");
  const following = nav.getByText("Подписки");
  const all = nav.getByText("Все посты");
  const url = "**/posts?feed=following";
  let hold;
  const pending = new Promise(resolve => { hold = resolve; });
  await page.route(url, route => hold(route), { times: 1 });
  await following.click();
  const delayed = await pending;
  await all.click();
  await delayed.abort().catch(() => {});
  await expect(page.locator(".posts-results")).not.toHaveAttribute("aria-busy", "true");
  await expect(page.locator(".posts-feed-error")).toBeHidden();
  await page.route(url, route => route.fulfill({ status: 503 }), { times: 1 });
  await following.click();
  await expect(page.locator(".posts-feed-error")).toBeVisible();
  await expect(all).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".posts-item")).toHaveCount(2);
  await following.click();
  await expect(page.locator(".posts-empty")).toHaveText("В подписках пока нет публикаций.");
  await expect(page.locator(".posts-reader")).toHaveCount(0);
  await expect(page.locator(".posts-feed-error")).toBeHidden();
  await all.click();
  await expect(page.locator(".posts-reader")).toHaveCount(1);
});

test("post headers and reaction icons stay aligned in the feed", async ({ page }) => {
  await openFeed(page);
  const first = page.locator(".posts-item").first();
  await expect(first.locator(".posts-author")).toHaveText("unqx");
  await expect(first.locator("time")).toHaveText("29.12.2026");
  await expect(page.locator(".posts-item-head .posts-verified")).toHaveCount(1);
  await expect(page.locator(".posts-item").last().locator("[data-home-post-comment] span")).toHaveText("1M");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: width === 320 ? "light" : "dark", reducedMotion: "reduce" });
    await expect(first.locator(".posts-author")).toHaveCSS("font-weight", "600");
    const badge = first.locator(".posts-verified");
    await expect(badge).toHaveCSS("color", "rgb(0, 149, 246)");
    const box = await badge.boundingBox();
    expect((await first.locator("time").boundingBox()).x - box.x - box.width).toBeCloseTo(7, 0);
    const icons = first.locator(".posts-reaction svg");
    await expect(icons).toHaveCount(3);
    for (const icon of await icons.all()) {
      await expect(icon).toHaveCSS("color", width === 320 ? "rgb(89, 89, 89)" : "rgb(170, 170, 170)");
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

test("likes pulse and the first reply and counters appear without reloading", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openFeed(page, { userId: "writer" });
  await page.evaluate(() => {
    window.effects = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, timing) {
      if (timing?.id) window.effects.push(timing.id);
      return animate.call(this, frames, timing);
    };
  });
  await page.route("**/wall-posts/post3/like", route => route.fulfill({ json: {
    ok: true, post: { viewerHasLiked: route.request().method() === "PUT", likesCount: route.request().method() === "PUT" ? 40 : 39 },
  } }));
  await page.route("**/wall-posts/post3/comments", route => route.fulfill({ json: {
    ok: true, post: { commentsCount: 1, comments: [{
      id: "c1", author: { name: "Амир", profileHref: "/ABC123" },
      content: "<b>Ответ</b>", createdAt: new Date().toISOString(),
    }] },
  } }));
  await page.getByText("Подписки", { exact: true }).click();
  const reader = page.locator(".posts-reader");
  await reader.locator("[data-home-post-like]").click();
  await expect(reader.locator("[data-home-post-like-count]")).toHaveText("40");
  await reader.locator("[data-home-post-like]").click();
  await expect(reader.locator("[data-home-post-like-count]")).toHaveText("39");
  await page.getByPlaceholder("Написать комментарий…").fill("<b>Ответ</b>");
  await page.getByLabel("Отправить комментарий").click();
  await expect(reader.locator(".posts-reply p")).toHaveText("<b>Ответ</b>");
  await expect(reader.locator(".posts-no-replies")).toHaveCount(0);
  await expect(reader.locator("#posts-comment-title span")).toHaveText("1");
  await expect(page.locator("[data-home-post-comment] span")).toHaveText(["1", "1"]);
  expect(await page.evaluate(() => window.effects)).toEqual(expect.arrayContaining(["post-heart", "post-unlike", "post-count", "post-comment"]));
});

for (const following of [false, true]) {
  test("infinite scrolling " + (following ? "subscriptions" : "guest feed"), async ({ page }) => {
    await page.setViewportSize({ width: following ? 1280 : 375, height: 780 });
    await openFeed(page, following ? { userId: "writer" } : null, { infinite: true });
    if (following) {
      await page.locator(".posts-filters nav").getByText("Подписки").click();
      await expect(page.locator("#feed-post-sub1")).toBeVisible();
    }
    const posts = page.locator(".posts-item");
    const url = page.url();
    await expect(posts).toHaveCount(12);
    await expect(page.locator(".posts-pagination")).toHaveCount(0);
    if (!following) {
      await page.route("**/posts?page=2&post=none", route => route.abort(), { times: 1 });
      await posts.last().scrollIntoViewIfNeeded();
      await page.getByText("Не удалось загрузить. Повторить").click();
    } else {
      await posts.last().scrollIntoViewIfNeeded();
    }
    await expect(posts).toHaveCount(24);
    await posts.last().scrollIntoViewIfNeeded();
    await expect(posts).toHaveCount(36);
    await expect(posts.last()).toHaveId("feed-post-" + (following ? "sub36" : "post36"));
    await expect(page.locator(".posts-more")).toHaveCount(0);
    await expect(page).toHaveURL(url);
    await expect(page.locator(".posts-composer svg")).toHaveCount(0);
    const plus = page.locator(".posts-fab");
    await expect(plus).toBeInViewport();
    if (following) {
      await plus.click();
      await expect(page.locator("[data-post-composer]")).toBeVisible();
    }
  });
}

test.describe("touch reactions", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 820 } });
  test("a tap highlights only the heart and count", async ({ page }) => {
    await openFeed(page, { userId: "writer" });
    await page.route("**/wall-posts/post1/like", route => route.fulfill({ json: {
      ok: true, post: { viewerHasLiked: true, likesCount: 40 },
    } }));
    const like = page.locator("#feed-post-post1 [data-home-post-like]");
    await like.tap();
    await expect(like).toHaveAttribute("aria-pressed", "true");
    await expect(like).not.toHaveAttribute("title");
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await expect(like).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(like.locator("svg")).toHaveCSS("fill", "rgb(255, 0, 51)");
      await expect(like.locator("span")).toHaveCSS("color", "rgb(255, 0, 51)");
    }
  });
});
