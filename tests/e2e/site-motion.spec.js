const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const path = require("node:path");

const origin = "http://unqx.test";
const card = { name: "Амир", slug: "ABC123", theme: "default_dark", tariff: "premium" };
const user = {
  id: "fixture", displayName: card.name, email: "amir@example.org", plan: "premium", status: "active",
  hasPublicProfile: true, publicHandle: { type: "slug", value: card.slug, href: "/ABC123", status: "active" },
};

async function setup(page, themePresets = {}, limitedCardBadge = null, cardOptions = {}) {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    window.transitions = [];
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = (...args) => {
      const view = start(...args);
      view.ready.then(() => {
        const { motionScope, motionDirection } = document.documentElement.dataset;
        const animations = document.getAnimations().map(a => a.animationName).filter(Boolean);
        window.transitions.push({ scope: motionScope, direction: motionDirection, animations });
      }, () => {}); // Fast repeated taps can legitimately supersede a snapshot.
      return view;
    };
  });
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/admin/dashboard") {
      const body = await ejs.renderFile("src/views/admin/dashboard.ejs", {
        title: "Дашборд", cspNonce: "test", csrfToken: "test", assetVersion: "test", siteLoader: false,
        adminSession: { role: "admin", name: "Admin" }, activeTab: url.searchParams.get("tab"),
        query: {}, publicBaseUrl: origin, dashboardBasePath: "/admin/dashboard",
      });
      return route.fulfill({ contentType: "text/html", body });
    }
    const profile = url.pathname === "/profile";
    const draft = url.pathname === "/profile/card-preview/ABC123";
    if (profile || draft || url.pathname === "/ABC123") {
      const body = await ejs.renderFile("src/views/public/" + (profile ? "profile" : "card") + ".ejs", {
        title: "UNQX", cspNonce: "test", csrfToken: "test", assetVersion: "test",
        userSession: null, publicSettings: {}, siteLoader: false, themePresets,
        telegramBotUsername: "unqx_bot", reactivationWindowDays: 30, baseUrl: origin,
        canonicalUrl: origin + url.pathname, card, limitedCardBadge, ...cardOptions, editorPreview: draft ? "draft" : null,
        wishlist: cardOptions.wishlist ?? [{ id: "one", title: "Книга", priceUsd: 12, isVisible: true }],
      });
      return route.fulfill({ contentType: "text/html", body });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {
      user, card, slugs: [{ fullSlug: card.slug, status: "active", isPrimary: true }], items: [],
    } });
    if (!/^\/(css|js|vendor|images|assets|brand)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) }).catch(() => route.abort());
  });
}

async function checkMotion(page, scope, direction, animation) {
  if (!await page.evaluate(() => !!document.startViewTransition)) return;
  await expect.poll(() => page.evaluate(() => window.transitions.at(-1))).toMatchObject({
    scope, direction, animations: expect.arrayContaining([animation]),
  });
  await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
  await expect(page.locator("[data-motion-panel]")).toHaveCount(0);
}

async function checkCardTab(page) {
  const tabs = page.locator("#profile-card-categories");
  await expect.poll(() => tabs.evaluate(nav => {
    if (getComputedStyle(nav.querySelector(".card-tab-indicator"), "::after").content !== "none") return false;
    const indicator = nav.querySelector(".card-tab-indicator").getBoundingClientRect();
    const active = nav.querySelector('[aria-pressed="true"]').getBoundingClientRect();
    return Math.abs(indicator.left - active.left) < 1 && Math.abs(indicator.width - active.width) < 1;
  })).toBe(true);
  await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
}

for (const width of [390, 1366]) {
  test("personal details slide like a screen and design stays in the card tabs at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await setup(page);
    await page.goto(origin + "/profile");
    await expect(page.locator(".studio-person strong")).toHaveText(card.name);
    await page.locator(".studio-person").click();
    await expect(page.locator('[data-settings-panel="personal"]')).toBeVisible();
    await checkMotion(page, "screen", "forward", "unqx-push");
    await page.locator('[data-settings-category="account"]').click();
    await checkMotion(page, "screen", "back", "unqx-pop");
    await page.locator('.studio-home [data-tab-target="card"]').click();
    await checkMotion(page, "screen", "forward", "unqx-push");

    const tabs = page.locator("#profile-card-categories");
    const name = page.locator("#profile-card-name");
    await name.fill("Черновик");
    await tabs.getByText("Контакты").click();
    await checkCardTab(page);
    const top = (await tabs.boundingBox()).y;
    await tabs.getByText("Дизайн").click();
    await checkCardTab(page);
    await expect(page).toHaveURL(origin + "/profile#card");
    await expect(tabs.getByText("Дизайн")).toHaveAttribute("aria-pressed", "true");
    expect((await tabs.boundingBox()).y).toBeCloseTo(top, 0);
    await expect(page.locator("#profile-card-save")).toBeVisible();
    await expect(page.locator("#studio-design-save")).toBeHidden();
    await expect(page.locator("#profile-section-back")).toBeVisible();
    await expect(page.locator(".studio-inline-themes")).toBeHidden();
    await page.locator('[data-profile-design-tab="colors"]').click();
    await page.locator(".studio-inline-themes").click();
    await expect(page.locator('[data-profile-design-panel="themes"]')).toBeVisible();
    await tabs.getByText("Дополнения").click();
    await expect(page.locator('[data-card-editor-panel="music"]')).toBeVisible();
    await tabs.getByText("Данные").click();
    await expect(name).toHaveValue("Черновик");
    await tabs.getByText("Дизайн").click();
    await expect(tabs.getByText("Дизайн")).toHaveAttribute("aria-pressed", "true");
    const save = page.waitForRequest(req => req.method() === "PUT" && req.url() === origin + "/api/profile/card");
    await page.locator("#profile-card-save").click();
    expect((await save).postDataJSON().name).toBe("Черновик");
    await expect(page.locator("#profile-save-success-alert")).toBeVisible();
    await expect(tabs.getByText("Дизайн")).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page.locator(".studio-person")).toBeVisible();
  });

  test("profile screens, settings and Back preserve the draft at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: width === 390 ? "dark" : "light" });
    await setup(page);
    await page.goto(origin + "/profile#card");
    const name = page.locator("#profile-card-name");
    await expect(name).toHaveValue(card.name);
    await name.fill("Черновик");
    await page.locator(".profile-workspace-top-user").click();
    await checkMotion(page, "screen", "back", "unqx-pop");
    const security = page.locator('[data-settings-category="security"]');
    await security.click();
    await expect(page.locator('[data-settings-panel="security"]')).toBeVisible();
    await checkMotion(page, "panel", "forward", "unqx-panel-next");
    await page.locator('[data-settings-category="account"]').click();
    await checkMotion(page, "panel", "back", "unqx-panel-previous");
    await page.evaluate(() => {
      for (const key of ["security", "privacy", "account"]) {
        document.querySelector(`[data-settings-category="${key}"]`).click();
      }
    });
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await expect(page.locator('[data-settings-panel="account"]')).toBeVisible();
    await page.goBack();
    await checkMotion(page, "screen", "back", "unqx-pop");
    await expect(name).toHaveValue("Черновик");
    await page.goForward();
    await checkMotion(page, "screen", "forward", "unqx-push");
    await page.goBack();
    await checkMotion(page, "screen", "back", "unqx-pop");
    await page.locator('[data-card-editor-group="links contacts"]').click();
    await checkCardTab(page);
    await page.locator('[data-card-editor-group="main"]').click();
    await checkCardTab(page);
    await expect(name).toHaveValue("Черновик");
    if (width === 390) {
      await page.locator("#profile-mobile-preview").click();
      await checkMotion(page, "screen", "forward", "unqx-push");
      await page.locator("#profile-card-preview-back").click();
      await checkMotion(page, "screen", "back", "unqx-pop");
      await expect(name).toHaveValue("Черновик");
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    const count = await page.evaluate(() => window.transitions.length);
    await page.locator("#profile-section-back").click();
    await security.click();
    await expect(page.locator('[data-settings-panel="security"]')).toBeVisible();
    expect(await page.evaluate(() => window.transitions.length)).toBe(count);
  });
}

for (const theme of ["default_dark", "carbon_graphite"]) {
  test("public profile notices adapt to card width and palette in " + theme, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await setup(page, {}, null, {
      card: { ...card, theme },
      officialUnqBadge: { title: "ГОС. СЛУЖЕБНЫЙ ПРОФИЛЬ", line: "Закрепление согласовано с администрацией и руководством платформы." },
      staffBadge: { title: "ПРОФИЛЬ СОТРУДНИКА UNQX", line: "Владелец данного профиля является членом команды UNQX. Данные верифицированы и подтверждены администрацией платформы." },
    });
    await page.goto(origin + "/ABC123");
    const notices = page.locator(".unq-ref-profile-notice");
    await expect(notices).toHaveCount(2);
    await expect(notices.locator(".profile-notice-title")).toHaveText(["Гос. служебный профиль", "Профиль сотрудника UNQX"]);
    await expect(page.locator("body")).toHaveAttribute("data-card-theme", theme);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      const [first, second] = await Promise.all((await notices.all()).map(notice => notice.boundingBox()));
      expect(first.y + first.height).toBeLessThan(second.y);
      for (const notice of await notices.all()) {
        const [icon, title, copy] = await Promise.all((await notice.locator("svg, p").all()).map(el => el.boundingBox()));
        expect(icon.x).toBeCloseTo(copy.x);
        expect(icon.x + icon.width).toBeLessThan(title.x);
        expect(title.y + title.height).toBeLessThan(copy.y);
        expect(copy.x + copy.width).toBeLessThan(width);
        expect(await notice.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
    }
    const contrast = await notices.locator("p").evaluateAll(labels => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      function luminance(color) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, value => value / 255)
          .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        return .2126 * r + .7152 * g + .0722 * b;
      }
      return labels.map(label => {
        const text = luminance(getComputedStyle(label).color);
        const bg = luminance(getComputedStyle(label.parentElement).backgroundColor);
        return (Math.max(text, bg) + .05) / (Math.min(text, bg) + .05);
      });
    });
    expect(Math.min(...contrast)).toBeGreaterThanOrEqual(4.5);
  });
}

test("limited edition stays compact without overlapping its serial number", async ({ page }) => {
  await setup(page, {}, { eventName: "#1 Crystal-Like Drops", cardName: "Limited Card", editionLabel: "1 из 50" });
  await page.goto(origin + "/ABC123");
  const badge = page.locator(".unq-ref-limited-card-badge");
  await expect(badge).toBeVisible();
  const serial = badge.getByText("1 из 50", { exact: true });
  await expect(serial).toHaveCSS("background-image", "none");
  await expect(serial).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1366, 430, 390, 375, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const box = await badge.boundingBox();
    expect(box.height).toBeLessThanOrEqual(width > 500 ? 60 : 70);
    const details = await badge.locator(".unq-ref-limited-card-details").boundingBox();
    const edition = await serial.boundingBox();
    expect(details.x + details.width).toBeLessThan(edition.x);
    expect(edition.x + edition.width).toBeLessThan(box.x + box.width);
  }
});

test("public tabs slide without replacing the card, including on browser Back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setup(page);
  await page.goto(origin + "/ABC123");
  const host = await page.locator("[data-card-view]").elementHandle();
  await page.locator('[data-card-tab="wishlist"]').click();
  await checkMotion(page, "panel", "forward", "unqx-panel-next");
  await page.goBack();
  await checkMotion(page, "panel", "back", "unqx-panel-previous");
  expect(await host.evaluate(el => el.isConnected)).toBe(true);
});

test("settings and dialogs still work without native view transitions", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => { document.startViewTransition = undefined; });
  await setup(page);
  await page.goto(origin + "/profile#settings");
  await page.locator('[data-settings-category="security"]').click();
  const dialog = page.locator("#profile-password-modal");
  await page.locator("#profile-settings-change-password").click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("opacity", "1");
  await expect(dialog).toHaveCSS("transition-property", /opacity/);
  await page.locator("#profile-password-modal-close").click();
  await expect(dialog).toBeHidden();
  await page.locator('[data-settings-category="account"]').click();
  await expect(page.locator('[data-settings-panel="account"]')).toBeVisible();
  await expect(page.locator("[data-motion-panel]")).toHaveCount(0);
});

test("Dark Studio lets a signed-in user set one new password", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await setup(page);
  const changes = [];
  await page.route("**/api/auth/change-password", route => {
    changes.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto(origin + "/profile#settings");
  await expect(page.locator(".profile-workspace-main")).toHaveCSS("background-color", "rgb(16, 16, 16)");
  await expect(page.locator(".studio-home .studio-group").first()).toHaveCSS("background-color", "rgb(30, 30, 30)");
  await page.locator('[data-settings-category="security"]').click();
  await page.locator("#profile-settings-change-password").click();
  const form = page.locator("#profile-password-form");
  await expect(form.locator("input")).toHaveCount(1);
  const input = form.getByLabel("Новый пароль");
  await input.fill("short");
  await input.press("Enter");
  await expect(form.getByRole("alert")).toContainText("минимум 8");
  expect(changes).toEqual([]);
  await input.fill("test-password");
  await form.getByRole("button", { name: "Показать пароль" }).click();
  await expect(input).toHaveAttribute("type", "text");
  await form.getByRole("button", { name: "Сохранить" }).click();
  await expect(form).toBeHidden();
  await expect(input).toHaveValue("");
  expect(changes).toEqual([{ newPassword: "test-password" }]);
});

test("admin can edit the public info page and switch off revenue scenarios", async ({ page }) => {
  await setup(page);
  await page.route("**/api/admin/settings/info", route => route.fulfill({ json: {
    items: [
      { key: "info_intro", type: "textarea", label: "О платформе", value: "UNQX" },
      { key: "info_show_scenarios", type: "boolean", label: "Расчёт", value: true },
    ],
  } }));
  await page.goto(origin + "/admin/dashboard?tab=settings&setting=info");
  const panel = page.locator('[data-settings-panel="info"]');
  await expect(panel.locator("a")).toHaveAttribute("href", "/info");
  await panel.locator('[name="info_intro"]').fill("Новый текст");
  await panel.locator('[name="info_show_scenarios"]').uncheck();
  const sent = page.waitForRequest(req => req.method() === "PATCH" && req.url().endsWith("/settings/info"));
  await panel.locator('[data-settings-save="info"]').click();
  expect((await sent).postDataJSON()).toEqual({ info_intro: "Новый текст", info_show_scenarios: false });
});

test("admin settings and payment tabs transition once per click", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setup(page);
  await page.goto(origin + "/admin/dashboard?tab=settings");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator(".admin-shell")).toHaveCSS("background-color", "rgb(16, 16, 16)");
  await expect(page.locator(".admin-sidebar")).toHaveCSS("background-color", "rgb(27, 27, 27)");
  await page.locator('[data-settings-subtab="contacts"]').click();
  await expect(page.locator('[data-settings-panel="contacts"]')).toBeVisible();
  await checkMotion(page, "panel", "forward", "unqx-panel-next");
  await page.goto(origin + "/admin/dashboard?tab=payment-cards");
  await page.locator('[data-payment-panel-tab="editor"]').click();
  await expect(page.locator('[data-payment-panel="editor"]')).toBeVisible();
  await checkMotion(page, "panel", "forward", "unqx-panel-next");
  await page.locator('[data-payment-panel-tab="profiles"]').click();
  await checkMotion(page, "panel", "back", "unqx-panel-previous");
  if (await page.evaluate(() => !!document.startViewTransition)) {
    expect(await page.evaluate(() => window.transitions.length)).toBe(2);
  }
});

for (const width of [393, 768, 1366]) {
  test("Studio opens the theme gallery without a draft preview and saves at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: width === 768 ? "light" : "dark",
      reducedMotion: width === 768 ? "reduce" : "no-preference" });
    const presets = require("../../src/services/profile-editor-presets").getProfileEditorPresets();
    await setup(page, {
      signatureThemes: presets.signatureThemes.filter(item => item.id === "default_dark"),
      colorThemes: presets.colorThemes.filter(item => item.id === "color_blue"),
    });
    await page.route("**/profile/card-preview/theme/*", route => route.fulfill({ json: {} }));
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/profile");
    await expect(page.locator(".studio-person strong")).toHaveText(card.name);
    if (width === 393) await page.evaluate(() => window.scrollTo({ top: 120, behavior: "instant" }));
    await page.locator("#studio-open-design").click();
    await expect(page.locator("#profile-card-theme-options")).toBeInViewport();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator("#profile-card-preview-column")).toBeHidden();
    await expect(page.locator("#profile-card-live-preview")).not.toHaveAttribute("src", /.+/);
    await expect(page.locator(".studio-season-info")).toBeHidden();
    await expect(page.locator("#studio-design-save")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.locator('[data-profile-design-tab="colors"]').click();
    await page.locator('#profile-card-color-theme-options [data-theme="color_blue"]').click();
    await expect(page.locator('#profile-card-color-theme-options [data-theme="color_blue"]')).toHaveAttribute("aria-pressed", "true");
    await page.locator("#studio-themes-back").click();
    await page.route("**/api/profile/slugs/ABC123/qr", route => route.fulfill({ json: { url: "https://unqx.uz/ABC123" } }));
    await page.locator("#studio-qr").click();
    const qr = page.locator("#profile-qr-box canvas");
    await expect(qr).toBeVisible();
    expect((await qr.boundingBox()).width).toBeLessThanOrEqual(300);
    expect(await qr.evaluate(canvas => canvas.width)).toBe(900);
    await expect(page.locator("#profile-qr-modal")).toBeVisible();
    await page.locator("#profile-qr-close").click();
    const save = page.waitForRequest(req => req.method() === "PUT" && req.url() === origin + "/api/profile/card");
    await page.locator("#studio-design-save").click();
    expect((await save).postDataJSON()).toMatchObject({ name: card.name, theme: "color_blue" });
    await expect(page).toHaveURL(origin + "/profile");
    await expect(page.locator("#studio-open-design")).toBeVisible();
    await expect(page.locator("#profile-save-success-alert")).toBeVisible();
    if (width === 768) expect(await page.evaluate(() => window.transitions)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("Admins can open a card directly from the internal directory", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await setup(page);
  await page.route("**/api/admin/directory-entries?*", route => route.fulfill({
    json: { items: [{ name: "Амир", slug: "ABC123", excluded: false }], pagination: { total: 1, totalPages: 1 } },
  }));
  await page.goto(origin + "/admin/dashboard?tab=directory");
  const list = page.locator("#tab-directory");
  await expect(list.getByRole("link", { name: "ABC123" })).toHaveAttribute("href", "/ABC123");
  await expect(page.locator('a[href="/directory"]')).toHaveCount(0);
});

test("Name privacy is independent of unsaved personal details", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await setup(page);
  const changes = [];
  await page.route("**/api/profile/settings/**", route => {
    const data = route.request().postDataJSON();
    changes.push(data);
    return route.fulfill({ json: data });
  });
  await page.goto(origin + "/profile#settings");
  await page.locator(".studio-person").click();
  await expect(page.locator('[data-settings-panel="personal"]')).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
  await page.locator('[data-profile-setting-value="name"]').click();
  const name = page.locator("#profile-settings-display-name");
  await name.click();
  await expect(name).toBeFocused();
  await name.fill("Новое имя");
  await expect(name).toHaveValue("Новое имя");
  await page.locator('[data-settings-category="account"]').click();
  await expect(page.getByText("Показывать в каталоге")).toHaveCount(0);
  await page.locator('[data-settings-category="privacy"]').click();
  const visibility = page.locator("#profile-name-visibility");
  await visibility.check();
  await expect(visibility).toBeEnabled();
  await expect.poll(() => changes).toEqual([{ showInDirectory: true }]);
  await page.goBack();
  await page.locator(".studio-person").click();
  await expect(name).toHaveValue("Новое имя");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.locator('[data-profile-setting-value="city"]').click();
  await page.locator("#profile-settings-city").selectOption("Ташкент");
  await page.route("**/api/profile/settings", route => route.fulfill({
    json: { user: { ...user, ...route.request().postDataJSON() } },
  }));
  const save = page.waitForRequest(req => req.method() === "PATCH" && req.url() === origin + "/api/profile/settings");
  await page.locator("#profile-settings-save").click();
  const data = (await save).postDataJSON();
  expect(data).toMatchObject({ displayName: "Новое имя", city: "Ташкент" });
  expect(data).not.toHaveProperty("showInDirectory");
  await expect(page.locator("#profile-save-success-alert")).toBeVisible();
  await expect(page.locator('[data-profile-setting-value="name"]')).toHaveText("Новое имя");
  await expect(visibility).toBeChecked();
});

for (const width of [375, 768, 1440]) {
  test("Profile opens Studio directly with card, posts and analytics at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: width === 768 ? "light" : "dark" });
    await setup(page);
    await page.route("**/api/profile/bootstrap", route => route.fulfill({ json: {
      user, card, slugs: [{ fullSlug: card.slug, status: "active", stats: { views: 212, clicks: 25 } }],
      followSummary: { unreadFollowersCount: 3 },
      wallSummary: { canUseWall: true, canPostNow: true },
    } }));
    await page.route("**/api/profile/wall-posts?*", route => route.fulfill({ json: {
      items: [{ id: "post", status: "published", content: "Моя первая запись", createdAt: "2026-01-01T12:00:00Z" }],
    } }));
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin + "/profile");
    const logo = page.locator(".profile-workspace-top .profile-workspace-brand");
    const back = page.locator("#profile-section-back");
    await expect(back).toBeHidden();
    await expect(page.locator(".profile-workspace-mobile, #profile-more-dialog")).toHaveCount(0);
    const home = page.locator(".studio-home");
    await expect(page.locator(".profile-workspace-sidebar")).toHaveCount(0);
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute("href", "/");
    const icons = home.locator(".studio-icon");
    expect(await icons.count()).toBeGreaterThan(10);
    expect(await icons.evaluateAll(nodes => [...new Set(nodes.map(n => getComputedStyle(n).color))]))
      .toEqual([width === 768 ? "rgb(89, 89, 89)" : "rgb(161, 161, 161)"]);
    await expect(home.locator("#studio-community")).toHaveText("3");
    await expect(home.locator("#studio-community")).toBeVisible();
    await expect(home.locator("#profile-header-stat-views")).toHaveText("212");
    await expect(home.locator("#profile-overview-last-post")).toHaveText("Моя первая запись");
    await home.locator("#studio-preview-open").click();
    await expect(page.frameLocator("#profile-overview-preview").locator(".unq-ref-name")).toHaveText(card.name);
    await page.locator("#studio-preview [aria-label='Закрыть']").click();
    await home.locator('[data-tab-target="card"]').click();
    await expect(page.locator("#profile-card-name")).toHaveValue(card.name);
    await back.click();
    await home.locator('[data-tab-target="posts"]').click();
    await expect(page.locator("#profile-wall-list")).toContainText("Моя первая запись");
    await page.goBack();
    await home.locator("#profile-overview-create").click();
    await expect(page.locator("#profile-wall-composer-modal")).toBeVisible();
    await page.locator("#profile-wall-composer-close").click();
    await back.click();
    await home.locator('.studio-row[data-tab-target="analytics"]').click();
    await expect(page.locator('[data-tab-panel="analytics"]')).toBeVisible();
    if (width > 850) await expect(logo).toBeVisible();
    await back.click();
    await expect(home).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(errors).toEqual([]);
  });
}

test("Telegram link opens the bot, keeps the draft and confirms linking", async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await setup(page);
  const url = "https://t.me/unqx_bot?start=link_" + "a".repeat(32);
  await context.route("https://t.me/**", route => route.fulfill({ body: "Start" }));
  let linked = false;
  await page.route("**/api/profile/telegram/link/start", r => r.fulfill({ json: { url } }));
  await page.route("**/api/profile/telegram/link/status", r => r.fulfill({ json: {
    telegramLinked: linked, notificationsEnabled: linked,
  } }));
  await page.goto(origin + "/profile");
  const toggle = page.locator("#profile-settings-notifications");
  const connect = page.locator("#telegram-connect");
  await expect(toggle).toBeHidden();
  await expect(connect).toHaveAttribute("href", url);
  const opened = context.waitForEvent("page");
  await connect.click();
  const bot = await opened;
  await expect(bot).toHaveURL(url);
  await bot.close();
  await expect(page.locator("#telegram-link-copy")).toBeVisible();
  await page.locator("#profile-settings-telegram").fill("@draft");
  linked = true;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.locator("#profile-settings-unlink-telegram")).toBeVisible();
  await expect(page.locator("#telegram-link-copy")).toBeHidden();
  await expect(page.locator("#profile-settings-telegram")).toHaveValue("@draft");
  await page.locator('[data-settings-category="account"]').click();
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeVisible();
  await expect(connect).toBeHidden();
});

test("Telegram retries a failed preload without a blank window", async ({ page }) => {
  await setup(page);
  const url = "https://t.me/unqx_bot?start=link_" + "b".repeat(32);
  let attempts = 0;
  await page.route("**/api/profile/telegram/link/start", r => ++attempts === 1
    ? r.fulfill({ status: 500, json: { error: "Internal Server Error" } })
    : r.fulfill({ json: { url } }));
  await page.route("https://t.me/**", r => r.fulfill({ body: "Start" }));
  await page.goto(origin + "/profile#overview/security");
  await expect.poll(() => attempts).toBe(1);
  await page.locator("#profile-settings-link-telegram").click();
  await expect(page).toHaveURL(url);
});

test("Old Telegram settings links open account controls and return to the profile", async ({ page }) => {
  await setup(page);
  await page.goto(origin + "/profile?settings=security#settings");
  await expect(page.locator('[data-settings-panel="security"]')).toBeVisible();
  await page.locator('[data-settings-category="account"]').click();
  await expect(page.locator(".studio-home")).toBeVisible();
  await expect(page).toHaveURL(origin + "/profile#overview");
});

test("The mobile profile lists every workspace section and returns to the same row", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page);
  await page.goto(origin + "/profile#settings");
  await expect(page).toHaveURL(origin + "/profile#overview");
  const home = page.locator(".studio-home");
  const back = page.locator("#profile-section-back");
  const sections = await page.locator('[data-tab-panel]:not([data-tab-panel="overview"])')
    .evaluateAll(nodes => nodes.map(node => node.dataset.tabPanel).sort());
  expect(await home.locator(".studio-row[data-tab-target]")
    .evaluateAll(nodes => nodes.map(node => node.dataset.tabTarget).sort())).toEqual(sections);
  for (const key of sections) {
    const row = home.locator(`.studio-row[data-tab-target="${key}"]`);
    await row.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const before = await page.evaluate(() => window.scrollY);
    await row.click();
    await expect(page.locator(`[data-tab-panel="${key}"]`)).toBeVisible();
    await expect(back).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), key).toBe(320);
    await back.click();
    await expect(home).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, 0);
    await expect(row).toBeInViewport();
  }
  await home.locator('[data-tab-target="card"]').click();
  await page.locator("#profile-card-name").fill("Черновик");
  await expect(page.locator("#profile-card-save")).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(back).toBeInViewport({ ratio: 1 });
});

test("Back presses only the chevron and retains the full touch target", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setup(page);
  await page.goto(origin + "/profile#analytics");
  const back = page.locator("#profile-section-back");
  await back.hover();
  const target = await back.boundingBox();
  const scale = () => back.evaluate(el => getComputedStyle(el, "::before").scale);
  await page.mouse.down();
  await expect.poll(scale).toBe("0.84");
  await expect(back).toHaveCSS("outline-style", "none");
  await expect(back).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  expect(await back.evaluate(el => getComputedStyle(el, "::before").backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(await back.boundingBox()).toEqual(target);
  await page.mouse.move(300, 240);
  await page.mouse.up();
  await expect.poll(scale).toBe("none");
  await expect(back).toBeVisible();
});

test("Section Back works on a direct link and nested Studio screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await setup(page);
  await page.goto(origin + "/profile#analytics");
  await page.locator("#profile-section-back").click();
  await expect(page).toHaveURL(origin + "/profile#overview");
  await checkMotion(page, "screen", "back", "unqx-pop");
  const home = page.locator(".studio-home");
  await home.locator('[data-settings-category="badges"]').click();
  await expect(page.locator('[data-settings-panel="badges"]')).toBeVisible();
  await page.locator('[data-settings-category="account"]').click();
  await expect(home).toBeVisible();
  await home.locator("#studio-open-design").click();
  await expect(page.locator("#profile-section-back")).toBeHidden();
  await page.locator("#studio-design-back").click();
  await expect(home).toBeVisible();
});

test("Back closes a nested editor before returning to the profile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(page);
  const paymentCard = { id: "one", publicSlug: "test", title: "Оплата" };
  await page.route("**/api/profile/payment-cards", route => route.fulfill({ json: { paymentCards: [paymentCard] } }));
  await page.route("**/api/profile/payment-cards/one", route => route.fulfill({ json: { paymentCard } }));
  await page.goto(origin + "/profile");
  const home = page.locator(".studio-home");
  const back = page.locator("#profile-section-back");
  for (const [section, open, editor] of [
    ["payment-cards", "[data-pc-edit]", "#pc-editor"],
    ["wishlist", "#profile-wishlist-add", "#profile-wishlist-editor"],
  ]) {
    await home.locator(`[data-tab-target="${section}"]`).click();
    await page.locator(open).click();
    await expect(page.locator(editor)).toBeVisible();
    await back.click();
    await expect(page.locator(editor)).toBeHidden();
    await expect(page.locator(open)).toBeVisible();
    await back.click();
    await expect(home).toBeVisible();
  }
});

for (const colorScheme of ["dark", "light"]) {
  test("Studio fields and activity controls in " + colorScheme + " mode", async ({ page }) => {
    await page.setViewportSize({ width: colorScheme === "dark" ? 375 : 1024, height: 812 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await setup(page);
    const slugs = [{ fullSlug: card.slug, status: "active" }];
    const requests = ["new", "approved", "expired"].map((status, id) => ({ id: String(id), slug: "ABC12" + id, status }));
    await page.route("**/api/profile/bootstrap", r => r.fulfill({ json: { user, card, slugs, requests } }));
    await page.route("**/api/profile/analytics/bootstrap", r => r.fulfill({ json: { slugs, periods: [7, 30] } }));
    await page.route("**/api/profile/analytics?*", r => r.fulfill({ json: {
      kpi: { views: new URL(r.request().url()).searchParams.get("period") === "30" ? 50 : 12 },
    } }));
    await page.goto(origin + "/profile#overview/personal");
    await expect(page.locator("#profile-settings-display-name")).toHaveValue(user.displayName);
    const back = page.getByRole("button", { name: "Назад в профиль" });
    await expect(back).toHaveCSS("width", "44px");
    await expect(back).toHaveCSS("height", "44px");
    await expect(back).toHaveCSS("border-radius", "0px");
    await expect(back).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    expect(await back.evaluate(el => getComputedStyle(el, "::before").transitionDuration)).toBe("0s");
    await expect(back).toHaveCSS("backdrop-filter", "none");
    for (const id of ["display-name", "login", "city"]) {
      const field = page.locator("#profile-settings-" + id);
      await field.locator("xpath=ancestor::details/summary").click();
      await field.focus();
      const contrast = await field.evaluate(node => {
        const style = getComputedStyle(node);
        function luminance(rgb) {
          const [r, g, b] = rgb.match(/\d+/g).map(Number).map(v => v / 255)
            .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
          return .2126 * r + .7152 * g + .0722 * b;
        }
        const text = luminance(style.webkitTextFillColor || style.color);
        const bg = luminance(style.backgroundColor);
        return (Math.max(text, bg) + .05) / (Math.min(text, bg) + .05);
      });
      expect(contrast, id).toBeGreaterThanOrEqual(4.5);
    }
    await page.locator('[data-settings-category="account"]').click();
    await page.locator('.studio-home [data-tab-target="requests"]').click();
    const list = page.locator("#profile-requests-list");
    await expect(list.locator(".profile-request-card")).toHaveCount(3);
    await page.locator('#profile-requests-filters [data-filter="pending"]').click();
    await expect(list.locator(".profile-request-card")).toHaveCount(1);
    await expect(list.locator('[data-a="pay-request"]')).toBeVisible();
    await expect(list.locator('[data-a="cancel-request"]')).toBeVisible();
    await page.locator('#profile-requests-filters [data-filter="rejected"]').click();
    await expect(list).toContainText("Истекло");
    await page.locator("#profile-section-back").click();
    await page.locator('.studio-home .studio-row[data-tab-target="analytics"]').click();
    await expect(page.locator("#profile-analytics-views")).toHaveText("12");
    await page.locator('[data-analytics-period="30"]').click();
    await expect(page.locator("#profile-analytics-views")).toHaveText("50");
    await expect(page.locator('[data-analytics-period="90"]')).toBeDisabled();
  });
}

test("Seasonal tiles lead the gallery and can be applied and restored independently", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 790 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const presets = require("../../src/services/profile-editor-presets").getProfileEditorPresets();
  await setup(page, { signatureThemes: presets.signatureThemes.filter(item => item.id === "default_dark") });
  const themes = ["one", "two"].map(key => ({ key, title: key, coverUrl: "/brand/default-avatar.svg" }));
  await page.route("**/api/profile/bootstrap", r => r.fulfill({ json: { user, card, seasonalThemes: themes } }));
  const applied = [];
  await page.route("**/api/profile/card/seasonal-theme", r => {
    const { key } = r.request().postDataJSON();
    applied.push(key);
    return r.fulfill({ json: { seasonalThemes: themes.map(item => ({ ...item, selected: item.key === key })) } });
  });
  await page.goto(origin + "/profile#card/design");
  const gallery = page.locator("#profile-card-theme-options");
  const first = gallery.locator('[data-seasonal-apply="one"]');
  const regular = gallery.locator('[data-theme="default_dark"]');
  await expect(first).toBeInViewport({ ratio: 1 });
  await expect(gallery.locator(".studio-season-mark")).toHaveCount(2);
  expect((await first.boundingBox()).x).toBeLessThan((await regular.boundingBox()).x);
  await page.locator("#profile-theme-collection").click();
  expect((await first.boundingBox()).y).toBe((await regular.boundingBox()).y);
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(regular).toHaveAttribute("aria-pressed", "false");
  await page.locator("[data-seasonal-restore]").click();
  await expect(regular).toHaveAttribute("aria-pressed", "true");
  expect(applied).toEqual(["one", null]);
  await page.locator("#studio-design-back").click();
  await expect(page.locator("#profile-card-name")).toBeVisible();
  await page.locator("#profile-mobile-preview").click();
  await expect(page.frameLocator("#profile-card-live-preview").locator(".unq-ref-name")).toHaveText(card.name);
});

test("Inbox has flat rows, retains pagination when read and resets filters", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await setup(page);
  const items = ["one", "two"].map(id => ({ id, title: "Подписчик", type: "follow", createdAt: new Date().toISOString(), read: false }));
  await page.route("**/api/profile/notifications?*", r => {
    const params = new URL(r.request().url()).searchParams;
    const next = params.has("cursor");
    const empty = params.get("category") === "payments";
    return r.fulfill({ json: { unread: items.filter(i => !i.read).length, items: empty ? [] : [items[Number(next)]], nextCursor: next || empty ? null : "two" } });
  });
  await page.route("**/api/profile/notifications/read", r => {
    const { all, id } = r.request().postDataJSON();
    items.forEach(item => { if (all || item.id === id) item.read = true; });
    return r.fulfill({ json: { ok: true } });
  });
  await page.goto(origin + "/profile#notifications");
  await page.locator("#profile-notice-more").click();
  const rows = page.locator(".notice-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.last()).toHaveCSS("border-width", "0px");
  await expect(rows.last()).toHaveCSS("border-radius", "0px");
  await rows.last().click();
  await expect(page.locator("#profile-notice-unread")).toHaveText("1 непрочитанное");
  await expect(rows).toHaveCount(2);
  await page.locator("#profile-notice-read-all").click();
  await expect(page.locator(".notice-dot")).toHaveCount(0);
  await expect(rows).toHaveCount(2);
  await page.locator('[data-notice-category="payments"]').click();
  await expect(page.locator("#profile-notice-status")).toContainText("пока нет уведомлений");
  await expect(rows).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("Mobile profile keeps one opaque header above scrolling content", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 812 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await setup(page);
  await page.goto(origin + "/profile");
  const top = page.locator(".profile-workspace-top");
  const logo = top.locator(".profile-workspace-brand img");
  const checkHeader = async header => {
    await expect(header).toBeInViewport({ ratio: 1 });
    const style = await header.evaluate(node => {
      const css = getComputedStyle(node);
      return [css.backgroundColor, css.backdropFilter || css.webkitBackdropFilter, css.filter];
    });
    expect(style[0]).toMatch(/^rgb\(/);
    expect(style.slice(1)).toEqual(["none", "none"]);
  };
  await checkHeader(top);
  const start = await logo.boundingBox();
  expect(start).toMatchObject({ width: 90, height: 36 });
  expect(start.y).toBeGreaterThanOrEqual(14);
  await page.evaluate(() => window.scrollTo({ top: 360, behavior: "instant" }));
  await expect.poll(() => logo.boundingBox()).toEqual(start);
  await page.locator('.studio-home .studio-row[data-tab-target="analytics"]').click();
  await checkMotion(page, "screen", "forward", "unqx-push");
  await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
  await checkHeader(top);
  await page.locator("#profile-section-back").click();
  await checkMotion(page, "screen", "back", "unqx-pop");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(logo).toBeVisible();
  await checkHeader(top);
  await page.locator(".studio-person").click();
  await checkHeader(page.locator("#profile-settings-categories"));
});

test("Admin creates a free series promo and edits the allowed UNQs", async ({ page }) => {
  await setup(page);
  let items = [];
  await page.route("**/api/admin/promocodes**", route => {
    const request = route.request();
    if (request.url().endsWith("/settings")) return route.fulfill({ json: { settings: {} } });
    if (request.method() === "GET") return route.fulfill({ json: { items } });
    const data = request.postDataJSON();
    items = [{ ...data, id: "gift", code: data.promoCode, slugTargets: data.slugTargets.split(/,\s*/) }];
    return route.fulfill({ json: { ok: true, item: items[0] } });
  });
  await page.goto(origin + "/admin/dashboard?tab=promocodes");
  const form = page.locator("#promocodes-campaign-create-form");
  const field = name => form.locator('[name="' + name + '"]');
  await field("name").fill("Подарок");
  await field("promoCode").fill("test");
  await field("status").selectOption("active");
  await field("discountType").selectOption("free");
  await field("slugTargets").fill("LNZ");
  await expect(page.locator("#promo-rule-preview")).toContainText("LNZ000–LNZ999 · 0 сум");
  await form.locator('[type="submit"]').click();
  const row = page.locator("#promocodes-campaigns-table tr");
  await expect(row).toContainText("LNZ");
  expect(items[0]).toMatchObject({ slugTargets: ["LNZ"], discountValue: 100, discountType: "discount_percent" });
  await row.getByRole("button", { name: "Редактировать TEST" }).click();
  await expect(field("discountType")).toHaveValue("free");
  await expect(field("slugTargets")).toHaveValue("LNZ");
  await field("slugTargets").fill("LN");
  expect(await field("slugTargets").evaluate(el => el.validity.valid)).toBe(false);
  await field("slugTargets").fill("LNZ, AAA123");
  await form.locator('[type="submit"]').click();
  await expect(row).toContainText("AAA123");
});

test("Free UNQ requests show approval status without payment reminders", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  const requests = [{ id: "gift", slug: "LNZ123", status: "new", totalOneTime: 0, paymentRequired: false }];
  await page.route("**/api/profile/bootstrap", route => route.fulfill({ json: { user, card, requests, slugs: [] } }));
  await page.goto(origin + "/profile#requests");
  await expect(page.locator("#profile-requests-list")).toContainText("На подтверждении");
  await expect(page.locator('[data-a="pay-request"]')).toHaveCount(0);
  await expect(page.locator('[data-a="cancel-request"]')).toBeVisible();
});

test("follow privacy switches save independently and match the public messages", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await setup(page);
  const hidden = new Set();
  await page.route("**/api/profile/settings/follow-privacy", route => {
    const payload = route.request().postDataJSON();
    if (payload.hidden) hidden.add(payload.list);
    else hidden.delete(payload.list);
    return route.fulfill({ json: payload });
  });
  await page.goto(origin + "/profile#community");
  for (const list of ["followers", "following"]) {
    const toggle = page.locator('[data-tab-panel="community"] [data-follow-privacy="' + list + '"]');
    await toggle.check();
    await expect(toggle).toBeEnabled();
    await expect(page.locator('[data-settings-panel="privacy"] [data-follow-privacy="' + list + '"]')).toBeChecked();
  }
  expect([...hidden]).toEqual(["followers", "following"]);
  await page.route("**/api/cards/ABC123/follows?*", route => {
    const type = new URL(route.request().url()).searchParams.get("type");
    return route.fulfill({ json: { hidden: hidden.has(type), items: [] } });
  });
  await page.goto(origin + "/ABC123");
  await page.locator('[data-follow-open="followers"]').click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Пользователь скрыл своих подписчиков.")).toBeVisible();
  await dialog.locator('[data-follow-tab="following"]').click();
  await expect(dialog.getByText("Пользователь скрыл свои подписки.")).toBeVisible();
});

test("admin social counts can be saved separately for a user and a post", async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 820 });
  const saves = [];
  await page.route("**/admin/users/fixture/card", async route => {
    if (!route.request().isNavigationRequest()) return route.fallback();
    const body = await ejs.renderFile("src/views/admin/user-card.ejs", {
      userId: "fixture", cspNonce: "test", csrfToken: "test", assetVersion: "test",
      adminSession: { role: "admin", name: "Admin" }, siteLoader: false,
    });
    return route.fulfill({ contentType: "text/html", body });
  });
  await page.route("**/api/admin/users/fixture/wall-posts?*", route => route.fulfill({
    json: { items: [{ id: "first", content: "Тест", likesCount: 4, likesBoost: 3 }] },
  }));
  await page.route("**/api/admin/users/fixture/social-counts", route => {
    const values = route.request().postDataJSON();
    saves.push(values);
    return route.fulfill({ json: { ...values, likesCount: 1 + values.likesBoost } });
  });
  await page.goto(origin + "/admin/users/fixture/card#social-counts");
  const form = page.locator("#social-counts");
  await form.locator('[name="followersBoost"]').fill("123");
  await form.locator('[name="followingBoost"]').fill("17");
  await form.getByRole("button").click();
  await expect(form.getByRole("status")).toHaveText("Сохранено");
  const likes = page.locator("[data-likes-form]");
  await expect(likes.locator("input")).toHaveValue("3");
  await likes.locator("input").fill("23");
  await likes.getByRole("button").click();
  await expect(page.locator("[data-likes-total]")).toHaveText("24 лайков");
  expect(saves).toEqual([{ followersBoost: 123, followingBoost: 17 }, { postId: "first", likesBoost: 23 }]);
});

test("Studio uses the shared composer for editing and publishing", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 680 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await setup(page);
  const wallSummary = { canUseWall: true, canPostNow: true };
  const post = { id: "old", content: "Первый пост", status: "published", createdAt: "2026-01-01T10:00:00Z" };
  const changes = [];
  await page.route("**/api/profile/bootstrap", route => route.fulfill({ json: { user, card, slugs: [], wallSummary } }));
  await page.route("**/api/profile/wall-posts**", route => {
    const request = route.request();
    if (request.method() === "GET") return route.fulfill({ json: { items: [post], wallSummary } });
    const data = request.postDataJSON();
    changes.push([request.method(), data]);
    const id = request.method() === "POST" ? "new" : post.id;
    return route.fulfill({ json: { ok: true, wallSummary, post: { ...post, ...data, id } } });
  });
  await page.goto(origin + "/profile#posts");
  await page.getByLabel("Действия поста").click();
  await page.locator('[data-wall-action="edit"]').click();
  const editor = page.locator("#profile-wall-editor");
  await expect(editor).toHaveValue(post.content);
  await editor.fill("Обновлено");
  await page.locator("#profile-wall-submit").click();
  await expect(page.locator("#profile-wall-list")).toContainText("Обновлено");
  await page.locator("#profile-wall-open-composer").click();
  await expect(editor).toHaveValue("");
  await editor.fill("Второй пост");
  await page.locator("#profile-wall-submit").click();
  await expect(page.locator("#profile-wall-list")).toContainText("Второй пост");
  expect(changes).toEqual([
    ["PATCH", { content: "Обновлено", commentsEnabled: true }],
    ["POST", { content: "Второй пост", commentsEnabled: true }],
  ]);
});

for (const width of [320, 1366]) {
  test("save button keeps its shape through a slow request and retry at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: width === 320 ? "dark" : "light" });
    await setup(page);
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    let requests = 0;
    await page.route("**/api/profile/card", async route => {
      requests++;
      if (requests === 1) {
        await pending;
        return route.fulfill({ status: 400, json: { error: "Повторите попытку" } });
      }
      return route.fulfill({ json: { card } });
    });
    await page.goto(origin + "/profile#card");
    const name = page.locator("#profile-card-name");
    await expect(name).toHaveValue(card.name);
    await name.fill("Проверка");
    const save = page.locator("#profile-card-save");
    await save.scrollIntoViewIfNeeded();
    const geometry = () => save.evaluate(button => {
      const { x, width, height } = button.getBoundingClientRect();
      const { borderRadius, backgroundImage } = getComputedStyle(button);
      return { x, width, height, borderRadius, backgroundImage };
    });
    const initial = await geometry();
    await save.click();
    await expect(save).toBeDisabled();
    await expect(save).toHaveAttribute("aria-busy", "true");
    await expect(page.locator("#profile-card-save-status")).toHaveText("Сохраняем…");
    expect(await geometry()).toEqual(initial);
    const indicator = () => save.evaluate(button => getComputedStyle(button, "::after").animationName);
    expect(await indicator()).toContain("unqx-save-spin");
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await indicator()).toBe("none");
    await save.evaluate(button => button.click());
    release();
    await expect(page.locator("#profile-modal-close-top")).toBeVisible();
    await page.locator("#profile-modal-close-top").click();
    await expect(save).toBeEnabled();
    await expect(name).toHaveValue("Проверка");
    expect(requests).toBe(1);
    expect(await geometry()).toEqual(initial);
    await save.click();
    await expect(page.locator("#profile-save-success-alert")).toBeVisible();
    await expect(save).toHaveAttribute("aria-busy", "false");
    expect(await geometry()).toEqual(initial);
    expect(requests).toBe(2);
  });
}

test("compact notifications replace one another, clear on demand and respect reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await setup(page);
  await page.goto(origin + "/profile#card");
  const save = page.locator("#profile-card-save");
  await page.locator("#profile-card-name").fill("Новый текст");
  await save.click();
  const toast = page.locator("[data-toast]");
  await expect(toast).toHaveText("Изменения сохранены");
  await expect(toast).toBeVisible();
  await expect(toast).toHaveAttribute("data-tone", "success");
  await expect(toast).toHaveCSS("transition-duration", "0s");
  const box = await toast.boundingBox();
  expect(box.height).toBeLessThanOrEqual(48);
  expect(box.y + box.height).toBeLessThan((await save.boundingBox()).y);
  await page.evaluate(() => {
    window.UNQToast.show("Подождите", "info");
    window.UNQToast.show("Не удалось отправить комментарий. Повторите попытку.", "error");
  });
  await expect(toast).toHaveCount(1);
  await expect(toast).toHaveAttribute("data-tone", "error");
  await expect(toast.getByRole("status")).toContainText("Не удалось");
  expect((await toast.boundingBox()).width).toBeLessThan(320);
  await toast.getByRole("button", { name: "Закрыть уведомление" }).click();
  await expect(toast).toBeHidden();
  await page.evaluate(() => window.UNQToast.show("Готово"));
  await expect(toast).toBeVisible();
  await expect(toast).toBeHidden({ timeout: 5000 });
});

async function waitForListEntrance(page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.querySelector("main").getAnimations().map(animation => animation.finished));
  });
}

for (const width of [390, 1366]) {
  test("UNQ ELITE opens profiles like home and restores the filtered ranking at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await setup(page);
    const ranking = origin + "/leaderboard?period=month&type=person";
    const items = Array.from({ length: 40 }, (_, i) => ({
      rank: i + 1, slug: "ELT" + (100 + i), ownerName: "Участник " + i, views: 70 - i,
    }));
    const podium = width === 390;
    if (podium) items[0].slug = card.slug;
    else items[24].slugs = [items[24].slug, card.slug];
    const body = await ejs.renderFile("src/views/public/leaderboard.ejs", {
      title: "UNQ ELITE", description: "Рейтинг", cspNonce: "test", assetVersion: "test",
      siteLoader: false, userSession: null, period: "month", type: "person", items, userSummary: null,
    });
    await page.route(ranking, route => route.fulfill({ contentType: "text/html", body }));
    await page.addInitScript(() => {
      window.effects = [];
      document.addEventListener("animationstart", event => window.effects.push(event.animationName));
    });
    await page.goto(ranking);
    await waitForListEntrance(page);
    const link = page.locator((podium ? ".leaderboard-podium-name" : ".leaderboard-row-slugs") + ' a[href="/ABC123"]');
    await link.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = await link.boundingBox();
    const before = await page.evaluate(() => scrollY);
    if (!podium) expect(before).toBeGreaterThan(0);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(origin + "/ABC123");
    await expect.poll(() => page.evaluate(() => window.effects)).toContain("unqx-profile-open");
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await page.goBack();
    await expect(page).toHaveURL(ranking);
    await expect.poll(() => page.evaluate(() => window.effects)).toContain("unqx-profile-close");
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await expect(page.locator('select[name="period"]')).toHaveValue("month");
    await expect(page.locator('select[name="type"]')).toHaveValue("person");
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
  });

  test("home tap reveals a profile at the viewport point and aligns empty tabs at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await setup(page, {}, null, { wall: { enabled: true, items: [] }, wishlist: [] });
    await page.route(origin + "/", route => route.fulfill({ contentType: "text/html", body: `
      <!doctype html><link rel="stylesheet" href="/css/site-motion.css"><link rel="stylesheet" href="/css/base.css"><script src="/js/site-motion.js"></script>
      <main data-page="public-home" style="padding:1400px 0 400px;overflow-anchor:none"><section id="latest-slack" data-observe-reveal><a href="/ABC123" style="display:block;height:80px">Profile</a></section></main>` }));
    await page.goto(origin + "/");
    await waitForListEntrance(page);
    await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
    await page.addInitScript(() => {
      window.profileEffects = [];
      window.profileTiming = {};
      document.addEventListener("animationstart", event => {
        window.profileEffects.push(event.animationName);
        const effect = document.getAnimations().find(a => a.animationName === event.animationName)?.effect;
        if (!effect || !event.animationName.startsWith("unqx-")) return;
        const frames = effect.getKeyframes();
        window.profileTiming[event.animationName] = {
          duration: effect.getTiming().duration,
          easing: frames[0].easing === "linear" ? effect.getTiming().easing : frames[0].easing,
          opacity: frames.map(frame => frame.opacity),
          scales: frames.map(frame => new DOMMatrix(frame.transform || "none").a),
        };
      });
    });
    await page.mouse.click(101, 540);
    await expect(page.locator("[data-card-view]")).toBeVisible();
    await expect(page.locator("html")).toHaveCSS("--profile-origin", "101px 540px");

    await expect.poll(() => page.evaluate(() => window.profileEffects)).toContain("unqx-profile-open");
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await page.locator('[data-follow-open="followers"]').click();
    const reference = await page.locator("[data-follows-dialog][data-open]").evaluate(dialog => {
      const style = getComputedStyle(dialog);
      return {
        duration: parseFloat(style.transitionDuration) * 1000,
        easing: style.transitionTimingFunction.match(/cubic-bezier\([^)]+\)/)[0],
      };
    });
    expect(reference.duration).toBe(270);
    const open = await page.evaluate(() => window.profileTiming["unqx-profile-open"]);
    expect(open).toMatchObject({ ...reference, opacity: ["0", "1"] });
    expect(open.scales[0]).toBeGreaterThanOrEqual(0.99);
    await page.locator("[data-follow-close]").click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    const boxes = [];
    for (const tab of ["card", "posts", "wishlist"]) {
      await page.locator(`[data-card-tab="${tab}"]`).click();
      const message = page.locator(`[data-card-tab-panel="${tab}"] .unq-wall-empty`);
      await expect(message).toBeVisible();
      boxes.push(await message.evaluate(el => {
        const box = el.getBoundingClientRect();
        return [box.top - document.querySelector(".unq-wall-tabs").getBoundingClientRect().bottom, box.height];
      }));
    }
    expect(boxes).toEqual([boxes[0], boxes[0], boxes[0]]);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    if (width === 390) await page.evaluate(() => history.go(-3));
    else await page.locator(".public-card-nav-bar a").click();
    await expect(page).toHaveURL(origin + "/");
    await expect.poll(() => page.evaluate(() => window.profileEffects)).toContain("unqx-profile-close");
    await expect(page.locator("html")).toHaveCSS("--profile-origin", "101px 540px");
    await expect.poll(() => page.evaluate(() => window.profileEffects)).toContain("unqx-home-focus");
    const timing = await page.evaluate(() => window.profileTiming);
    expect(timing["unqx-profile-close"]).toMatchObject({ ...reference, opacity: ["1", "0"], scales: [1, 1] });
    expect(timing["unqx-home-focus"]).toMatchObject(reference);
    expect(timing["unqx-home-focus"].scales[0]).toBeLessThanOrEqual(1.01);
    await expect(page.locator("[data-observe-reveal]")).toHaveClass(/is-visible/);
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-scope");
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(900);
    // The live statistics above this section arrive after the home snapshot.
    await page.locator("main").evaluate(node => { node.style.paddingTop = "1472px"; });
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(972);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(972);
    await page.locator("main").evaluate(node => { node.style.paddingTop = "1500px"; });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(1000);
  });
}

test("appearance fades both ways and honours reduced motion", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await setup(page);
  await page.goto(origin + "/profile");
  const toggle = page.locator(".site-appearance-trigger:visible").first();
  const root = page.locator("html");
  await expect(root).not.toHaveClass(/site-appearance-changing/);
  await page.evaluate(() => {
    window.fades = [];
    document.addEventListener("transitionrun", e => {
      if (e.target === document.documentElement && e.propertyName === "background-color") {
        window.fades.push(e.target.dataset.siteAppearance);
      }
    });
  });
  for (const mode of ["dark", "light"]) {
    await toggle.click();
    await expect(root).toHaveAttribute("data-site-appearance", mode);
    await expect.poll(() => page.evaluate(() => window.fades)).toContain(mode);
    await expect(root).not.toHaveClass(/site-appearance-changing/);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toggle.click();
  await expect(root).toHaveAttribute("data-site-appearance", "dark");
  await expect(root).not.toHaveClass(/site-appearance-changing/);
});

for (const studio of [false, true]) {
  test(`post sheet slides up and springs back without losing focus in ${studio ? "Studio" : "feed"}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "no-preference" });
    await setup(page);
    const wallSummary = { canUseWall: true, canPostNow: true };
    await page.route("**/api/profile/bootstrap", route => route.fulfill({ json: { user, card, slugs: [], wallSummary } }));
    await page.route("**/api/profile/wall-posts**", route => route.fulfill({ json: { items: [], wallSummary } }));
    await page.route(origin + "/posts", async route => route.fulfill({
      contentType: "text/html",
      body: await ejs.renderFile("src/views/public/posts.ejs", {
        posts: [], cspNonce: "test", assetVersion: "test", csrfToken: "test", userSession: { ...user, userId: user.id },
      }),
    }));
    await page.goto(origin + (studio ? "/profile#posts" : "/posts"));
    const sheet = page.locator(".post-sheet");
    const input = page.locator("#profile-wall-editor");
    await page.locator(studio ? "#profile-wall-open-composer" : "[data-post-open-composer]").click();
    expect(await sheet.evaluate(el => el.getAnimations().some(a => a.id === "writer-enter" && a.effect.getTiming().duration === 390))).toBe(true);
    await expect(sheet).toHaveCSS("translate", "none");
    await input.fill("Черновик");
    // Emulate a software keyboard without resizing the layout viewport.
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, "height", { configurable: true, value: 478 });
      visualViewport.dispatchEvent(new Event("resize"));
    });
    const publish = page.locator("#profile-wall-submit");
    await expect(publish).toBeEnabled();
    const button = await publish.boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(478);
    expect(button.y).toBeGreaterThan(390);
    const box = await sheet.boundingBox();
    expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(844);
    expect(await sheet.evaluate(el => {
      const surface = document.elementFromPoint(100, 510);
      return surface === el && getComputedStyle(el).backgroundColor === getComputedStyle(el.querySelector("form")).backgroundColor;
    })).toBe(true);
    const y = box.y + (studio ? 35 : 300);
    await page.mouse.move(195, y);
    await page.mouse.down();
    await page.mouse.move(195, y + 160, { steps: 5 });
    expect((await sheet.boundingBox()).y).toBeGreaterThan(box.y + 140);
    await page.mouse.up();
    await expect.poll(async () => (await sheet.boundingBox()).y).toBeCloseTo(box.y, 0);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("Черновик");
    await page.locator("#profile-wall-composer-close").click();
    const exit = await sheet.evaluate(el => {
      const animation = el.getAnimations().find(a => a.id === "writer-exit");
      if (!animation) return null;
      animation.pause();
      animation.currentTime = 170;
      return el.getBoundingClientRect().top;
    });
    expect(exit).toBeGreaterThan(box.y + 30);
    expect(exit).toBeLessThan(844);
    await sheet.evaluate(el => el.getAnimations().find(a => a.id === "writer-exit").play());
    await expect(sheet).toBeHidden();
    await page.locator(studio ? "#profile-wall-open-composer" : "[data-post-open-composer]").click();
    await expect(input).toHaveValue("Черновик");
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
  });
}

test("Studio animates the new comment after refreshing the thread", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await setup(page);
  const wallSummary = { canUseWall: true, canPostNow: true };
  const post = { id: "post", status: "published", content: "Пост", createdAt: new Date().toISOString() };
  await page.route("**/api/profile/bootstrap", route => route.fulfill({ json: { user, card, slugs: [], wallSummary } }));
  await page.route("**/api/profile/wall-posts**", route => route.fulfill({ json: {
    items: [post], wallSummary, ok: true,
    post: { ...post, commentsCount: 1, comments: [{ id: "c1", content: "Ответ", createdAt: post.createdAt, author: { name: "Амир" } }] },
  } }));
  await page.goto(origin + "/profile#posts");
  await page.locator("[data-wall-discussion-open]").click();
  await page.locator("[data-wall-comment-input]").fill("Ответ");
  await page.locator("[data-wall-comment-submit]").click();
  await expect(page.locator("#profile-wall-discussion-count")).toHaveText("1");
  await expect(page.locator(".profile-wall-sheet-comment")).toContainText("Ответ");
  await expect(page.locator("[data-wall-comment-input]")).toHaveValue("");
});

test("profile and admin headers keep the same wordmark at every breakpoint", async ({ page }) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of ["/profile", "/admin/dashboard?tab=settings"]) {
    await page.goto(origin + route);
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 854 });
      const logo = page.locator("img.unqx-header-wordmark:visible");
      await expect(logo).toHaveCount(1);
      const box = await logo.boundingBox();
      expect(box).toMatchObject({ width: 90, height: 36 });
      expect(box.x).toBeGreaterThanOrEqual(0);
      if (route.startsWith("/admin")) {
        const actions = await page.locator(".admin-topbar-actions").boundingBox();
        expect(box.x + box.width).toBeLessThanOrEqual(actions.x);
        expect(actions.x + actions.width).toBeLessThanOrEqual(width);
      }
    }
  }
});

test("mobile status bar follows the dimmed profile header during a pending order", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await setup(page);
  await page.route("**/api/cards/order-precheck**", route => route.fulfill({ json: {
    authenticated: true, nextAction: "resume_pending", canPurchase: false,
    pendingOrder: { id: "pending", slug: "ABC123", totalOneTime: 0, paymentRequired: false },
  } }));
  await page.goto(origin + "/profile");
  await expect(page.locator(".studio-person")).toBeVisible();
  const meta = page.locator('meta[name="theme-color"]');
  for (const mode of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme: mode });
    const normal = mode === "dark" ? "#101010" : "#f5f5f5";
    await expect(meta).toHaveAttribute("content", normal);
    await page.evaluate(() => window.UNQOrderModal.open({}));
    await expect(page.locator("#order-modal-step-pending")).toBeVisible();
    await expect(meta).toHaveAttribute("content", mode === "dark" ? "#080808" : "#808080");
    await expect(page.locator("html")).toHaveCSS("background-color", mode === "dark" ? "rgb(8, 8, 8)" : "rgb(128, 128, 128)");
    await page.locator("#order-modal-close-top").click();
    await expect(page.locator("#order-modal-root")).toBeHidden();
    await expect(meta).toHaveAttribute("content", normal);
  }
});
