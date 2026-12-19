const { test, expect } = require("@playwright/test");
const path = require("node:path");
const ejs = require("ejs");
const { resolveBrowserTheme } = require("../../public/js/browser-theme");

test("Rose Ink loops behind the profile and respects reduced motion", async ({ page }) => {
  const origin = "http://unqx.test";
  const html = await ejs.renderFile("src/views/public/card.ejs", {
    publicSettings: {}, cspNonce: "test", csrfToken: "test", assetVersion: "test",
    resolveBrowserTheme, siteLoader: false, editorPreview: "draft",
    card: { slug: "ABC123", name: "Амир Камолов", theme: "rose_ink", tariff: "premium" },
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/ABC123") return route.fulfill({ contentType: "text/html", body: html });
    if (!/^\/(assets|css|js|brand|images)\//.test(url.pathname)) return route.abort();
    return route.fulfill({ path: path.join(process.cwd(), "public", url.pathname) });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "/ABC123");
  await expect(page.locator('[data-card-view][data-card-theme="rose_ink"]')).toBeVisible();
  await expect(page.locator(".unq-ref-save")).toHaveCSS("color", "rgb(255, 242, 222)");

  // Check the live media switch before taking manual control of the animation timeline.
  const countEffects = () => page.evaluate(() => document.getAnimations()
    .filter(a => a.animationName?.startsWith("rose-")).length);
  expect(await countEffects()).toBe(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(countEffects).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(countEffects).toBe(0);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    const [start, middle, end] = await page.evaluate(async () => {
      await document.fonts.ready;
      const effects = document.getAnimations().filter(a => a.animationName?.startsWith("rose-"));
      effects.forEach(a => a.pause());
      return [0, 0.5, 1].map(phase => {
        const artwork = effects.map(a => {
          a.currentTime = phase * a.effect.getTiming().duration;
          const css = getComputedStyle(a.effect.target, a.effect.pseudoElement);
          return [css.opacity, css.transform, css.translate];
        });
        const layout = [".unq-ref-avatar-wrap", ".unq-ref-name", ".unq-ref-save"]
          .map(s => document.querySelector(s).getBoundingClientRect().toJSON());
        return { artwork, layout };
      });
    });
    expect(middle.artwork).not.toEqual(start.artwork);
    expect(middle.layout).toEqual(start.layout);
    expect(end).toEqual(start);
  }
});
