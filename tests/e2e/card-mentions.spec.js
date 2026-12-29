const { test, expect } = require("@playwright/test");
const path = require("node:path");
const ejs = require("ejs");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

const origin = "http://unqx.test";

async function render(page, view, pathname, data, api) {
  const html = await ejs.renderFile(`src/views/${view}.ejs`, {
    publicSettings: {}, cspNonce: "test", csrfToken: "test", assetVersion: "test",
    userSession: null, resolveBrowserTheme, siteLoader: false, ...data,
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === pathname) return route.fulfill({ contentType: "text/html", body: html });
    if (api && url.pathname.startsWith("/api/")) return api(route, url.pathname);
    if (!/^\/(assets|css|js|brand|images|vendor)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
}

const card = { slug: "ABC123", name: "Амир", theme: "default_dark", tariff: "premium" };
const account = { slug: "XYZ123", name: "Амина", targetId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb" };

test("changing the draft theme recolors both orbit arcs, the glass and the caption", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await render(page, "public/card", "/ABC123", {
    editorPreview: "draft", card: { ...card, theme: "spider_verse", mention: { ...account, label: "Друг" } },
  });
  await page.route(origin + "/editor", route => route.fulfill({
    contentType: "text/html", body: '<iframe width="390" height="800" src="/ABC123"></iframe>',
  }));
  await page.route("**/profile/card-preview/theme/*", route => route.fulfill({ json: {} }));
  await page.goto(origin + "/editor");
  const stage = page.frameLocator("iframe").locator(".unq-orbit");
  const colors = () => stage.evaluate(node => ({
    glass: getComputedStyle(node.querySelector(".unq-orbit-glass")).boxShadow,
    tag: getComputedStyle(node.querySelector(".unq-orbit-tag")).backgroundImage,
    ink: getComputedStyle(node.querySelector(".unq-orbit-tag")).color,
    arcs: [...node.querySelectorAll("canvas")].map(canvas => {
      const ctx = canvas.getContext("2d");
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let red = 0, blue = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        red += pixels[i] * pixels[i + 3];
        blue += pixels[i + 2] * pixels[i + 3];
      }
      return Math.sign(red - blue);
    }),
  }));
  await expect.poll(async () => (await colors()).arcs).toEqual([1, 1]);
  const gold = await colors();
  expect(gold.glass).toContain("rgb(255, 218, 71)");
  expect(gold.tag).toContain("rgb(255, 218, 71)");
  await page.locator("iframe").evaluate(frame => frame.contentWindow.postMessage({
    type: "unqx:card-draft", card: { theme: "sky_etching" },
  }, location.origin));
  await expect.poll(async () => (await colors()).arcs).toEqual([-1, -1]);
  const blue = await colors();
  expect(blue.glass).toContain("rgb(22, 72, 134)");
  expect(blue.tag).toContain("rgb(22, 72, 134)");
  expect(blue.ink).not.toBe(gold.ink);
});

test("The satellite is draggable, springs back and opens the correct card only on a tap", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { ...card, mention: { slug: account.slug, name: account.name, label: "Жена" } },
  }, route => route.fulfill({ json: {} }));
  await page.route(origin + "/XYZ123", route => route.fulfill({ body: "Амина" }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "/ABC123");
  const ball = page.locator(".unq-orbit-ball");
  const tag = page.locator(".unq-orbit-tag");
  await expect(page.locator(".unq-orbit button")).toHaveCount(0);
  await expect(tag).toHaveText("Жена");
  await expect(ball).toHaveAttribute("href", "/XYZ123");
  const transform = () => ball.evaluate(el => el.style.transform);
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => ball.evaluate(el => {
      const stage = el.parentElement;
      return stage.querySelector("canvas").width === Math.round(stage.clientWidth * Math.min(devicePixelRatio, 2));
    })).toBe(true);
    const still = await transform();
    const owner = page.locator(".unq-ref-avatar-wrap");
    const layout = () => owner.evaluate(el => [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight]);
    const before = await layout();
    const label = await tag.boundingBox();
    expect(label.x).toBeGreaterThan(0);
    expect(label.x + label.width).toBeLessThan(width);
    await page.waitForTimeout(120);
    expect(await transform()).toEqual(still);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(transform).not.toEqual(still);
    await ball.focus();
    const focused = await transform();
    await expect.poll(transform).not.toEqual(focused);
    await ball.blur();
    expect(await layout()).toEqual(before);
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const offset = () => ball.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).m41);
  const restingX = await offset();
  const start = await ball.boundingBox();
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 105, y + 20, { steps: 6 });
  await expect.poll(offset).toBeLessThan(restingX - 80);
  await page.mouse.up();
  // The spring returns to a moving orbit, not to the original screen coordinate.
  await expect.poll(offset).toBeGreaterThan(restingX - 30);
  await expect(page).toHaveURL(origin + "/ABC123");
  await page.waitForTimeout(500);
  const returned = await transform();
  await expect.poll(transform).not.toEqual(returned);
  const end = await ball.boundingBox();
  await page.mouse.click(end.x + end.width / 2, end.y + end.height / 2);
  await expect(page).toHaveURL(origin + "/XYZ123");
});

test("The editor saves a custom caption and can remove an existing mention", async ({ page }) => {
  const saves = [];
  const user = {
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", firstName: card.name, email: "amir@example.org", plan: "premium", status: "active",
    publicHandle: { type: "slug", value: card.slug, href: "/ABC123", status: "active" }, hasPublicProfile: true,
  };
  let mention = null;
  await render(page, "public/profile", "/profile", {
    themePresets: [], title: "Мой профиль", telegramBotUsername: "unqx_bot", reactivationWindowDays: 30,
    baseUrl: origin, canonicalUrl: origin + "/profile",
  }, (route, pathname) => {
    if (pathname === "/api/profile/bootstrap") return route.fulfill({ json: {
      user, card: { ...card, mention }, subscription: { isActive: true },
      slugs: [{ fullSlug: card.slug, status: "active", isPrimary: true }],
    } });
    if (pathname === "/api/profile/card/mention-accounts") return route.fulfill({ json: { accounts: [account] } });
    if (pathname === "/api/profile/card" && route.request().method() === "PUT") {
      const input = route.request().postDataJSON().mention;
      saves.push(input);
      mention = input ? { ...account, ...input } : null;
    }
    return route.fulfill({ json: {} });
  });
  const draft = await ejs.renderFile("src/views/public/card.ejs", {
    publicSettings: {}, cspNonce: "test", csrfToken: "test", assetVersion: "test",
    userSession: null, resolveBrowserTheme, siteLoader: false, card, editorPreview: "draft",
  });
  await page.route("**/profile/card-preview/ABC123?*", route => route.fulfill({ contentType: "text/html", body: draft }));
  await page.goto(origin + "/profile#card");
  await expect(page.locator("#mention-toggle")).toBeVisible();
  await page.locator("#mention-toggle").click();
  await page.locator("#mention-search").fill("XYZ123");
  await page.locator("#mention-results button").click();
  await expect(page.locator("#mention-search")).toBeHidden();
  const caption = page.locator("#mention-label");
  const preset = page.getByRole("button", { name: "Жена", exact: true });
  await preset.locator("svg").click();
  await expect(preset).toHaveAttribute("aria-pressed", "true");
  await expect(caption).toHaveValue("Жена");
  await caption.fill("Моя звезда");
  await expect(page.locator("#mention-count")).toHaveText("10 / 24");
  await expect(preset).toHaveAttribute("aria-pressed", "false");
  const preview = page.frameLocator("#profile-card-live-preview").locator(".unq-orbit-tag");
  await expect(preview).toHaveText("Моя звезда");
  await expect(page.locator("#profile-card-save-status")).toContainText("несохранённые");
  await page.locator("#profile-card-save").click();
  await expect.poll(() => saves).toEqual([{ targetId: account.targetId, label: "Моя звезда" }]);
  await page.reload();
  await expect(page.locator("#mention-summary")).toContainText("Моя звезда");
  await page.locator("#mention-toggle").click();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 320, height: 800 });
  const change = page.getByRole("button", { name: "Заменить аккаунт" });
  await expect(page.locator("#mention-search")).toBeHidden();
  const panel = page.locator("#profile-mention");
  expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await change.click();
  await expect(page.locator("#mention-search")).toBeFocused();
  await page.locator("#mention-search").fill("Другой");
  await page.locator("#mention-cancel").click();
  await expect(change).toBeFocused();
  await expect(caption).toHaveValue("Моя звезда");
  await expect(page.locator("#mention-selected")).toContainText(account.name);
  await page.locator("#mention-remove").click();
  await expect(page.locator("#mention-search")).toHaveValue("");
  await expect(preview).toHaveCount(0);
  await page.locator("#profile-card-save").click();
  await expect.poll(() => saves[1]).toBeNull();
});
