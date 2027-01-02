const path = require("node:path");
const fs = require("node:fs");
const ejs = require("ejs");

process.env.ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || "test-admin-hash";

const { BASE_PRICE, calculateSlugPrice } = require("../../src/services/slug-pricing");
const { applyFlashSaleToPrice } = require("../../src/services/flash-sales");
const { getEffectivePlan, getSlugLimit } = require("../../src/services/profile");
const { resolveSlugTotalLimit } = require("../../src/services/slug-capacity");
const { normalizeHomepageBanner, readHomepageBanners } = require("../../src/utils/homepage-banners");

describe("homepage promo banners", () => {
  it("keeps the legacy banner first and displays at most five valid banners", () => {
    const first = { imageUrl: "/uploads/contest.webp", targetUrl: "https://t.me/unqx_uz", alt: "Конкурс" };
    const extra = { imageUrl: "/uploads/announcement.webp", targetUrl: "https://www.instagram.com/unqx", alt: "Анонс" };
    const original = {
      homepage_promo_banner_image_url: first.imageUrl,
      homepage_promo_banner_target_url: first.targetUrl,
      homepage_promo_banner_alt: first.alt,
    };
    expect(readHomepageBanners(original)).toEqual([first]);
    expect(readHomepageBanners({ ...original, homepage_promo_banner_image_url: "uploads/contest.webp" })).toEqual([first]);
    expect(readHomepageBanners({ ...original, homepage_promo_banner_slides: Array(6).fill(extra) }))
      .toEqual([first, extra, extra, extra, extra]);
    expect(readHomepageBanners({ ...original, homepage_promo_banner_slides: [null, extra] })).toEqual([first, extra]);
  });

  it("allows social links and internal anchors while rejecting unsafe URLs", () => {
    expect(normalizeHomepageBanner({ imageUrl: "/images/card.png", targetUrl: "#calculator" }).targetUrl).toBe("#calculator");
    for (const url of ["javascript:alert(1)", "//example.com", "https://user:password@example.com"]) {
      expect(normalizeHomepageBanner({ imageUrl: url, targetUrl: url })).toMatchObject({ imageUrl: "", targetUrl: "" });
    }
  });
});

async function renderHomeTemplate() {
  const file = path.join(process.cwd(), "src", "views", "public", "home.ejs");
  return ejs.renderFile(file, {
    title: "UNQX | Цифровая визитка за 1 минуту",
    description: "Одна ссылка вместо тысячи слов",
    slugTotalLimit: 17576000,
    leaderboardEnabled: true,
    activeFlashSale: null,
    nextDrop: null,
    testimonials: [],
    telegramBotUsername: "unqx_bot",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/",
    cspNonce: "test-nonce",
    csrfToken: "csrf",
    assetVersion: "test",
    publicSettings: {},
    topWeeklyViews: [],
    latestCreatedCards: [],
    latestPublishedPosts: [],
    authPhotoUrl: "",
    userSession: null,
  });
}

async function renderHomeTemplateAuthenticated() {
  const file = path.join(process.cwd(), "src", "views", "public", "home.ejs");
  return ejs.renderFile(file, {
    title: "UNQX | Цифровая визитка за 1 минуту",
    description: "Одна ссылка вместо тысячи слов",
    slugTotalLimit: 17576000,
    leaderboardEnabled: true,
    activeFlashSale: null,
    nextDrop: null,
    testimonials: [],
    telegramBotUsername: "unqx_bot",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/",
    cspNonce: "test-nonce",
    csrfToken: "csrf",
    assetVersion: "test",
    publicSettings: {},
    topWeeklyViews: [],
    latestCreatedCards: [],
    latestPublishedPosts: [],
    authPhotoUrl: "",
    userSession: {
      userId: "123456",
      firstName: "Yuldashev",
      photoUrl: "https://t.me/i/userpic/320/example.jpg",
    },
  });
}

test("desktop homepage shows P2P immediately after Posts while the market starts", async () => {
  const html = await renderHomeTemplate();
  expect(html).toMatch(/href="\/posts"[^>]*>Посты<\/a>\s*<a href="\/market"[^>]*>P2P<\/a>/);
});

async function renderHomeTemplateWithPosts() {
  const file = path.join(process.cwd(), "src", "views", "public", "home.ejs");
  return ejs.renderFile(file, {
    title: "UNQX | Цифровая визитка за 1 минуту",
    description: "Одна ссылка вместо тысячи слов",
    slugTotalLimit: 17576000,
    leaderboardEnabled: true,
    activeFlashSale: null,
    nextDrop: null,
    testimonials: [],
    telegramBotUsername: "unqx_bot",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/",
    cspNonce: "test-nonce",
    csrfToken: "csrf",
    assetVersion: "test",
    publicSettings: {},
    topWeeklyViews: [],
    latestCreatedCards: [],
    authPhotoUrl: "",
    userSession: null,
    latestPublishedPosts: [
      {
        id: "post_1",
        content: "Первый пост для главной",
        createdAt: new Date(Date.now() - 5 * 60 * 1000),
        likesCount: 4,
        commentsCount: 2,
        viewerHasLiked: true,
        postHref: "/ABC123#wall-post-post_1",
        author: {
          userId: "user_1",
          name: "Alex",
          handle: "alex",
          primarySlug: "ABC123",
          profileHref: "/ABC123",
          role: "Designer",
        },
        viewerFollowState: {
          isFollowing: false,
          canFollow: true,
        },
      },
    ],
  });
}

async function renderHomeTemplateWithShowcaseCards() {
  const file = path.join(process.cwd(), "src", "views", "public", "home.ejs");
  return ejs.renderFile(file, {
    title: "UNQX | Цифровая визитка за 1 минуту",
    description: "Одна ссылка вместо тысячи слов",
    slugTotalLimit: 17576000,
    leaderboardEnabled: true,
    activeFlashSale: null,
    nextDrop: null,
    testimonials: [],
    telegramBotUsername: "unqx_bot",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/",
    cspNonce: "test-nonce",
    csrfToken: "csrf",
    assetVersion: "test",
    publicSettings: {},
    authPhotoUrl: "",
    userSession: null,
    latestPublishedPosts: [],
    latestCreatedCards: [
      {
        name: "Suxrob Akmalov",
        slug: "AKL444",
        username: "suxrob",
        avatarUrl: "https://example.com/avatar.jpg",
        isVerified: true,
      },
      {
        name: "Shuhrat",
        slug: "ZZZ777",
        username: "scxr1337s",
        avatarUrl: "",
        isVerified: true,
      },
      {
        name: "Mukhammadaziz",
        slug: "MUK111",
        username: "mukhammadazizbek",
        avatarUrl: "",
      },
      {
        name: "Eldor",
        slug: "ELD222",
        username: "eldorshomurodov",
        avatarUrl: "",
      },
      {
        name: "Batman",
        slug: "BAT333",
        username: "batman",
        avatarUrl: "",
      },
    ],
    topWeeklyViews: [
      {
        name: "Khabib",
        primarySlug: "KHK007",
        slugs: ["KHK007"],
        avatarUrl: "",
        views: 1289,
        isVerified: true,
      },
    ],
  });
}

async function renderHomeTemplateWithFlashSale() {
  const file = path.join(process.cwd(), "src", "views", "public", "home.ejs");
  return ejs.renderFile(file, {
    title: "UNQX | Цифровая визитка за 1 минуту",
    description: "Одна ссылка вместо тысячи слов",
    slugTotalLimit: 17576000,
    leaderboardEnabled: true,
    activeFlashSale: {
      id: "flash_1",
      title: "Summer drop access",
      description: "Минус цена на выбранные UNQ, пока идет таймер.",
      discountPercent: 25,
      conditionType: "pattern_000",
      conditionLabel: "UNQ с цифрами 000",
      slotsLeft: 17,
      startsAt: new Date("2026-06-02T09:00:00.000Z"),
      endsAt: new Date("2026-06-03T09:00:00.000Z"),
      presentation: {
        explanation: "Скидка действует на свободные UNQ, у которых последние три цифры равны 000.",
        purchaseHint: "Введите свой UNQ ниже. Если он участвует в акции, мы сразу покажем цену со скидкой.",
        matchModeLabel: "Если ваш UNQ подходит под условие, скидка применяется автоматически на этапе покупки.",
        includeRules: ["Последние 3 цифры: 000"],
        excludeRules: [],
        examples: ["AAA000", "UNQ000", "WOW000"],
        outcomeHint: "Если UNQ не подходит под условия акции, останется обычная цена без скидки.",
      },
    },
    nextDrop: null,
    testimonials: [],
    telegramBotUsername: "unqx_bot",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/",
    cspNonce: "test-nonce",
    csrfToken: "csrf",
    assetVersion: "test",
    publicSettings: {},
    topWeeklyViews: [],
    latestCreatedCards: [],
    latestPublishedPosts: [],
    authPhotoUrl: "",
    userSession: null,
  });
}

describe("home page", () => {
  test("renders page without crashing", async () => {
    const html = await renderHomeTemplate();
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("<title>UNQX | Цифровая визитка за 1 минуту</title>");
  });

  test("renders key user elements", async () => {
    const html = await renderHomeTemplate();
    expect(html).toContain('data-header-motion="/brand/unqx-header.webp?v=aligned1054"');
    expect(html).not.toContain("unqx-site-loading");
    for (const asset of ["unqx-header", "unqx-header-mark"]) {
      const sharp = require("sharp");
      const file = `public/brand/${asset}.webp`;
      const logo = await sharp(file, { animated: true }).metadata();
      const original = asset === "unqx-header" ? "logojjs.svg" : "logo.PNG";
      const still = await sharp(`public/brand/${original}`).resize(logo.width, logo.pageHeight).ensureAlpha().raw().toBuffer();
      const last = await sharp(file, { page: logo.pages - 1 }).raw().toBuffer();
      expect(last.equals(still)).toBe(true);
      expect(logo.loop).toBe(1);
      expect(logo.pages).toBe(asset === "unqx-header" ? 31 : 21);
      expect(logo.delay.reduce((sum, ms) => sum + ms, 0)).toBe(1054);
    }
    expect(html).toContain('id="hero-check"');
    expect(html).toContain('id="home-slug-input"');
    expect(html).toContain('id="calc-result"');
    expect(html).toContain('class="calc-result-logo"');
    expect(html).toContain('id="order-modal-root"');
    expect(html).toContain('id="order-modal-close-top"');
    expect(html).toContain('<body class="unqx-home antialiased"');
    expect(html).toMatch(/<main[^>]+data-page="public-home">/);
    expect(html).not.toContain("UNQX&nbsp;Leaders");
    expect(html).not.toContain("pointer-events-none fixed inset-0");
    expect(html).not.toContain("background-size: 40px 40px");
  });

  test("normalizes legacy slug capacity to the current platform limit", () => {
    expect(resolveSlugTotalLimit(17576)).toBe(17_576_000);
    expect(resolveSlugTotalLimit("17576")).toBe(17_576_000);
    expect(resolveSlugTotalLimit(17_576_000)).toBe(17_576_000);
  });

  test("has one primary page heading", async () => {
    const html = await renderHomeTemplate();
    const h1Count = (html.match(/<h1\b/g) || []).length;
    expect(h1Count).toBe(1);
  });

  test("does not contain emoji artifacts in home template", async () => {
    const html = await renderHomeTemplate();
    const emojiRegex = /[⚡🔥✅❌⏰✓🏆🥇🥈🥉]/u;
    expect(emojiRegex.test(html)).toBe(false);
  });

  test("renders profile button immediately when user session exists", async () => {
    const html = await renderHomeTemplateAuthenticated();
    expect(html).toContain("data-auth-profile");
    expect(html).toContain("data-auth-avatar");
    expect(html).toContain("inline-flex");
    expect(html).toContain("/profile");
    expect(html).toContain("hidden");
  });

  test("renders latest posts section with follow CTA and deep link", async () => {
    const html = await renderHomeTemplateWithPosts();
    expect(html).toContain("Последние посты");
    expect(html).toContain("Первый пост для главной");
    expect(html).toContain('data-home-follow-button');
    expect(html).toContain('data-home-post-like');
    expect(html).toContain('data-home-post-comment');
    expect(html).toContain('data-home-post-share');
    expect(html).not.toContain('/vendor/html2canvas/html2canvas.min.js');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("/ABC123#wall-post-post_1");
    expect(html).toContain('href="/ABC123?comments=1#wall-post-post_1"');
    expect(html).toContain('id="latest-posts"');
    expect(html).toContain('src="/brand/logojjs.svg"');
    expect(html).not.toContain("home-latest-post-meta-row");
    expect(html).not.toContain("comments&nbsp;");
    expect(html).toContain('data-home-post-like-count>4</span>');
    expect(html).toContain('<span class="home-latest-post-action-value">2</span>');
    expect(html).toContain('data-story-author>alex</a>');
    expect(html).toMatch(/data-story-date>\d{2}\.\d{2}\.\d{4}<\/time>/);
  });

  test("renders latest UNQ and the daily views podium", async () => {
    const html = await renderHomeTemplateWithShowcaseCards();

    expect(html).toContain('id="latest-slack"');
    expect(html).toContain('id="weekly-top-views"');
    expect(html).toContain("home-latest-unq-list");
    expect(html).toContain("home-latest-unq-card");
    expect(html).toContain("home-podium-card");
    expect(html).toContain("home-view-count");
    expect(html).not.toMatch(/home-(?:place-label|eye|profile-arrow)/);
    expect(html).toContain('class="mt-3 text-3xl font-bold tracking-tight text-neutral-900 md:text-4xl">Последние созданные UNQ</h2>');
    expect(html).toMatch(/<h2\b[^>]*>Рейтинг по просмотрам<\/h2>/);
    expect(html).toContain("unqx.uz/AKL444");
    expect(html).toContain("unqx.uz/ZZZ777");
    expect(html).toContain("unqx.uz/MUK111");
    expect(html).toContain("unqx.uz/ELD222");
    expect(html).toContain("unqx.uz/BAT333");
    expect(html).not.toContain("@suxrob");
    expect(html).toContain("unqx.uz/KHK007");
    expect(html).toContain("home-showcase-item--rank-1");
    expect(html).toContain(">1 289<");
  });

  test("renders posts link after UNQ ELITE in public navigation", async () => {
    const html = await renderHomeTemplate();
    expect(html).not.toContain("/directory");
    expect(html).not.toContain(">Резиденты</a>");
    const eliteIndex = html.indexOf("UNQ&nbsp;ELITE");
    const postsIndex = html.indexOf('href="/posts"');
    const loginIndex = html.indexOf('data-auth-login');

    expect(eliteIndex).toBeGreaterThan(-1);
    expect(postsIndex).toBeGreaterThan(eliteIndex);
    expect(loginIndex).toBeGreaterThan(postsIndex);
  });

  test("renders flash sale banner with modal CTA and flash order modal content", async () => {
    const html = await renderHomeTemplateWithFlashSale();
    expect(html).toContain("data-flash-sale-banner");
    expect(html).not.toContain('id="flash-sale-details"');
    expect(html).toContain("data-order-link");
    expect(html).toContain('data-order-source="flash"');
    expect(html).toContain('data-order-offer="flash_sale"');
    expect(html).toContain("data-flash-sale-meta=");
    expect(html).not.toContain("site-flash-sale-marquee");
    expect(html).toContain("−25%");
    expect(html).toContain('class="site-flash-sale-title">Summer drop access</span>');
    expect(html).toContain('id="order-modal-flash-hero"');
    expect(html).toContain('id="order-modal-flash-story"');
    expect(html).toContain('id="order-modal-flash-include-list"');
    expect(html).toContain('id="order-modal-flash-purchase-card"');
    expect(html).toContain('id="order-modal-flash-countdown" data-flash-countdown');
  });

  test("latest posts client source handles SVG clicks and keeps comment/share wiring", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "public", "js", "public-home-search.js"), "utf-8");
    const styles = fs.readFileSync(path.join(process.cwd(), "public", "css", "public-card.css"), "utf-8");
    expect(source).toContain('event.target instanceof Element ? event.target.closest("[data-home-follow-button]") : null');
    expect(source).toContain("const target = event.target instanceof Element ? event.target : null;");
    expect(source).toContain('commentButton.getAttribute("data-post-comments-href")');
    expect(source).toContain('const shareButton = target.closest("[data-home-post-share]");');
    expect(source).toContain('const STORY_TEMPLATE_URL = "/images/instagram-story-template.png";');
    expect(source).toContain("const letters = buildRandomLetters();");
    expect(source).toContain("const digits = buildRandomDigits();");
    expect(source).toContain("const TOTAL_LIMIT = 17_576_000;");
    expect(source).toContain("const limit = Number.isFinite(total) && total > 0 ? total : TOTAL_LIMIT;");
    expect(source).toContain('lettersInput.dispatchEvent(new Event("input", { bubbles: true }));');
    expect(source).toContain('window.html2canvas(root, {');
    expect(source).toContain('if (canUseDomRenderer) await loadStoryRenderer();');
    expect(source).toContain("scale: 2,");
    expect(source).toContain("Картинка для сторис сохранена в галерею, а ссылка на пост скопирована!");
    expect(styles).toContain("--home-post-like-accent: #111111;");
    expect(styles).toContain(".unqx-story-render-root");
    expect(styles).toContain('background: #ffffff url("/images/instagram-story-template.png") center / cover no-repeat;');
    expect(styles).toContain(".home-latest-post-action-button[data-home-post-like]:hover,");
    expect(styles).toContain(".home-latest-post-brand");
    expect(styles).toContain("border-radius: 32px !important;");
    expect(styles).toContain(".home-latest-post-action-value");
    expect(styles).toContain("justify-content: space-between;");
    expect(styles).toContain("[data-page=\"public-home\"] #latest-posts");
    expect(styles).not.toMatch(/#latest-posts\s*\{[^}]*background:/);
    expect(styles).not.toMatch(/#home-live-stats[,{]/);
    expect(styles).toContain("[data-page=\"public-home\"] #hero-check > div,");
    expect(styles).toContain("[data-page=\"public-home\"] #calc-result,");
    expect(styles).toContain("[data-page=\"public-home\"] .calc-result-logo");
    expect(styles).toContain("[data-page=\"public-home\"] .faq-item {");
    expect(styles).toContain("border: 2px solid #000000 !important;");
  });

  test("home podium highlights first place and switches to ranked rows on mobile", () => {
    const styles = fs.readFileSync(path.join(process.cwd(), "public", "css", "home-refresh.css"), "utf-8");

    expect(styles).toMatch(/\.home-podium-item\[data-place="1"\] \{[^}]*grid-column: 2;/);
    expect(styles).toMatch(/@media \(max-width: 767px\) \{[\s\S]*?\.home-rating \.home-podium-item \{ grid-column: auto; grid-row: auto; \}/);
  });

  test("flash sale client source shares countdown wiring, flash modal tone, and hero pricing follow-up", () => {
    const realtimeSource = fs.readFileSync(path.join(process.cwd(), "public", "js", "public-realtime.js"), "utf-8");
    const homeSource = fs.readFileSync(path.join(process.cwd(), "public", "js", "public-home-search.js"), "utf-8");
    const orderModalSource = fs.readFileSync(path.join(process.cwd(), "public", "js", "order-modal.js"), "utf-8");
    const modalStyles = fs.readFileSync(path.join(process.cwd(), "public", "css", "base.css"), "utf-8");
    expect(realtimeSource).toContain('document.querySelectorAll("[data-flash-countdown]")');
    expect(homeSource).toContain('fetch(`/api/cards/slug-price?slug=${encodeURIComponent(slug)}`');
    expect(homeSource).toContain('label: priceInfo?.hasFlashSale ? "Купить со скидкой" : "Купить"');
    expect(orderModalSource).toContain('state.refSource === "flash"');
    expect(orderModalSource).toContain('document.querySelector("[data-flash-sale-banner]")');
    expect(orderModalSource).toContain('dom.root.dataset.modalTone = "flash"');
    expect(orderModalSource).toContain('payload?.flashSale && typeof payload.flashSale === "object"');
    expect(orderModalSource).toContain('document.getElementById("order-modal-flash-story")');
    expect(modalStyles).toContain('#order-modal-root[data-modal-tone="flash"] #order-modal-dialog');
    expect(modalStyles).toContain(".order-modal-flash-hero");
    expect(modalStyles).toContain(".order-modal-flash-story");
    expect(modalStyles).toContain(".order-modal-flash-eligibility-badge.is-active");
  });

  test("matches AAA + 000 = 3 000 000", () => {
    const result = calculateSlugPrice({ letters: "AAA", digits: "000" });
    expect(result.total).toBe(BASE_PRICE * 5 * 6);
    expect(result.total).toBe(3_000_000);
  });

  test("matches ABC + 123 = 900 000", () => {
    const result = calculateSlugPrice({ letters: "ABC", digits: "123" });
    expect(result.total).toBe(BASE_PRICE * 3 * 3);
    expect(result.total).toBe(900_000);
  });

  test("matches ABX + 374 = 100 000", () => {
    const result = calculateSlugPrice({ letters: "ABX", digits: "374" });
    expect(result.total).toBe(BASE_PRICE);
    expect(result.total).toBe(100_000);
  });

  test("basic and premium slug limits are enforced", () => {
    expect(getSlugLimit("basic")).toBe(3);
    expect(getSlugLimit("premium")).toBe(3);
  });

  test("none plan is treated as none", () => {
    const none = getEffectivePlan({
      plan: "none",
    });
    expect(none.plan).toBe("none");
    expect(none.isPremium).toBe(false);
  });

  test("flash sale discount applies only to matching slug", () => {
    const sale = {
      conditionType: "pattern_000",
      discountPercent: 20,
    };
    const matched = applyFlashSaleToPrice({ slug: "ABC000", basePrice: 1_000_000, sale });
    const notMatched = applyFlashSaleToPrice({ slug: "ABC111", basePrice: 1_000_000, sale });
    expect(matched.hasDiscount).toBe(true);
    expect(matched.finalPrice).toBe(800_000);
    expect(notMatched.hasDiscount).toBe(false);
    expect(notMatched.finalPrice).toBe(1_000_000);
  });
});
