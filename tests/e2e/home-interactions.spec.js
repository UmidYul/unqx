const { test, expect } = require("@playwright/test");
const ejs = require("ejs");
const fs = require("node:fs/promises");
const path = require("node:path");

// Isolated UI fixtures: real templates/assets, with controlled API delays and prices.
// Run without a database: E2E_BASE_URL=http://unqx.test npx playwright test tests/e2e/home-interactions.spec.js
async function openHome(page, { price, availability, random, query = "?calcSlug=JCH843", count = 3, tagline, checkout, activeFlashSale = null, banners, supportPhone, advertisements, latestPublishedPosts = [], latestCreatedCards = [] } = {}) {
  const html = await ejs.renderFile(path.join(process.cwd(), "src/views/public/home.ejs"), {
    title: "UNQX", cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: { platform_tagline: tagline, contact_phone: supportPhone },
    baseUrl: "http://unqx.test", canonicalUrl: "http://unqx.test/", userSession: checkout?.user || null,
    testimonials: [], topWeeklyViews: Array.from({ length: count }, (_, i) => ({
      name: `Profile ${i}`, primarySlug: `AAA${String(i).padStart(3, "0")}`,
      avatarUrl: "/brand/default-avatar.svg",
    })), latestCreatedCards, latestPublishedPosts, slugTotalLimit: 17576000,
    activeFlashSale, nextDrop: null, telegramBotUsername: "unqx_bot", leaderboardEnabled: true, homePromoBanners: banners, advertisements,
  });
  await page.route(/^https?:/, async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== "unqx.test") return route.abort();
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: html });
    if (checkout && url.pathname === "/api/auth/me") {
      return route.fulfill({ json: { authenticated: Boolean(checkout.user), user: checkout.user } });
    }
    if (checkout && url.pathname === "/api/cards/order-precheck") {
      return route.fulfill({ json: {
        authenticated: Boolean(checkout.user), nextAction: checkout.user ? "checkout" : "login",
        canPurchase: Boolean(checkout.user), currentPlan: checkout.user?.plan || "none",
        orderKind: url.searchParams.get("orderKind"), pricing: checkout.pricing,
      } });
    }
    if (url.pathname === "/api/cards/slug-price") {
      if (price) return price(route, url.searchParams.get("slug"));
      return route.fulfill({ json: { price: 1170000, calculation: { basePrice: 100000, lettersMultiplier: 3, digitsMultiplier: 3, markupPercent: 30, markupAmount: 270000 } } });
    }
    if (url.pathname === "/api/random-free-slug" && random) return random(route);
    if (url.pathname === "/api/cards/availability") {
      if (availability) return availability(route);
      return route.fulfill({ json: { validFormat: true, available: true, suggestions: [] } });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: { available: true, items: [], suggestions: [] } });
    const file = path.join(process.cwd(), "public", url.pathname);
    try { await fs.access(file); return await route.fulfill({ path: file }); } catch { return route.abort(); }
  });
  await page.goto(`http://unqx.test/${query}`);
}

test("compact flash sale fits under the header and opens the sale details", async ({ page }) => {
  await openHome(page, {
    query: "", checkout: { user: { id: "test-user", plan: "none", firstName: "Амир" } },
    activeFlashSale: {
      title: "Flash Sale", discountPercent: 50, conditionLabel: "UNQ с цифрами 000",
      endsAt: new Date(Date.now() + 3600000),
    },
  });
  const sale = page.locator("[data-flash-sale-banner] button");
  await expect(sale).toContainText("−50%");
  await expect(sale.locator("[data-flash-countdown]")).toHaveText(/\d\d:\d\d:\d\d/);
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ colorScheme: width === 390 ? "dark" : "light" });
    const box = await sale.boundingBox();
    expect(box.height).toBeLessThanOrEqual(50);
    expect(box.x).toBeGreaterThanOrEqual(12);
    expect(box.x + box.width).toBeLessThanOrEqual(width - 12);
    expect(box.y).toBeGreaterThanOrEqual((await page.locator(".site-header").boundingBox()).height);
    expect((await page.locator("h1").boundingBox()).y).toBeGreaterThan(box.y + box.height);
    expect(await sale.locator(".site-flash-sale-title").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await sale.click();
  await expect(page.locator("#order-modal-flash-hero")).toBeVisible();
  await expect(page.locator("#order-modal-flash-discount")).toHaveText("-50%");
  await expect(page.locator('#order-modal-step-form [id*="physical-card"]')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 580 });
  await page.locator("#order-modal-letters").click();
  await page.locator("#order-modal-letters").fill("LNZ");
  await expect(page.locator("#order-modal-letters")).toBeInViewport();
  await expect(page.locator("#order-modal-close-top")).toBeInViewport();
});

const promoBanners = [
  { imageUrl: "/images/card.png", targetUrl: "https://t.me/unqx_uz", alt: "Конкурс в Telegram" },
  { imageUrl: "/brand/default-avatar.svg", targetUrl: "https://www.instagram.com/unqx", alt: "Новости в Instagram" },
];

for (const width of [390, 1366]) {
  test(`plays the header logo in place on load and reload at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: width === 390 ? "dark" : "light", reducedMotion: "no-preference" });
    await openHome(page, { query: "" });
    const logo = page.locator("img[data-header-motion]:visible").first();
    const source = () => logo.evaluate(img => img.currentSrc);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.locator(".unqx-site-loader")).toHaveCount(0);
    await expect.poll(source).toMatch(/^blob:/);
    const box = await logo.boundingBox();
    expect(box).toMatchObject({ width: 90, height: 36 });
    const firstPlayback = await source();
    await page.reload();
    await expect.poll(source).toMatch(/^blob:/);
    expect(await source()).not.toBe(firstPlayback);
    await expect(logo).toHaveJSProperty("naturalWidth", 447);
    const playback = await source();
    // Check after the final frame, including the previous timed SVG swap.
    await page.waitForTimeout(1200);
    expect(await source()).toBe(playback);
    expect(await logo.boundingBox()).toEqual(box);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(source).toMatch(/logojjs\.svg$/);
    expect(await logo.boundingBox()).toEqual(box);
  });
}

test("keeps a single uploaded banner clickable without carousel controls", async ({ page }) => {
  await openHome(page, { banners: [promoBanners[0]] });
  const section = page.getByRole("region", { name: "Промо-баннеры" });
  await expect(section.getByRole("link", { name: promoBanners[0].alt })).toHaveAttribute("href", promoBanners[0].targetUrl);
  await expect(section.getByRole("button")).toHaveCount(0);
});

test("rotates homepage banners back and forth on dark mobile and respects reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await openHome(page, { banners: promoBanners });
  const section = page.getByRole("region", { name: "Промо-баннеры" });
  const viewport = section.locator(".home-promo-viewport");
  const activeSlide = section.locator(".home-promo-slide:not([inert])");
  const dots = section.getByRole("group", { name: "Выбор баннера" }).getByRole("button");
  await viewport.scrollIntoViewIfNeeded();
  await expect(section.getByRole("button")).toHaveCount(2);
  await expect(dots.first()).toHaveAttribute("aria-current", "true");
  await expect(activeSlide).toHaveAttribute("href", promoBanners[0].targetUrl);
  await expect(activeSlide).toHaveAttribute("target", "_blank");
  await expect(activeSlide).toHaveAttribute("href", promoBanners[1].targetUrl, { timeout: 6500 });
  await expect(dots.last()).toHaveAttribute("aria-current", "true");
  await expect(activeSlide.locator("img")).toHaveJSProperty("complete", true);
  await expect(activeSlide).toHaveAttribute("href", promoBanners[0].targetUrl, { timeout: 6500 });
  await expect(viewport).toHaveCSS("aspect-ratio", "7 / 3");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await dots.last().click();
  await expect(activeSlide).toHaveAttribute("href", promoBanners[1].targetUrl);
  await dots.first().click();
  await expect(activeSlide).toHaveAttribute("href", promoBanners[0].targetUrl);
});

test("uses compact theme-aware dots on one continuous homepage background", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const third = { imageUrl: "/images/card.png", targetUrl: "https://example.com/news", alt: "Новости UNQX" };
  await openHome(page, { banners: [...promoBanners, third] });
  const section = page.getByRole("region", { name: "Промо-баннеры" });
  const dots = section.getByRole("button");
  await expect(dots).toHaveCount(3);
  await dots.last().click();
  await expect(section.getByRole("link")).toHaveAttribute("href", third.targetUrl);
  await expect(dots.last()).toHaveAttribute("aria-current", "true");
  const dotColor = (dot) => dot.evaluate((button) => getComputedStyle(button, "::before").backgroundColor);
  await expect.poll(() => dotColor(dots.last())).toBe("rgb(255, 255, 255)");
  await expect.poll(() => dotColor(dots.first())).toBe("rgb(133, 133, 133)");

  const assertLayout = async (canvasColor) => {
    const layout = await page.evaluate(() => {
      const canvas = getComputedStyle(document.querySelector('[data-page="public-home"]'));
      const dotsBottom = document.querySelector(".home-promo-dots").getBoundingClientRect().bottom;
      const calculatorTop = document.querySelector("#calculator > div").getBoundingClientRect().top;
      return {
        canvasColor: canvas.backgroundColor,
        canvasImage: canvas.backgroundImage,
        gap: calculatorTop - dotsBottom,
        sections: [".home-hero-section", ".home-promo-section", "#calculator", "#latest-posts", "#latest-slack"]
          .map((selector) => {
            const style = getComputedStyle(document.querySelector(selector));
            return [style.backgroundColor, style.backgroundImage];
          }),
      };
    });
    expect(layout.canvasColor).toBe(canvasColor);
    expect(layout.canvasImage).toContain("linear-gradient");
    expect(layout.canvasImage).toContain(canvasColor);
    expect(layout.gap).toBeGreaterThanOrEqual(20);
    expect(layout.gap).toBeLessThanOrEqual(44);
    for (const section of layout.sections) {
      expect(section).toEqual(["rgba(0, 0, 0, 0)", "none"]);
    }
  };
  await assertLayout("rgb(16, 16, 16)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => dotColor(dots.last())).toBe("rgb(32, 32, 32)");
  await assertLayout("rgb(245, 245, 245)");
});

test("keeps the mobile menu and highlighted homepage elements free of decorative borders", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await openHome(page);
  await page.locator("[data-menu-toggle]").click();
  const menu = page.locator("[data-mobile-menu]");
  await expect(menu).toBeVisible();
  const links = menu.locator(".site-mobile-link");
  await expect(links).toHaveText(["UNQ ELITE", "Посты", "P2P", "Карты"]);
  for (const link of await links.all()) await expect(link).toHaveCSS("border-bottom-width", "0px");
  await expect(page.locator(".site-header .site-appearance-trigger:visible")).toHaveCSS("border-top-width", "0px");
  await expect(page.locator("#home-live-stats")).toHaveCSS("border-top-width", "0px");
  await expect(page.locator(".home-profile-marquee")).toHaveCSS("border-top-width", "0px");
  await expect(page.locator(".home-site-footer")).toHaveCSS("border-top-width", "0px");
});

test("only the five latest public UNQs render on mobile and desktop", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const latestCreatedCards = Array.from({ length: 20 }, (_, index) => ({
    slug: index === 0 ? "123456789012" : "ZZZ" + (100 + index),
    name: "Длинное имя владельца",
  }));
  await openHome(page, { latestCreatedCards });
  const section = page.locator("#latest-slack");
  const cards = section.locator(".home-latest-unq-card");
  await expect(cards).toHaveCount(5);
  await expect(cards.last()).toHaveAttribute("href", "/ZZZ104");
  await expect(section.locator("details, summary")).toHaveCount(0);
  await expect(section.getByText(/Показать ещё/)).toHaveCount(0);
  for (const width of [320, 768, 1080, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(section.locator(".home-latest-unq-card:visible")).toHaveCount(5);
    const longest = cards.first().locator(".home-latest-unq-username");
    expect(await longest.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await cards.evaluateAll(items => items.every(item => item.getBoundingClientRect().right <= innerWidth))).toBe(true);
  }
});

test("keeps the compact ranking clickable and the homepage footer transparent", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await openHome(page, {
    supportPhone: "+998 33 000 00 00",
    advertisements: [{ imageUrl: "/brand/unq-logo.svg", targetUrl: "https://ego.uz" }],
  });
  const rating = page.locator(".home-rating");
  const cards = rating.locator(".home-podium-card");
  const footer = page.locator(".home-site-footer");
  await expect(rating).toHaveCSS("border-top-width", "0px");
  await expect(rating).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(rating).toHaveCSS("box-shadow", "none");
  await expect(rating.locator(".home-place-label, .home-eye, .home-profile-arrow")).toHaveCount(0);
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toHaveAttribute("href", "/AAA000");
  await expect(cards.first()).toHaveCSS("border-top-width", "1px");
  await expect(cards.first().locator(".home-view-count")).toBeVisible();
  const desktopHeight = (await cards.first().boundingBox()).height;
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const legal = footer.locator(".home-legal-copy");
    expect((await legal.boundingBox()).height).toBeLessThan(20);
    expect(await legal.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const [podium, heading, siblingHeading] = await Promise.all(
      [rating.locator(".home-podium"), rating.locator("h2"), page.locator("#latest-slack h2")].map((element) => element.boundingBox()),
    );
    expect(podium.x).toBe(siblingHeading.x);
    expect(podium.width).toBe(siblingHeading.width);
    expect(heading.x).toBe(siblingHeading.x);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rating).toHaveCSS("border-top-width", "0px");
  const positions = await Promise.all((await cards.all()).map(card => card.boundingBox()));
  expect(positions.map(position => position.y)).toEqual([...positions].sort((a, b) => a.y - b.y).map(position => position.y));
  expect(positions[0].height).toBeLessThan(desktopHeight);
  await expect(footer).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(footer).toHaveText("© 2026 UNQX · Ташкент, Узбекистан");
  await expect(footer.locator("a, nav, img, svg")).toHaveCount(0);
});

test("switches theme in one click and remembers it", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await openHome(page);
  const trigger = page.getByRole("button", { name: "Тёмная тема" }).filter({ visible: true });
  await expect(trigger).toHaveAttribute("aria-pressed", "true");
  await expect(trigger).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await trigger.click();
  await expect(page.locator("html")).toHaveAttribute("data-site-appearance", "light");
  await expect(trigger).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-site-appearance", "light");
  await page.setViewportSize({ width: 1280, height: 800 });
  await trigger.click();
  await expect(page.locator("html")).toHaveAttribute("data-site-appearance", "dark");
  await expect(trigger).toHaveAttribute("aria-pressed", "true");
});

function priceGate() {
  const pending = new Map();
  return {
    pending,
    handler: (route, slug) => new Promise((done) => {
      pending.set(slug, async (json, status = 200) => {
        await route.fulfill({ json, status }).catch(() => {});
        done();
      });
    }),
  };
}

async function setCombination(page, letters, digits) {
  await page.locator("#calc-letters").fill(letters);
  await page.locator("#calc-digits").fill(digits);
}

test("displays the admin headline without animation", async ({ page }) => {
  const tagline = "Новый год уже близок 🎄 & 2027";
  await page.setViewportSize({ width: 390, height: 844 });
  await openHome(page, { tagline });
  await expect(page.locator("body")).toHaveClass(/motion-ready/);
  const title = page.getByRole("heading", { level: 1, name: tagline, exact: true });
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS("opacity", "1");
  expect(await title.evaluate((element) => element.getAnimations({ subtree: true }).length)).toBe(0);
});

test.describe("touch focus", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("keeps page scale fixed when tapping or pinching the mobile menu", async ({ page, context, browserName }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openHome(page);
    await page.locator("[data-menu-toggle]").tap();

    const menu = page.locator("[data-mobile-menu]");
    await expect(menu).toBeVisible();
    await expect(menu).toHaveCSS("touch-action", "pan-x pan-y");
    const { x, y, width, height } = await menu.boundingBox();
    await page.touchscreen.tap(x + 7, y + 40);
    await page.touchscreen.tap(x + 7, y + 40);

    if (browserName === "chromium") {
      const session = await context.newCDPSession(page);
      await session.send("Input.synthesizePinchGesture", {
        x: Math.round(x + width / 2),
        y: Math.round(y + height / 2),
        scaleFactor: 1.6,
        relativeSpeed: 600,
        gestureSourceType: "touch",
      });
    }

    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
  });

  test("highlights the rounded field without an inner outline in either theme", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await openHome(page);
    const input = page.locator("#home-slug-input");
    const wrapper = page.locator("#hero-check > div");

    for (const theme of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator("html")).toHaveAttribute("data-site-appearance", theme);
      await input.blur();
      const restingShadow = await wrapper.evaluate((element) => getComputedStyle(element).boxShadow);
      await input.tap();
      await expect(input).toBeFocused();
      await expect(input).toHaveCSS("outline-style", "none");
      await expect(wrapper).not.toHaveCSS("box-shadow", restingShadow);
    }

    await input.fill("BBB002");
    await expect(input).toHaveValue("BBB002");
  });
});

test("official series uses the compact neutral notice in search and calculator", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHome(page, { query: "?calcSlug=UZB525" });
  await page.locator("#home-slug-input").fill("UZB525");
  await page.locator("#home-slug-check").click();
  const notices = page.locator(".home-official-unq-notice .official-purchase");
  await expect(notices).toHaveCount(2);
  for (const [width, colorScheme] of [[320, "light"], [390, "dark"], [1366, "dark"]]) {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme });
    for (const notice of await notices.all()) {
      await expect(notice.locator(".official-purchase-title")).toBeVisible();
      await expect(notice.locator(".official-purchase-copy")).toContainText("согласования");
      await expect(notice).toHaveCSS("background-color", colorScheme === "dark" ? "rgb(27, 27, 27)" : "rgb(255, 255, 255)");
      await expect(notice).toHaveCSS("background-image", "none");
      await expect(notice).toHaveCSS("border-top-width", "0px");
      await expect(notice.locator(".official-purchase-icon")).toHaveCSS("width", "16px");
      expect(await notice.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
  }
  await page.locator("#home-slug-input").fill("ABC123");
  await page.locator("#home-slug-check").click();
  await expect(page.locator("#home-slug-official-notice")).toBeHidden();
});

test("uses mint reservation buttons and neutral ranking cards in both appearances", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHome(page, {
    activeFlashSale: {
      title: "Flash Sale", discountPercent: 80, conditionLabel: "Все UNQ", endsAt: new Date(Date.now() + 3600000),
    },
    price: route => route.fulfill({ json: { price: 234000, basePrice: 1170000, hasFlashSale: true, discountPercent: 80 } }),
  });
  const blue = await page.locator(".site-flash-sale-discount").evaluate(node => getComputedStyle(node).backgroundImage);
  expect(blue).toContain("rgb(36, 107, 224)");
  expect(blue).toContain("rgb(24, 74, 163)");
  await expect(page.locator("#calc-flash-final-price")).toHaveText(/234\s000/);
  for (const [colorScheme, width] of [["light", 1366], ["dark", 390]]) {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await expect(page.locator("html")).toHaveAttribute("data-site-appearance", colorScheme);
    for (const selector of ["#home-slug-check", ".site-header-cta", "#order-modal-submit"]) {
      await expect(page.locator(selector)).toHaveCSS("background-image", blue);
    }
    const podium = page.locator(".home-podium-card");
    await expect(podium).toHaveCount(3);
    for (const card of await podium.all()) {
      await expect(card).toHaveCSS("background-image", "none");
      await expect(card).toHaveCSS("background-color", colorScheme === "dark" ? "rgb(27, 27, 27)" : "rgb(255, 255, 255)");
    }
    await expect(page.locator("#calc-reserve-link")).toHaveCSS("color", "rgb(16, 56, 41)");
    await expect(page.locator("#calc-reserve-link")).toHaveCSS("background-color", "rgb(149, 228, 188)");
    const surface = await page.locator("#calc-result").evaluate(node => {
      const style = getComputedStyle(node, "::before");
      return { image: style.backgroundImage, color: style.backgroundColor };
    });
    expect(surface.image).toBe("none");
    await expect(page.locator('[data-page="public-home"]')).toHaveCSS("background-color", surface.color);
    await expect(page.locator("#calc-flash-final-price")).toHaveCSS("color", colorScheme === "light" ? "rgb(4, 120, 87)" : "rgb(149, 228, 188)");
  }
});

test("moves the check gradient in both themes and respects reduced motion", async ({ page }) => {
  await openHome(page);
  const button = page.getByRole("button", { name: "Проверить", exact: true });
  const surface = () => button.evaluate((element) => {
    const style = getComputedStyle(element, "::before");
    return { gradient: style.backgroundImage, animation: style.animationName, transform: style.transform };
  });

  const light = await surface();
  expect(light.animation).toBe("home-check-gradient");
  expect(light.gradient).toContain("linear-gradient");
  await expect(button).toHaveCSS("border-top-width", "0px");
  await expect.poll(async () => (await surface()).transform).not.toBe(light.transform);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-site-appearance", "dark");
  const dark = await surface();
  expect(dark.gradient).not.toBe(light.gradient);
  expect(dark.animation).toBe("home-check-gradient");
  await expect(button).toHaveCSS("border-top-width", "0px");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect.poll(async () => (await surface()).animation).toBe("none");
  await page.locator("#home-slug-input").fill("JCH843");
  await button.click();
  await expect(page.locator("#home-slug-status-text")).toContainText("JCH843");
});

test("keeps the purchase dialog and the daily view count readable in both themes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await openHome(page, { checkout: {} });
  const count = page.locator('[data-place="2"] .home-view-count');
  const views = page.locator('[data-place="2"] .home-views');
  await expect(count).toHaveCSS("color", "rgb(250, 250, 250)");
  await expect(views).toHaveCSS("border-top-width", "0px");
  await page.evaluate(() => window.UNQOrderModal.open({ slug: "JCH843", plan: "premium" }));
  const modal = page.locator("#order-modal-dialog");
  await expect(page.locator("#order-modal-step-auth")).toBeVisible();
  await expect(modal).toHaveCSS("background-color", "rgb(27, 27, 27)");
  await page.locator("#order-modal-root").evaluate((element) => { element.dataset.modalTone = "flash"; });
  await expect(modal).toHaveCSS("background-image", "none");
  await expect(page.locator("#order-modal-step-auth")).toHaveCSS("background-color", "rgb(27, 27, 27)");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(count).toHaveCSS("color", "rgb(32, 32, 32)");
  await expect(modal).toHaveCSS("color", "rgb(32, 32, 32)");
});

test("selects Premium month and year directly and updates the renewal total", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await openHome(page, { checkout: {
    user: { id: "test-user", userId: "test-user", plan: "premium", firstName: "UNQX" },
    pricing: { planPremiumMonthlyPriceUzs: 30000, planPremiumYearlyPriceUzs: 175000 },
  } });
  await page.evaluate(() => window.UNQOrderModal.open({ plan: "premium", orderKind: "subscription_renewal" }));
  const term = page.getByRole("group", { name: "Срок Premium" });
  const total = page.locator("#order-modal-total-now");
  await expect(term.getByRole("radio", { name: /На месяц/ })).toBeChecked();
  await expect(total).toHaveText(/30\s000 сум/);
  await term.getByText("На год", { exact: true }).click();
  await expect(term.getByRole("radio", { name: /На год/ })).toBeChecked();
  await expect(total).toHaveText(/175\s000 сум/);
  await expect(page.locator("#order-modal-total-monthly")).toContainText("365 дней");
  await term.getByText("На месяц", { exact: true }).click();
  await expect(total).toHaveText(/30\s000 сум/);
});

test("smoothly forms the server price and combination without waiting for recommendations", async ({ page }) => {
  const gate = priceGate();
  await openHome(page, { price: gate.handler, availability: () => new Promise(() => {}) });
  const card = page.locator("#calc-result");
  const loader = card.locator(".calc-quote-loader");
  await expect(card).toHaveAttribute("data-quote-state", "loading");
  await expect(loader).toBeVisible();
  await expect(loader).toHaveText("");
  await expect(card).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(card).toHaveCSS("box-shadow", "none");
  await expect.poll(() => card.evaluate((node) => getComputedStyle(node, "::before").opacity)).toBe("0");
  await expect(loader).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const home = page.locator('[data-page="public-home"]');
  const matrix = loader.locator(".calc-quote-matrix");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(home).toHaveCSS("background-color", "rgb(16, 16, 16)");
  const darkDots = await matrix.evaluate((node) => getComputedStyle(node).backgroundColor);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(home).toHaveCSS("background-color", "rgb(245, 245, 245)");
  await expect(matrix).not.toHaveCSS("background-color", darkDots);
  await expect(page.locator("#calc-status-text")).toBeEmpty();
  await page.evaluate(() => {
    window.priceValues = [];
    window.quoteStates = [];
    window.quoteBorders = [];
    const card = document.getElementById("calc-result");
    new MutationObserver(() => {
      window.quoteStates.push(card.dataset.quoteState || "revealed");
      window.quoteBorders.push(getComputedStyle(card).borderTopColor);
    }).observe(card, { attributes: true, attributeFilter: ["data-quote-state"] });
    const node = document.getElementById("calc-result-price");
    new MutationObserver(() => window.priceValues.push(node.textContent.replace(/\s/g, "")))
      .observe(node, { childList: true, subtree: true, characterData: true });
  });
  await page.waitForTimeout(100);
  await expect(page.locator("#calc-result-price")).toHaveText("—");
  expect(await page.evaluate(() => window.priceValues)).toEqual([]);
  await gate.pending.get("JCH843")({ price: 1170000, calculation: {
    basePrice: 100000, lettersMultiplier: 3, digitsMultiplier: 3, markupPercent: 30, markupAmount: 270000,
  } });
  await expect(card).toHaveAttribute("data-animating", "true");
  const reels = page.locator(".calc-slug-reel-track");
  await expect(reels).toHaveCount(6);
  const firstTransform = await reels.first().evaluate((node) => getComputedStyle(node).transform);
  await page.waitForTimeout(100);
  expect(await reels.first().evaluate((node) => getComputedStyle(node).transform)).not.toBe(firstTransform);
  await expect(card).toBeVisible();
  await expect(page.locator("#calc-result-price")).toHaveText(/1\s170\s000/);
  await expect(page.locator("#calc-result-formula")).toContainText("наценка 30%");
  await expect(card).not.toHaveAttribute("data-animating", "true");
  await expect(loader).toBeHidden();
  expect(await page.evaluate(() => window.quoteStates)).toEqual(["dimming", "revealed"]);
  expect(await page.evaluate(() => window.quoteBorders)).toEqual(["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"]);
  await expect(card).toHaveCSS("border-top-color", "rgb(222, 222, 222)");
  await expect(page.locator("#calc-result-slug")).toHaveText("JCH843");
  const values = await page.evaluate(() => window.priceValues.map(Number));
  expect(values.length).toBeGreaterThan(10);
  expect(values.at(-1)).toBe(1170000);
  expect(values.every((value, index) => value >= 0 && value <= 1170000
    && (index === 0 || value >= values[index - 1]))).toBe(true);
});

test("settles an interrupted formation before waiting for another quote", async ({ page }) => {
  const gate = priceGate();
  await openHome(page, { price: gate.handler });
  await gate.pending.get("JCH843")({ price: 1170000 });
  await expect(page.locator("#calc-result")).toHaveAttribute("data-animating", "true");
  await setCombination(page, "XYZ", "111");
  await expect(page.locator("#calc-result-price")).toHaveText(/1\s170\s000/);
  await expect(page.locator("#calc-result-slug")).toHaveText("JCH843");
  await page.waitForTimeout(900);
  await expect(page.locator("#calc-result-price")).toHaveText(/1\s170\s000/);
  await gate.pending.get("XYZ111")({ price: 650000, source: "override" });
  await expect(page.locator("#calc-result-price")).toHaveText(/650\s000/);
  await expect(page.locator("#calc-result-slug")).toHaveText("XYZ111");
});

test("combination glyphs keep their baseline when the reels settle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const gate = priceGate();
  await openHome(page, { price: gate.handler, query: "?calcSlug=DYP534" });
  await gate.pending.get("DYP534")({ price: 650000 });
  await expect(page.locator(".calc-slug-reel-track")).toHaveCount(6);
  const rolled = await page.locator("#calc-result-slug").evaluate((node) => {
    node.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
    const range = document.createRange();
    range.selectNodeContents(node.querySelector(".calc-slug-reel-track > span:last-child"));
    const { x, y, height } = range.getBoundingClientRect();
    const block = node.getBoundingClientRect();
    return { x: x - block.x, y: y - block.y, height, blockHeight: block.height };
  });
  await expect(page.locator("#calc-result-slug")).toHaveText("DYP534");
  const settled = await page.locator("#calc-result-slug").evaluate((node) => {
    const range = document.createRange();
    range.setStart(node.firstChild, 0);
    range.setEnd(node.firstChild, 1);
    const { x, y, height } = range.getBoundingClientRect();
    const block = node.getBoundingClientRect();
    return { x: x - block.x, y: y - block.y, height, blockHeight: block.height };
  });
  expect(settled.x).toBeCloseTo(rolled.x, 1);
  expect(settled.y).toBeCloseTo(rolled.y, 1);
  expect(settled.height).toBeCloseTo(rolled.height, 1);
  expect(settled.blockHeight).toBeCloseTo(rolled.blockHeight, 1);
});

test("respects reduced motion and preserves the crossed-out flash price", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openHome(page, { price: (route) => route.fulfill({ json: {
    price: 650000, hasFlashSale: true, basePrice: 1000000, discountPercent: 35,
  } }) });
  await expect(page.locator("#calc-flash-final-price")).toHaveText(/650\s000/);
  await expect(page.locator("#calc-result-price .line-through")).toHaveText(/1\s000\s000/);
  await expect(page.locator("#calc-result-slug")).toHaveText("JCH843");
  await expect(page.locator(".calc-slug-reel")).toHaveCount(0);
  await expect(page.locator("#calc-result")).not.toHaveAttribute("data-animating", "true");
});

test("ignores stale requests after a new or incomplete combination", async ({ page }) => {
  const gate = priceGate();
  await openHome(page, { price: gate.handler });
  await setCombination(page, "XYZ", "111");
  await expect.poll(() => gate.pending.has("XYZ111")).toBe(true);
  await gate.pending.get("XYZ111")({ price: 900000 });
  await expect(page.locator("#calc-result-price")).toHaveText(/900\s000/);
  await gate.pending.get("JCH843")({ price: 1170000 });
  await expect(page.locator("#calc-result-slug")).toHaveText("XYZ111");
  await expect(page.locator("#calc-result-price")).toHaveText(/900\s000/);
  await setCombination(page, "ABC", "456");
  await page.locator("#calc-digits").fill("4");
  if (gate.pending.has("ABC456")) await gate.pending.get("ABC456")({ price: 700000 });
  await expect(page.locator("#calc-result")).toBeVisible();
  await expect(page.locator("#calc-status")).toContainText("Введите 3 буквы");
  await expect(page.locator("#calc-result-price")).toHaveText(/900\s000/);
  await expect(page.locator("#calc-reserve-link")).toHaveAttribute("aria-disabled", "true");
});

test("does not substitute an estimated price on failure and supports retry", async ({ page }) => {
  let calls = 0;
  await openHome(page, { price: (route) => route.fulfill(++calls === 1
    ? { status: 503, json: {} }
    : { json: { price: 650000, source: "override" } }) });
  await expect(page.locator("#calc-result")).toBeVisible();
  await expect(page.locator("#calc-retry")).toBeVisible();
  await page.locator("#calc-retry").click();
  await expect(page.locator("#calc-result-price")).toHaveText(/650\s000/);
  await expect(page.locator("#calc-result-formula")).toContainText("Персональная цена");
});

test("profile cards move together in subpixel steps and wrap without gaps", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openHome(page, { count: 1 });
  const feed = page.locator(".home-profile-marquee");
  await feed.scrollIntoViewIfNeeded();
  await expect.poll(() => feed.evaluate((v) => v.querySelector("a").getAnimations()[0]?.playState)).toBe("running");
  const samples = await feed.evaluate(async (v) => {
    const cards = Array.from(v.querySelectorAll("a"));
    const frames = [];
    for (let i = 0; i < 20; i++) {
      await new Promise(requestAnimationFrame);
      frames.push({ x: cards[0].getBoundingClientRect().x,
        times: cards.map((c) => c.getAnimations()[0].currentTime) });
    }
    return { frames, scroll: v.scrollLeft, trackTransform: getComputedStyle(v.firstElementChild).transform };
  });
  expect(samples.scroll).toBe(0);
  expect(samples.trackTransform).toBe("none");
  const steps = samples.frames.slice(1).map((frame, i) => samples.frames[i].x - frame.x);
  expect(steps.filter((delta) => delta > 0 && delta < 1).length).toBeGreaterThan(10);
  for (const frame of samples.frames) expect(Math.max(...frame.times) - Math.min(...frame.times)).toBeLessThan(0.1);
  await feed.evaluate((v) => v.querySelectorAll("a").forEach((card) => {
    const animation = card.getAnimations()[0];
    animation.currentTime = animation.effect.getTiming().duration - 100;
  }));
  await page.waitForTimeout(300);
  expect(await feed.evaluate((v) => {
    const bounds = v.getBoundingClientRect();
    const rects = Array.from(v.querySelectorAll("a"), (a) => a.getBoundingClientRect())
      .filter((r) => r.right > bounds.left && r.left < bounds.right).sort((a, b) => a.left - b.left);
    return rects[0].left <= bounds.left + 15 && rects.at(-1).right >= bounds.right - 15
      && rects.slice(1).every((r, i) => r.left - rects[i].right <= 13);
  })).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(feed).not.toHaveClass(/is-animated/);
  expect(await feed.evaluate((v) => v.getAnimations({ subtree: true }).length)).toBe(0);
});


test("a delayed initial random slug never replaces user input", async ({ page }) => {
  let releaseRandom;
  await openHome(page, { query: "", random: (route) => new Promise((done) => {
    releaseRandom = async () => { await route.fulfill({ json: { slug: "ZZZ888" } }); done(); };
  }) });
  await setCombination(page, "JCH", "843");
  await expect(page.locator("#calc-result-slug")).toHaveText("JCH843");
  await expect.poll(() => typeof releaseRandom).toBe("function");
  await releaseRandom();
  await expect(page.locator("#calc-letters")).toHaveValue("JCH");
  await expect(page.locator("#calc-digits")).toHaveValue("843");
  await expect(page.locator("#calc-result-slug")).toHaveText("JCH843");
});


test("keeps the quote card and previous amount in place until the next price arrives", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const gate = priceGate();
  await openHome(page, { price: gate.handler });
  await expect.poll(() => gate.pending.has("JCH843")).toBe(true);
  await gate.pending.get("JCH843")({ price: 1170000, source: "override" });
  const card = page.locator("#calc-result");
  await expect(page.locator("#calc-result-price")).toHaveText(/1\s170\s000/);
  const before = await card.boundingBox();
  await setCombination(page, "XYZ", "111");
  await expect.poll(() => gate.pending.has("XYZ111")).toBe(true);
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("aria-busy", "true");
  await expect(card).toHaveCSS("clip-path", /inset\(0px round 28px\)/);
  expect(await card.evaluate((node) => {
    const outer = node.getBoundingClientRect();
    const inner = node.querySelector(".calc-quote-loader").getBoundingClientRect();
    return inner.left >= outer.left && inner.top >= outer.top
      && inner.right <= outer.right && inner.bottom <= outer.bottom;
  })).toBe(true);
  await expect(page.locator("#calc-result-price")).toHaveText(/1\s170\s000/);
  await expect(page.locator("#calc-result-slug")).toHaveText("JCH843");
  const pending = await card.boundingBox();
  expect(pending.height).toBeCloseTo(before.height, 0);
  expect(pending.width).toBeCloseTo(before.width, 0);
  await expect(page.locator("#calc-reserve-link")).toHaveAttribute("aria-disabled", "true");
  await page.evaluate(() => document.getElementById("calc-reserve-link").click());
  await expect(page.locator("#order-modal-root")).toBeHidden();
  await gate.pending.get("XYZ111")({ price: 900000, source: "override" });
  await expect(page.locator("#calc-result-price")).toHaveText(/900\s000/);
  await expect(card).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("#calc-reserve-link")).toHaveAttribute("aria-disabled", "false");
  await expect.poll(() => page.locator("#calc-result-price").evaluate((node) => node.getAnimations().length)).toBe(0);
  await expect(page.locator("#calc-result-slug")).toHaveText("XYZ111");
});

test("debounces typing and lets repeated random clicks replace a dimming quote", async ({ page }) => {
  const gate = priceGate();
  await openHome(page, { price: gate.handler });
  const card = page.locator("#calc-result");
  await page.locator("#calc-digits").evaluate((input) => {
    for (const value of ["123", "234", "345"]) {
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await expect(card).toHaveAttribute("data-quote-state", "loading");
  await expect.poll(() => gate.pending.has("JCH345")).toBe(true);
  expect(gate.pending.has("JCH123")).toBe(false);
  expect(gate.pending.has("JCH234")).toBe(false);

  await card.evaluate((node) => {
    const watch = new MutationObserver(() => {
      if (node.dataset.quoteState !== "dimming") return;
      watch.disconnect();
      const random = Math.random;
      const button = document.getElementById("calc-generate-button");
      try {
        Math.random = () => 0.13;
        button.click();
        Math.random = () => 0.85;
        button.click();
      } finally {
        Math.random = random;
      }
    });
    watch.observe(node, { attributes: true, attributeFilter: ["data-quote-state"] });
  });
  await gate.pending.get("JCH345")({ price: 900000 });
  await expect.poll(() => gate.pending.has("WWW888")).toBe(true);
  await expect(card).toHaveAttribute("data-quote-state", "loading");
  await expect(card.locator(".calc-quote-loader")).toHaveCount(1);
  await expect(card.locator("#calc-result-price")).toHaveText("—");
  await gate.pending.get("WWW888")({ price: 650000 });
  await expect(card.locator("#calc-result-price")).toHaveText(/650\s000/);
  await expect(card.locator("#calc-result-slug")).toHaveText("WWW888");
  await expect(card.locator("#calc-reserve-link")).toHaveAttribute("data-order-prefill", "WWW888");
  await expect(card.locator(".calc-quote-loader")).toBeHidden();
});

for (const free of [true, false]) {
  test(`UNQ checkout closes without cancelling or opening Telegram (${free ? "promo" : "paid"})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: free ? "reduce" : "no-preference", colorScheme: free ? "dark" : "light" });
    await page.addInitScript(() => {
      window.chimes = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (at) {
        window.chimes.push(at - this.context.currentTime);
        return start.call(this, at);
      };
      window.openedLinks = [];
      window.open = url => window.openedLinks.push(url);
    });
    const user = { id: "test-user", userId: "test-user", plan: "none", firstName: "Амир" };
    await openHome(page, { checkout: { user }, query: "" });
    const orders = [];
    const total = free ? 0 : 1170000;
    const url = free ? "" : "https://t.me/unqx_uz?text=test";
    await page.route("**/api/cards/order-precheck?*", route => {
      const params = new URL(route.request().url()).searchParams;
      const code = params.get("promoCode");
      const applied = code === "LNZGIFT" && params.get("slug") === "LNZ123";
      return route.fulfill({ json: {
        authenticated: true, currentPlan: user.plan, orderKind: "slug_purchase", canPurchase: !orders.length,
        nextAction: orders.length ? "resume_pending" : "checkout",
        pendingOrder: orders.length ? { id: "test", slug: "LNZ123", totalOneTime: total, paymentRequired: !free, paymentUrl: url } : null,
        promo: { code, applied, reason: code && !applied ? "promo_slug_mismatch" : "", discountType: "discount_percent", discountValue: 100 },
      } });
    });
    await page.route("**/api/cards/order-request**", route => {
      orders.push(route.request().postDataJSON());
      return route.fulfill({ json: { orderId: "test", pricing: { totalOneTime: total }, paymentRequired: !free, paymentLinks: { telegramUrl: url } } });
    });
    const open = () => page.evaluate(() => window.UNQOrderModal.open({}));
    await open();
    const form = page.locator("#order-modal-step-form");
    await expect(form).toBeVisible();
    await expect(page.locator("#order-modal-plan-section")).toBeHidden();
    await expect(page.locator("#order-modal-total-plan-row")).toBeHidden();
    await page.locator("#order-modal-letters").fill("LNZ");
    await page.locator("#order-modal-digits").fill("123");
    const now = page.locator("#order-modal-total-now");
    await expect(now).toHaveText(/1\s170\s000 сум/);
    await expect(form.locator('[id*="physical-card"]')).toHaveCount(0);
    expect(await form.innerText()).not.toMatch(/premium|премиум|выпустить карту|выпуск карты/i);
    if (free) {
      await page.locator("#order-modal-promo-code").fill("lnzgift");
      await page.locator("#order-modal-promo-check").click();
      await expect(now).toHaveText("0 сум");
      await page.locator("#order-modal-letters").fill("ABC");
      await expect(page.locator("#order-modal-campaign-hint")).toContainText("не подходит");
      await expect(now).toHaveText(/1\s170\s000 сум/);
      await page.locator("#order-modal-letters").fill("LNZ");
      await expect(now).toHaveText("0 сум");
      await expect(page.locator("#order-modal-payment-section")).toBeHidden();
      await expect(page.locator("#order-modal-total-slug-value")).toHaveText(/1\s170\s000 сум/);
    }
    if (!free) {
      await page.route("**/api/cards/order-request**", route =>
        route.fulfill({ status: 503, json: { error: "Попробуйте ещё раз" } }), { times: 1 });
      await page.locator("#order-modal-submit").click();
      await expect(form.getByText("Попробуйте ещё раз")).toBeVisible();
      await expect(page.locator(".order-confirmation")).toBeHidden();
      expect(await page.evaluate(() => window.chimes)).toEqual([]);
    }
    await page.locator("#order-modal-submit").click();
    await expect(page.locator("#order-modal-step-success")).toBeVisible();
    await expect(page.locator(".order-confirm-check")).toHaveCSS("animation-name", free ? "none" : "order-confirm-draw");
    await expect(page.locator(".order-confirm-ring")).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.chimes.length)).toBe(2);
    const delays = await page.evaluate(() => window.chimes);
    expect(delays[0]).toBeCloseTo(free ? 0 : .36, 1);
    await expect(page.locator(".order-confirm-check")).toHaveCSS("stroke-dashoffset", "0px");
    expect(orders[0]).toMatchObject({ letters: "LNZ", digits: "123", tariff: "none", promoCode: free ? "LNZGIFT" : "" });
    expect(orders[0]).not.toHaveProperty("subscriptionMonths");
    if (free) await expect(page.locator("#order-modal-success-body")).toContainText("Оплата не требуется");
    await expect(page.locator("#order-modal-go-profile")).toBeVisible({ visible: !free });
    await expect(page.locator("#order-modal-close-top")).toBeVisible();
    await page.locator("#order-modal-close-success").click();
    await expect(page.locator("#order-modal-root")).toBeHidden();
    await expect(page.locator("#order-modal-quickpay, [data-quickpay-action]")).toHaveCount(0);
    await open();
    await expect(page.locator("#order-modal-step-pending")).toBeVisible();
    await expect(page.locator("#order-modal-pending-continue")).toBeVisible({ visible: !free });
    if (free) await page.setViewportSize({ width: 320, height: 675 });
    const cancel = page.locator("#order-modal-pending-cancel");
    const dialog = page.locator(".unqx-dialog");
    await cancel.click();
    await expect(dialog).toContainText("LNZ123");
    await expect(dialog).toHaveCSS("background-color", free ? "rgb(27, 27, 27)" : "rgb(255, 255, 255)");
    expect(await dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    await expect(dialog.getByRole("button", { name: "Оставить" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(cancel).toBeFocused();
    await cancel.click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.locator("#order-modal-step-pending")).toBeVisible();
    await page.locator("#order-modal-close-top").click();
    await expect(page.locator("#order-modal-root")).toBeHidden();
    await expect(page.locator("#order-modal-quickpay, [data-quickpay-action]")).toHaveCount(0);
    expect(await page.evaluate(() => window.openedLinks)).toEqual([]);
    expect(orders).toHaveLength(1);
    expect(await page.evaluate(() => window.chimes)).toHaveLength(2);
  });
}

test("latest posts match the feed on mobile and desktop", async ({ page }) => {
  const posts = Array.from({ length: 4 }, (_, index) => ({
    id: "post" + index, createdAt: "2026-12-29T02:07:00Z", content: "Новая публикация",
    author: { name: "UNQX", handle: "@unqx", primarySlug: "UNQ", profileHref: "/UNQ", verified: true },
    postHref: "/UNQ#wall-post-post" + index, viewerFollowState: { canFollow: true },
    viewerHasLiked: true, likesCount: 14, commentsCount: 3,
  }));
  await openHome(page, { query: "", latestPublishedPosts: posts });
  const cards = page.locator("#latest-posts .posts-item");
  await expect(cards).toHaveCount(3);
  const first = cards.first();
  await first.scrollIntoViewIfNeeded();
  await expect(first.locator(".posts-author")).toHaveText("unqx");
  await expect(first.locator("time")).toHaveText("29.12.2026");
  await expect(first.locator("[data-home-post-comment]")).toHaveAttribute("href", "/UNQ?comments=1#wall-post-post0");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    await page.emulateMedia({ colorScheme: width === 390 ? "dark" : "light", reducedMotion: "reduce" });
    await expect(first.locator(".posts-verified")).toHaveCSS("color", "rgb(0, 149, 246)");
    await expect(first.locator(".posts-author")).toHaveCSS("font-weight", "600");
    await expect(first.locator(".posts-avatar")).toHaveCSS("width", width < 768 ? "35px" : "40px");
    await expect(first.locator("[data-home-post-like] svg")).toHaveCSS("fill", "rgb(255, 0, 51)");
    await expect(first.locator(".posts-reaction svg")).toHaveCount(3);
    expect(await first.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  }
  await first.locator("summary").click();
  await expect(first.locator("[data-posts-follow]")).toBeVisible();
});

test("taken UNQ shows a mint badge, owner and alternatives in both themes", async ({ page }) => {
  await openHome(page, { query: "", availability: route => route.fulfill({ json: {
    validFormat: true, available: false, owner: { name: "Baxtiyor", href: "/BBB001" },
    suggestions: ["BBB002", "BBB011", "BBB101"],
  } }) });
  await page.locator("#home-slug-input").fill("BBB001");
  await page.locator("#home-slug-check").click();
  const result = page.locator("#home-slug-feedback");
  await expect(result).toHaveAttribute("data-state", "taken");
  await expect(result.locator("#home-slug-taken-owner-view")).toHaveAttribute("href", "/BBB001");
  await expect(result.locator("#home-slug-suggestions button")).toHaveCount(3);
  for (const [width, colorScheme] of [[390, "dark"], [320, "light"], [1280, "light"]]) {
    await page.setViewportSize({ width, height: 840 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await expect(result.locator("#home-slug-status-text")).toHaveText("Занят");
    for (const selector of ["#home-slug-status-text", "#home-slug-primary-action"]) {
      await expect(result.locator(selector)).toHaveCSS("background-color", "rgb(149, 228, 188)");
    }
    expect(await result.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  }
});
