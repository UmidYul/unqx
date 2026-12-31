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

test("Graphite moves only the reflection and respects reduced motion", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    editorPreview: "draft",
    card: { slug: "ABC123", name: "Амир Камолов", theme: "carbon_graphite", tariff: "premium" },
  });
  await page.goto(origin + "/ABC123");
  const overlay = page.locator(".unq-ref-card-overlay");
  const reflection = () => overlay.evaluate(el => getComputedStyle(el, "::before").animationName);
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(reflection).toBe("graphite-reflection");
    const [start, middle, end] = await overlay.evaluate(async el => {
      await document.fonts.ready;
      const effect = document.getAnimations().find(a => a.animationName === "graphite-reflection");
      effect.pause();
      return [0, 0.39, 0.999].map(phase => {
        effect.currentTime = phase * effect.effect.getTiming().duration;
        const profile = [".unq-ref-avatar-wrap", ".unq-ref-name", ".unq-ref-save"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        return { profile, opacity: getComputedStyle(el, "::before").opacity };
      });
    });
    expect(start.opacity).toBe("0");
    expect(middle.opacity).toBe("1");
    expect(middle.profile).toEqual(start.profile);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(reflection).toBe("none");
    await expect(overlay).toHaveCSS("background-image", /graphite\.webp/);
  }
});

test("Serpent Noir and Golden Viper can be selected and animated independently", async ({ page }) => {
  const card = { slug: "ABC123", name: "Алия", tariff: "premium", theme: "serpent_noir" };
  await render(page, "public/card", "/ABC123", { card, editorPreview: "draft" });
  await page.goto(origin + "/ABC123");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.locator(".unq-ref-card-overlay")).toHaveCSS("background-image", /coils\.webp/);
  await expect(page.locator(".unq-ref-avatar-frame")).toHaveCount(0);

  for (const theme of ["serpent_noir", "arctic"]) {
    await render(page, "public/card", "/" + theme, {
      editorPreview: "draft", card: { ...card, theme, avatarFrame: "golden_viper" },
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(origin + "/" + theme);
    const frame = page.locator('.unq-ref-avatar-frame[data-avatar-frame="golden_viper"]');
    await expect(frame).toHaveCSS("background-image", /golden-viper\.webp/);
    const effects = () => page.evaluate(() => document.getAnimations().map(a => a.animationName)
      .filter(name => ["serpent-light", "viper-gleam"].includes(name)).sort());
    await expect.poll(effects).toEqual(theme === "arctic" ? ["viper-gleam"] : ["serpent-light", "viper-gleam"]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(effects).toEqual([]);
    await expect(frame).toBeVisible();
  }
});

test("Vice City keeps the comic panels proportional and the flight outside the reading area", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Тимур", theme: "vice_city", tariff: "premium" },
    topBadge: { rank: 3 },
    wall: { enabled: true, items: [{ id: "post", content: "Летний сет" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".unq-ref-card-overlay");
  const bay = page.locator(".vice-bay");
  const effects = () => page.evaluate(() => document.getAnimations().map(a => a.animationName)
    .filter(name => name?.startsWith("vice-")));
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect.poll(effects).toContain("vice-flight");
    const panel = await cover.boundingBox();
    const badge = await page.locator(".unq-ref-top-badge").boundingBox();
    expect(panel.width / panel.height).toBeCloseTo(1.5, 2);
    expect(panel.y).toBeGreaterThanOrEqual(badge.y + badge.height);
    const [first, second] = await bay.evaluate(el => {
      const flight = document.getAnimations().find(a => a.animationName === "vice-flight");
      return [0, 3000].map(ms => {
        flight.currentTime = ms;
        const x = el.querySelector(".vice-flight").getBoundingClientRect().x;
        const layout = [".unq-ref-name", ".unq-ref-avatar-wrap", ".unq-ref-save"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        return { x, layout };
      });
    });
    expect(second.x).toBeGreaterThan(first.x);
    expect(second.layout).toEqual(first.layout);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(effects).toEqual([]);
    await expect(cover).toHaveCSS("background-image", /vice-city\/cover\.webp/);
    await expect(bay).toHaveCSS("background-image", /vice-city\/bay\.webp/);
  }
  await page.getByRole("tab", { name: "Посты" }).click();
  await expect(bay).toBeHidden();
  await expect(page.getByText("Летний сет")).toBeVisible();
});

const portraitThemes = ["newsprint", "one_win", "star_bolt", "celestial_fresco", "crimson_script", "spider_verse", "thunderstrike", "mr_krabs", "phantom_garden", "suzuka_26", "pony_magic", "cumulus", "intaglio", "street_lens"];
for (const theme of [...portraitThemes, "vice_city", "halftone_sky", "cherry_pop"]) {
  test(`${theme} centers UNQX and SCXR below the weekly rank and follow button`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const followSummary = { viewer: { canFollow: true } };
    for (const rank of [1, null]) {
      const card = { slug: rank ? "ABC123" : "ABC124", name: "Амина", tariff: "premium", theme };
      await render(page, "public/card", "/" + card.slug, {
        card, followSummary, topBadge: rank ? { rank } : null,
      }, route => route.fulfill({ json: {} }));
      await page.goto(origin + "/" + card.slug);
      const badge = page.locator(".unq-ref-top-badge");
      if (rank) await expect(badge).toHaveText("Топ #1 этой недели");
      else await expect(badge).toHaveCount(0);
      await expect(page.locator(".unq-ref-brand p")).toHaveText("POWERED BY SCXR");
      for (const width of [320, 393, 1366]) {
        await page.setViewportSize({ width, height: 900 });
        const shell = await page.locator(".unq-ref-shell").boundingBox();
        const follow = await page.locator(".unq-ref-follow-toggle--hero").boundingBox();
        const brand = await page.locator(".unq-ref-brand").boundingBox();
        if (rank) {
          const top = await badge.boundingBox();
          expect(top.x + top.width).toBeLessThanOrEqual(follow.x);
          expect(top.y + top.height).toBeLessThan(brand.y);
        }
        expect(follow.y + follow.height).toBeLessThan(brand.y);
        expect(Math.abs(brand.x + brand.width / 2 - shell.x - shell.width / 2)).toBeLessThan(1);
        if (portraitThemes.includes(theme)) {
          const cover = await page.locator(".unq-portrait-cover").boundingBox();
          const avatar = await page.locator(".unq-ref-avatar-wrap").boundingBox();
          expect(Math.abs(cover.y - shell.y)).toBeLessThanOrEqual(2);
          expect(cover.y).toBeLessThan(follow.y);
          expect(avatar.y - brand.y - brand.height).toBeGreaterThan(0);
          expect(avatar.y - brand.y - brand.height).toBeLessThanOrEqual(24);
          expect(cover.y + cover.height).toBeGreaterThan(avatar.y);
          expect(cover.y + cover.height).toBeLessThan(avatar.y + avatar.height);
          await expect(page.locator(".unq-portrait-cover")).toHaveCSS("pointer-events", "none");
          await page.locator(".unq-ref-follow-toggle--hero").click({ trial: true });
        }
      }
    }
  });
}

test("portrait themes keep the avatar and posts as high as Serpent Noir on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  let reference;
  for (const theme of ["serpent_noir", ...portraitThemes]) {
    const card = {
      slug: "ABC123", name: "Амина", tariff: "premium", avatarFrame: "golden_viper", theme,
      selectedTrack: { title: "Трек", audioUrl: "/track.mp3" },
    };
    await render(page, "public/card", "/ABC123", {
      card, followSummary: { viewer: { canFollow: true } },
      wall: { enabled: true, items: [{ id: "post", content: "Как вам профиль?" }] },
    }, route => route.fulfill({ json: {} }));
    await page.goto(origin + "/ABC123");
    await page.getByRole("tab", { name: "Посты" }).click();
    await page.evaluate(() => document.fonts.ready);
    const shell = await page.locator(".unq-ref-shell").boundingBox();
    const avatar = await page.locator(".unq-ref-avatar-wrap").boundingBox();
    const post = await page.getByText("Как вам профиль?").boundingBox();
    const music = await page.locator("[data-profile-music-player]").boundingBox();
    const follow = await page.locator(".unq-ref-follow-toggle--hero").boundingBox();
    expect(music.y + music.height).toBeLessThanOrEqual(follow.y);
    reference ??= { avatar: avatar.y - shell.y, post: post.y - shell.y };
    expect(Math.abs(avatar.y - shell.y - reference.avatar), theme).toBeLessThan(12);
    expect(Math.abs(post.y - shell.y - reference.post), theme).toBeLessThan(12);
  }
});

test("portrait headers always show the credit on old Premium cards with hidden controls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const theme of portraitThemes) {
    await render(page, "public/card", "/ABC123", {
      card: { slug: "ABC123", name: "Амина", theme, tariff: "premium", showBranding: false },
    }, route => route.fulfill({ json: {} }));
    await page.goto(origin + "/ABC123");
    await expect(page.locator(".unq-ref-shell-meta")).toHaveCount(0);
    const credit = page.locator(".unq-ref-brand p");
    await expect(credit).toBeVisible();
    await expect(credit).toHaveText("POWERED BY SCXR");
    const cover = await page.locator(".unq-portrait-cover").boundingBox();
    const avatar = await page.locator(".unq-ref-avatar-wrap").boundingBox();
    const label = await credit.boundingBox();
    expect(label.y + label.height).toBeLessThanOrEqual(avatar.y);
    expect(avatar.y).toBeLessThan(cover.y + cover.height);
  }
});

// The page entrance scales the whole card. Measure the theme animations on their own.
async function enablePortraitMotion(page) {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#card-view-root").evaluate(el => {
    for (const animation of el.getAnimations()) {
      if (animation.animationName === "card-enter") animation.finish();
    }
  });
}

test("Suzuka keeps the glint on the helmet and the racing stamp clear of the controls", async ({ page }) => {
  const loaded = new Set();
  page.on("response", response => {
    if (response.ok() && response.url().includes("/assets/themes/suzuka-26/")) {
      loaded.add(new URL(response.url()).pathname.split("/").pop());
    }
  });
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина", theme: "suzuka_26", tariff: "premium" },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
    wall: { enabled: true, items: [{ id: "post", content: "На старт!" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".suzuka-cover");
  const motion = () => cover.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName).sort());
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(motion).toEqual(["suzuka-sun", "suzuka-sun", "suzuka-visor"]);
    const [start, peak, finish] = await cover.evaluate(async el => {
      await document.fonts.ready;
      const print = el.querySelector(".unq-portrait-print");
      const visor = print.querySelector(".unq-ref-card-overlay");
      const animations = el.getAnimations({ subtree: true });
      const duration = animations[0].effect.getTiming().duration;
      return [0, .42, 1].map(t => {
        animations.forEach(a => { a.pause(); a.currentTime = duration * t; });
        const layout = [".unq-ref-shell-meta", ".unq-ref-brand", ".unq-ref-avatar-wrap", ".unq-ref-name"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        const stamp = getComputedStyle(el, "::after");
        const stampTop = el.getBoundingClientRect().bottom - parseFloat(stamp.bottom) - parseFloat(stamp.height);
        return { layout, stampTop, sun: getComputedStyle(print, "::after").opacity,
          reflection: getComputedStyle(visor, "::before").opacity };
      });
    });
    expect(start.stampTop).toBeGreaterThan(start.layout[0].bottom);
    expect(peak.layout).toEqual(start.layout);
    expect(peak.sun).not.toBe(start.sun);
    expect(peak.reflection).not.toBe(start.reflection);
    expect(finish).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(motion).toEqual([]);
    await expect(cover.locator(".unq-portrait-print")).toHaveCSS("background-image", /suzuka-26\/pit\.webp/);
    expect(await cover.evaluate(el => getComputedStyle(el, "::after").backgroundImage)).toContain("stamp.webp");
  }
  expect([...loaded].sort()).toEqual(["pit.webp", "print.webp", "stamp.webp"]);
  await page.getByRole("tab", { name: "Посты" }).click();
  await expect(page.getByText("На старт!")).toBeVisible();
});

test("Street Lens keeps the reflection aligned behind the compact header", async ({ page }) => {
  const card = { slug: "ABC123", name: "Тимур", theme: "street_lens", tariff: "premium", avatarFrame: "golden_viper" };
  await render(page, "public/card", "/ABC123", {
    card, wall: { enabled: true, items: [{ id: "post", content: "Новый постер" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".street-lens-cover");
  const lens = cover.locator(".unq-ref-card-overlay");
  await expect(page.locator(".unq-portrait-header .unq-ref-brand")).toContainText("POWERED BY SCXR");
  await expect(page.locator('[data-avatar-frame="golden_viper"]')).toBeVisible();
  const sweep = () => lens.evaluate(el => getComputedStyle(el, "::before").animationName);
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(sweep).toBe("street-lens-sweep");
    const print = cover.locator(".unq-portrait-print");
    const [art, highlight] = await print.evaluate(el => [el, el.querySelector(".unq-ref-card-overlay")]
      .map(node => node.getBoundingClientRect().toJSON()));
    expect(art.width / art.height).toBeCloseTo(1.5, 2);
    expect(highlight).toEqual(art);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(sweep).toBe("none");
    await expect(print).toHaveCSS("background-image", /street-lens\/cover\.webp/);
  }
  await page.getByRole("tab", { name: "Посты" }).click();
  await expect(page.getByText("Новый постер")).toBeVisible();
  await expect(cover).toBeVisible();
});

test("Intaglio moves the ribbons independently of the portrait and profile", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Тимур Саидов", tariff: "premium", theme: "intaglio" },
    followSummary: { viewer: { canFollow: true } },
    wall: { enabled: true, items: [{ id: "post", content: "Новая гравюра" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".intaglio-cover");
  const ribbon = cover.locator(".unq-ref-card-overlay");
  const motion = () => ribbon.evaluate(el => ["::before", "::after"]
    .map(pseudo => getComputedStyle(el, pseudo).animationName));
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(motion).toEqual(["intaglio-wave", "intaglio-wave"]);
    const [start, later] = await ribbon.evaluate(async el => {
      await document.fonts.ready;
      const waves = el.getAnimations({ subtree: true });
      return [0, 3000].map(time => {
        waves.forEach(a => { a.currentTime = time; });
        const layout = [".intaglio-cover", ".unq-ref-avatar-wrap", ".unq-ref-name", ".unq-ref-follow-toggle"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        return { layout, offset: getComputedStyle(el, "::before").transform };
      });
    });
    expect(start.offset).not.toEqual(later.offset);
    expect(start.layout).toEqual(later.layout);
    const [art, , name, follow] = start.layout;
    expect(follow.top).toBeGreaterThan(art.y);
    const band = await ribbon.boundingBox();
    expect(band.y + band.height).toBeLessThan(name.y);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(motion).toEqual(["none", "none"]);
    await expect(cover).toHaveCSS("background-image", /intaglio\/cover\.webp/);
    await expect(ribbon).toBeVisible();
  }
  await page.getByRole("tab", { name: "Посты" }).click();
  await expect(page.getByText("Новая гравюра")).toBeVisible();
});

test("Cumulus drifts behind the meadow without moving the profile or covering posts", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Лейла Каримова", tariff: "premium", theme: "cumulus" },
    followSummary: { viewer: { canFollow: true } },
    wall: { enabled: true, items: [{ id: "post", content: "Облака над Чимганом" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".cumulus-cover");
  const sky = cover.locator(".unq-ref-card-overlay");
  const motion = () => sky.evaluate(el => getComputedStyle(el, "::before").animationName);
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(motion).toBe("cumulus-drift");
    const [start, end] = await sky.evaluate(async el => {
      await document.fonts.ready;
      const drift = document.getAnimations().find(a => a.animationName === "cumulus-drift");
      return [0, drift.effect.getTiming().duration].map(time => {
        drift.currentTime = time;
        const layout = [".unq-ref-brand", ".unq-ref-follow-toggle", ".unq-ref-avatar-wrap", ".unq-ref-name"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        const hill = getComputedStyle(el.closest(".cumulus-cover"), "::after");
        return { layout, hill: hill.transform, sky: getComputedStyle(el, "::before").transform };
      });
    });
    expect(start.sky).not.toBe(end.sky);
    expect(start.hill).toBe("none");
    expect(end.hill).toBe("none");
    expect(end.layout).toEqual(start.layout);
    expect(start.layout[0].top).toBeGreaterThan(start.layout[1].bottom);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(motion).toBe("none");
    await expect(sky.evaluate(el => getComputedStyle(el, "::before").backgroundImage)).resolves.toMatch(/cumulus\/sky\.webp/);
    await expect(cover.evaluate(el => getComputedStyle(el, "::after").backgroundImage)).resolves.toMatch(/cumulus\/hill\.webp/);
  }
  await page.getByRole("tab", { name: "Посты" }).click();
  const post = page.getByText("Облака над Чимганом");
  await expect(post).toBeVisible();
  const art = await cover.boundingBox();
  expect((await post.boundingBox()).y).toBeGreaterThan(art.y + art.height);
});

test("Pony Magic keeps the group portrait clear and animates only the stars", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина Юсупова", tariff: "premium", theme: "pony_magic" },
    followSummary: { viewer: { canFollow: true } },
    wall: { enabled: true, items: [{ id: "post", content: "Новые открытки" }] },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".pony-magic-cover");
  const effects = () => page.evaluate(() => document.getAnimations()
    .map(a => a.animationName).filter(n => n?.startsWith("pony-magic-")).sort());
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(effects).toEqual([
      "pony-magic-float", "pony-magic-float", "pony-magic-glint", "pony-magic-glint",
    ]);
    const [start, middle] = await cover.evaluate(async el => {
      await document.fonts.ready;
      const stars = document.getAnimations().filter(a => a.animationName?.startsWith("pony-magic-"));
      return [0, 1500].map(time => {
        stars.forEach(a => { a.currentTime = time; });
        const layout = [el, ...document.querySelectorAll(".unq-ref-follow-toggle, .unq-ref-avatar-wrap, .unq-ref-name")]
          .map(node => node.getBoundingClientRect().toJSON());
        return { layout, glint: getComputedStyle(el.querySelector(".unq-ref-card-overlay"), "::before").opacity };
      });
    });
    expect(middle.glint).not.toBe(start.glint);
    expect(middle.layout).toEqual(start.layout);
    const [art, follow, avatar] = start.layout;
    expect(follow.top).toBeGreaterThan(art.y);
    expect(avatar.top).toBeLessThan(art.bottom);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(effects).toEqual([]);
    await expect(cover.locator(".unq-portrait-print")).toHaveCSS("background-image", /pony-magic\/cover\.webp/);
  }
  await page.getByRole("tab", { name: "Посты" }).click();
  await expect(page.getByText("Новые открытки")).toBeVisible();
});

test("admin keeps checked themes across filters and confirms the full selection once", async ({ page }) => {
  const items = [
    { id: "winter_2027", key: "winter_2027", title: "Зима 2027", seasonal: true, count: 5 },
    { id: "carbon_graphite", key: "carbon_graphite", title: "Матовый графит", count: 11 },
  ];
  const requests = [];
  await page.setViewportSize({ width: 390, height: 804 });
  await render(page, "admin/dashboard", "/admin", {
    adminSession: { role: "admin", name: "Админ" }, activeTab: "themes", query: {},
  }, (route, url) => {
    const active = requests.length ? [] : items;
    if (url === "/api/admin/visual-styles") return route.fulfill({ json: {
      frames: [{ kind: "frame", key: "chrome_ring", displayName: "Хром" }],
      themes: [
        { kind: "theme", key: "default_dark", displayName: "Базовая" },
        ...active.filter(t => !t.seasonal).map(t => ({ kind: "theme", key: t.key, displayName: t.title })),
      ],
    } });
    if (url === "/api/admin/seasonal-themes") return route.fulfill({ json: { items: active.filter(t => t.seasonal) } });
    if (url === "/api/admin/themes/deletion-preview") {
      const { ids } = route.request().postDataJSON();
      return route.fulfill({ json: { items: items.filter(t => ids.includes(t.id)) } });
    }
    if (url === "/api/admin/themes" && route.request().method() === "DELETE") requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  await page.goto(origin + "/admin?tab=themes");
  await page.locator("#theme-selection-open").click();
  const selection = page.locator("#theme-selection-list");
  await expect(selection.locator("input")).toHaveCount(2);
  const next = page.locator("#theme-selection-next");
  await expect(next).toBeDisabled();
  await selection.locator("input[value=winter_2027]").check();
  await page.locator("#theme-selection-search").fill("графит");
  await selection.locator("input[value=carbon_graphite]").check();
  await next.click();
  await expect(page.locator("#theme-deletion-list strong")).toHaveText(["5", "11"]);
  await page.locator("#theme-deletion-cancel").click();
  await expect(selection.locator("input:checked")).toHaveCount(2);
  expect(requests).toEqual([]);
  await next.click();
  await page.locator("#theme-deletion-submit").click();
  await expect(page.locator("#theme-selection-dialog")).toBeHidden();
  await expect(page.locator("[data-act=theme-delete]")).toHaveCount(0);
  expect(requests).toEqual([{ items: items.map(({ id, key, count }) => ({ id, confirmKey: key, expectedCount: count })) }]);
});

test("celestial_fresco lights the vault, loops cleanly and keeps the static cover", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: {
      slug: "ABC123", name: "Амина", theme: "celestial_fresco", tariff: "premium",
      buttons: [{ type: "website", label: "Портфолио", url: "https://example.com", isActive: true }],
    },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".celestial-fresco-cover");
  const print = cover.locator(".unq-portrait-print");
  await expect(page.getByText("Портфолио")).toBeVisible();
  const animations = () => cover.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
  await page.addStyleTag({ content: `
    .celestial-fresco-cover::before, .celestial-fresco-cover::after,
    .celestial-fresco-cover .unq-portrait-print, .celestial-fresco-cover .unq-portrait-print::before,
    .celestial-fresco-cover .unq-portrait-print::after, .celestial-fresco-cover .unq-ref-card-overlay { animation-play-state: paused; }
  ` });
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(animations).toEqual(expect.arrayContaining([
      "celestial-fresco-vault", "celestial-fresco-glint", "celestial-fresco-rays", "celestial-fresco-dust",
    ]));
    const [start, sparkle, middle, end] = await cover.evaluate(async root => {
      await document.fonts.ready;
      const el = root.querySelector(".unq-portrait-print");
      const motion = root.getAnimations({ subtree: true });
      return [0, 1280, 4000, 8000].map(time => {
        motion.forEach(a => { a.currentTime = time; });
        return {
          vault: getComputedStyle(el).transform,
          glint: getComputedStyle(root, "::before").opacity,
          dust: ["::before", "::after"].map(part => getComputedStyle(el, part).opacity),
          light: getComputedStyle(el.querySelector(".unq-ref-card-overlay")).transform,
          layout: Array.from(document.querySelectorAll(".unq-ref-brand, .unq-ref-follow-toggle, .unq-ref-avatar-wrap, .unq-ref-name, .unq-ref-action-btn"),
            node => node.getBoundingClientRect().toJSON()),
        };
      });
    });
    expect(sparkle.glint).not.toEqual(start.glint);
    expect(middle.vault).not.toEqual(start.vault);
    expect(middle.dust).toEqual([...start.dust].reverse());
    expect(middle.dust).not.toEqual(start.dust);
    expect(middle.light).not.toEqual(start.light);
    expect(middle.layout).toEqual(start.layout);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animations).toEqual([]);
    await expect(print).toHaveCSS("background-image", /celestial-fresco\/cover.webp/);
    expect(await print.evaluate(el => getComputedStyle(el, "::before").content)).toBe("none");
  }
});

test("crimson_script follows the ink, loops cleanly and keeps the static cover", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: {
      slug: "ABC123", name: "Амина", theme: "crimson_script", tariff: "premium",
      buttons: [{ type: "website", label: "Портфолио", url: "https://example.com", isActive: true }],
    },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const print = page.locator(".crimson-script-cover .unq-portrait-print");
  await expect(page.getByText("Портфолио")).toBeVisible();
  const animations = () => print.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
  await page.addStyleTag({ content: `
    .crimson-script-cover path, .crimson-script-cover .unq-ref-card-overlay::before { animation-play-state: paused; }
  ` });
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(animations).toEqual(expect.arrayContaining(["crimson-script-light", "crimson-script-trace"]));
    const [start, left, right, end] = await print.evaluate(async el => {
      await document.fonts.ready;
      const motion = el.getAnimations({ subtree: true });
      return [0, 1300, 4900, 7200].map(time => {
        motion.forEach(a => { a.currentTime = time; });
        return {
          strokes: Array.from(el.querySelectorAll("path"), p => getComputedStyle(p).strokeDashoffset),
          light: getComputedStyle(el.querySelector(".unq-ref-card-overlay"), "::before").transform,
          layout: Array.from(document.querySelectorAll(".unq-ref-brand, .unq-ref-follow-toggle, .unq-ref-avatar-wrap, .unq-ref-name, .unq-ref-action-btn"),
            node => node.getBoundingClientRect().toJSON()),
        };
      });
    });
    expect(left.strokes).not.toEqual(right.strokes);
    expect(left.light).not.toEqual(start.light);
    expect(left.layout).toEqual(start.layout);
    expect(right.layout).toEqual(start.layout);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animations).toEqual([]);
    await expect(print).toHaveCSS("background-image", /crimson-script\/cover.webp/);
    await expect(print.locator("svg")).toBeHidden();
  }
});

test("spider_verse alternates web highlights without moving the card and retains the static print", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина", theme: "spider_verse", tariff: "premium" },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".spider-verse-cover");
  await page.addStyleTag({ content: ".spider-verse-cover path { animation-play-state: paused; }" });
  const count = () => cover.evaluate(el => el.getAnimations({ subtree: true }).length);
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(count).toBe(4);
    const [start, left, right, end] = await cover.evaluate(async el => {
      await document.fonts.ready;
      const motion = el.getAnimations({ subtree: true });
      return [0, 1200, 3200, 4000].map(time => {
        motion.forEach(a => { a.currentTime = time; });
        return {
          glints: Array.from(el.querySelectorAll(".spider-verse-glint"), node => Number(getComputedStyle(node).opacity)),
          layout: Array.from(document.querySelectorAll(".unq-ref-brand, .unq-ref-follow-toggle, .unq-ref-avatar-wrap, .unq-ref-name"),
            node => node.getBoundingClientRect().toJSON()),
        };
      });
    });
    expect(left.glints).toEqual([1, 0]);
    expect(right.glints).toEqual([0, 1]);
    expect(left.layout).toEqual(start.layout);
    expect(right.layout).toEqual(start.layout);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(count).toBe(0);
    await expect(cover.locator(".unq-portrait-print")).toHaveCSS("background-image", /spider-verse\/cover.webp/);
    await expect(cover.locator(".spider-verse-glint").first()).toHaveCSS("opacity", "1");
  }
});

test("thunderstrike alternates three bolts behind a stationary profile and keeps a static arc with reduced motion", async ({ page }) => {
  const loaded = new Set();
  page.on("response", response => {
    if (response.ok() && response.url().includes("/assets/themes/thunderstrike/")) {
      loaded.add(new URL(response.url()).pathname.split("/").pop());
    }
  });
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина", theme: "thunderstrike", tariff: "premium" },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".thunderstrike-cover");
  await page.addStyleTag({ content: ".thunderstrike-cover i { animation-play-state: paused; }" });
  const motion = () => page.evaluate(() => document.getAnimations()
    .filter(a => a.animationName?.startsWith("thunderstrike-")).length);
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(motion).toBe(width === 1366 ? 6 : 3);
    const frames = await cover.evaluate(async el => {
      await document.fonts.ready;
      const animations = el.getAnimations({ subtree: true });
      const controls = document.querySelectorAll(".unq-ref-follow-toggle, .unq-ref-brand, .unq-ref-avatar-wrap, .unq-ref-name");
      return [0, 80, 200, 1450, 2900, 4000].map(time => {
        animations.forEach(a => { a.currentTime = time; });
        return {
          layout: Array.from(controls, node => node.getBoundingClientRect().toJSON()),
          bolts: Array.from(el.querySelectorAll("i"), node => Number(getComputedStyle(node).opacity)),
          reveal: getComputedStyle(el.querySelector(".thunderstrike-arc")).clipPath,
        };
      });
    });
    const [start, rising, arc, fork, surge, end] = frames;
    frames.forEach(frame => expect(frame.layout).toEqual(start.layout));
    expect(rising.reveal).not.toEqual(arc.reveal);
    expect(arc.bolts).toEqual([1, 0, 0]);
    expect(fork.bolts).toEqual([0, 1, 0]);
    expect(surge.bolts).toEqual([0, 0, 1]);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(motion).toBe(0);
    await expect(cover.locator(".unq-portrait-print")).toHaveCSS("background-image", /thunderstrike\/cover.webp/);
    await expect(cover.locator(".thunderstrike-arc")).toHaveCSS("opacity", "0.9");
  }
  expect([...loaded].sort()).toEqual(["arc.webp", "cover.webp", "fork.webp", "surge.webp"]);
});

test("Mr Krabs loops the banknotes without moving the profile and keeps the illustration in reduced motion", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина", theme: "mr_krabs", tariff: "premium" },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const print = page.locator(".krabs-cover .unq-portrait-print");
  const animations = () => print.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
  await page.addStyleTag({ content: ".krabs-cover i { animation-play-state: paused; }" });
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(animations).toEqual(expect.arrayContaining(["krabs-fall", "krabs-sway"]));
    const [start, middle, end] = await print.evaluate(async el => {
      await document.fonts.ready;
      const motion = el.getAnimations({ subtree: true });
      return [0, 2000, 8000].map(time => {
        motion.forEach(a => { a.currentTime = time; });
        const layout = [...document.querySelectorAll(".unq-ref-follow-toggle, .unq-ref-brand, .unq-ref-avatar-wrap, .unq-ref-name")]
          .map(node => node.getBoundingClientRect().toJSON());
        const notes = [...el.querySelectorAll("i")].map(note => {
          const { translate, transform, opacity } = getComputedStyle(note);
          return { translate, transform, opacity };
        });
        return { layout, notes };
      });
    });
    expect(middle.layout).toEqual(start.layout);
    expect(middle.notes).not.toEqual(start.notes);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animations).toEqual([]);
    await expect(print).toHaveCSS("background-image", /mr-krabs\/cover.webp/);
    expect(await print.evaluate(el => getComputedStyle(el, "::before").backgroundImage)).toContain("mr-krabs/cover.webp");
  }
});

test("Phantom Garden keeps the petals and lantern behind a stationary profile", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина", theme: "phantom_garden", tariff: "premium", avatarFrame: "spirit_cat" },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const print = page.locator(".phantom-cover .unq-portrait-print");
  const animations = () => print.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
  // Freeze both clocks while sampling the seam without overriding CSS playback via pause().
  await page.addStyleTag({ content: ".phantom-cover i, .phantom-cover .unq-portrait-print::before { animation-play-state: paused; }" });
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    await expect.poll(animations).toEqual(expect.arrayContaining(["phantom-lantern", "phantom-petal", "phantom-drift"]));
    const [start, middle, end] = await print.evaluate(async el => {
      await document.fonts.ready;
      const motion = el.getAnimations({ subtree: true });
      return [0, 3400, 6800].map(time => {
        motion.forEach(a => { a.currentTime = time; });
        const layout = [...document.querySelectorAll(".unq-ref-follow-toggle, .unq-ref-brand, .unq-ref-avatar-wrap, .unq-ref-name")]
          .map(node => node.getBoundingClientRect().toJSON());
        return { layout, petal: getComputedStyle(el.querySelector("i")).transform, light: getComputedStyle(el, "::before").opacity };
      });
    });
    expect(start.layout).toEqual(middle.layout);
    expect(start.petal).not.toEqual(middle.petal);
    expect(start.light).not.toEqual(middle.light);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animations).toEqual([]);
    await expect(print).toHaveCSS("background-image", /phantom-garden\/garden.webp/);
    await expect(page.locator('[data-avatar-frame="spirit_cat"]')).toHaveCSS("background-image", /spirit-cat.webp/);
  }
});

for (const batch of [false, true]) {
  test(`admin confirms ${batch ? "several frames" : "one frame"} without touching themes`, async ({ page }) => {
    const items = [
      { id: "spirit_cat", key: "spirit_cat", title: "Лунный кот", count: 7 },
      { id: "twin_koi", key: "twin_koi", title: "Два карпа кои", count: 0 },
    ];
    const requests = [];
    await page.setViewportSize({ width: 390, height: 844 });
    await render(page, "admin/dashboard", "/admin", {
      adminSession: { role: "admin", name: "Админ" }, activeTab: "themes", query: {},
    }, (route, url) => {
      const active = requests.length ? items.slice(batch ? 2 : 1) : items;
      if (url === "/api/admin/visual-styles") return route.fulfill({ json: {
        frames: [
          { kind: "frame", key: "none", displayName: "Без рамки" },
          ...active.map(t => ({ kind: "frame", key: t.key, displayName: t.title, isActive: t.count > 0 })),
        ],
        themes: [{ kind: "theme", key: "phantom_garden", displayName: "Призрачный сад" }],
      } });
      if (url === "/api/admin/frames/deletion-preview") {
        expect(route.request().postDataJSON()).toEqual({ ids: items.map(t => t.id) });
        return route.fulfill({ json: { items } });
      }
      if (url === "/api/admin/frames/spirit_cat/deletion") return route.fulfill({ json: { item: items[0] } });
      if (route.request().method() === "DELETE") requests.push({ url, body: route.request().postDataJSON() });
      return route.fulfill({ json: { ok: true, items: [] } });
    });
    await page.goto(origin + "/admin?tab=themes");
    const buttons = page.locator("[data-act=frame-delete]");
    await expect(buttons).toHaveCount(2);
    if (batch) {
      await page.locator("#frame-selection-open").click();
      const choices = page.locator("#theme-selection-list input");
      await expect(choices).toHaveCount(2);
      await choices.first().check();
      await choices.last().check();
      await page.locator("#theme-selection-next").click();
      await expect(page.locator("#theme-deletion-list strong")).toHaveText(["7", "0"]);
    } else {
      await buttons.first().click();
      await expect(page.locator("#theme-deletion-count")).toContainText("7");
    }
    await expect(page.locator("#theme-deletion-note")).toContainText("Аватары и темы сохранятся");
    expect(requests).toEqual([]);
    await page.locator("#theme-deletion-submit").click();
    await expect(buttons).toHaveCount(batch ? 0 : 1);
    await expect(page.locator("[data-act=theme-delete]")).toHaveCount(1);
    expect(requests).toEqual([batch
      ? { url: "/api/admin/frames", body: { items: items.map(t => ({ id: t.id, confirmKey: t.key, expectedCount: t.count })) } }
      : { url: "/api/admin/frames/spirit_cat", body: { confirmKey: "spirit_cat", expectedCount: 7 } }]);
  });
}

test("star_bolt charges and glints without moving controls and respects reduced motion", async ({ page }) => {
  await render(page, "public/card", "/ABC123", {
    card: { slug: "ABC123", name: "Амина", theme: "star_bolt", tariff: "premium" },
    followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
  }, route => route.fulfill({ json: {} }));
  await page.goto(origin + "/ABC123");
  const cover = page.locator(".star-bolt-cover");
  await page.addStyleTag({ content: `
    .star-bolt-cover::after, .star-bolt-cover * { animation-play-state: paused !important; }
  ` });
  for (const width of [320, 393, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    await enablePortraitMotion(page);
    const animations = () => cover.evaluate(el => el.getAnimations({ subtree: true }).map(a => a.animationName));
    await expect.poll(animations).toEqual(expect.arrayContaining([
      "star-bolt-arc", "star-bolt-float", "star-bolt-sparkle", "star-bolt-charge", "star-bolt-stars",
    ]));
    const [start, flash, end] = await cover.evaluate(async el => {
      await document.fonts.ready;
      const motion = el.getAnimations({ subtree: true });
      return [0, 1720, 8000].map(time => {
        motion.forEach(a => { a.currentTime = time; });
        return {
          arc: getComputedStyle(el.querySelector("svg g path")).strokeDashoffset,
          face: getComputedStyle(el.querySelector(".unq-portrait-print")).transform,
          layout: [...document.querySelectorAll(".unq-ref-brand, .unq-ref-follow-toggle, .unq-ref-avatar-wrap, .unq-ref-name")]
            .map(node => node.getBoundingClientRect().toJSON()),
        };
      });
    });
    expect(flash.arc).not.toEqual(start.arc);
    expect(flash.face).not.toEqual(start.face);
    expect(flash.layout).toEqual(start.layout);
    expect(end).toEqual(start);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animations).toEqual([]);
    await expect(cover.locator(".unq-portrait-print")).toHaveCSS("background-image", /star-bolt\/cover.webp/);
    await expect(cover.locator("svg")).toBeHidden();
  }
});

test("theme access grants an account and confirms removal from existing cards", async ({ page }) => {
  const account = { id: "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa", login: "amina", name: "Амина", slug: "ABC123", state: "active" };
  const writes = [];
  let access = { restricted: false, revision: 0, users: [] };
  await page.setViewportSize({ width: 375, height: 812 });
  await render(page, "admin/dashboard", "/admin", {
    adminSession: { role: "admin", name: "Админ" }, activeTab: "themes", query: {},
  }, (route, url) => {
    if (url === "/api/admin/visual-styles") return route.fulfill({ json: {
      frames: [], themes: [
        { kind: "theme", key: "default_dark", displayName: "Базовая" },
        { kind: "theme", key: "star_bolt", displayName: "Звёздный разряд", restricted: access.restricted },
      ],
    } });
    if (url === "/api/admin/subscriptions/lookup") return route.fulfill({ json: { users: [account] } });
    if (url === "/api/admin/themes/star_bolt/access") {
      if (route.request().method() === "PUT") {
        const body = route.request().postDataJSON();
        writes.push(body);
        if (!body.ownerIds.length && !body.confirmReset) return route.fulfill({ status: 409, json: { reset: 1 } });
        access = { restricted: body.restricted, revision: body.revision + 1, users: body.ownerIds.length ? [account] : [] };
      }
      return route.fulfill({ json: access });
    }
    return route.fulfill({ json: { items: [] } });
  });
  await page.goto(origin + "/admin?tab=themes");
  const button = page.locator('[data-act="theme-access"]');
  await expect(button).toHaveCount(1);
  await button.click();
  const dialog = page.locator("#theme-access-dialog");
  await page.locator("#theme-access-private").check();
  await page.locator("#theme-access-search").fill("ABC123");
  await dialog.getByText("Найти", { exact: true }).click();
  await dialog.getByText("Добавить", { exact: true }).click();
  await expect(page.locator("#theme-access-list")).toContainText("Амина");
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  const save = page.locator("#theme-access-save");
  await save.click();
  await expect(button).toHaveText("Только по списку");
  expect(writes[0]).toEqual({ restricted: true, ownerIds: [account.id], revision: 0, confirmReset: 0 });
  await button.click();
  await dialog.getByText("Убрать", { exact: true }).click();
  await save.click();
  await expect(page.locator("#theme-access-note")).toContainText("Визиток без доступа — 1");
  await save.click();
  await expect(dialog).toBeHidden();
  expect(writes[2]).toEqual({ restricted: true, ownerIds: [], revision: 1, confirmReset: 1 });
});

for (const [theme, art] of [["newsprint", "newsprint"], ["one_win", "one-win"]]) {
  test(`${theme} animates its print without shifting the profile and honors reduced motion`, async ({ page }) => {
    await render(page, "public/card", "/LNZ123", {
      card: { slug: "LNZ123", name: "Амина", theme, tariff: "premium" },
      followSummary: { viewer: { canFollow: true } }, topBadge: { rank: 1 },
    }, route => route.fulfill({ json: {} }));
    await page.goto(origin + "/LNZ123");
    await page.addStyleTag({ content: `.${art}-cover::before, .${art}-cover .unq-portrait-print { animation-play-state: paused !important; }` });
    const cover = page.locator(`.${art}-cover`);
    await cover.waitFor();
    for (const width of [320, 390, 1366]) {
      await page.setViewportSize({ width, height: 900 });
      await enablePortraitMotion(page);
      const frames = await cover.evaluate(async node => {
        await document.fonts.ready;
        const motion = node.getAnimations({ subtree: true });
        return [0, 3200, 14000].map(time => {
          motion.forEach(animation => { animation.currentTime = time; });
          return {
            image: getComputedStyle(node.querySelector(".unq-portrait-print")).transform,
            glint: getComputedStyle(node, "::before").opacity,
            layout: [...document.querySelectorAll(".unq-ref-brand,.unq-ref-avatar-wrap,.unq-ref-follow-toggle,.unq-ref-name")]
              .map(el => el.getBoundingClientRect().toJSON()),
          };
        });
      });
      expect(frames[0].image).not.toBe(frames[1].image);
      expect(frames[0].glint).not.toBe(frames[1].glint);
      expect(frames[0].layout).toEqual(frames[1].layout);
      expect(frames[0]).toEqual(frames[2]);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect.poll(() => cover.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
      await expect(cover.locator(".unq-portrait-print")).toHaveCSS("background-image", new RegExp(art + "/cover[.]webp"));
    }
  });
}
