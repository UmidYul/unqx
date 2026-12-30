const express = require("express");
const request = require("supertest");

const suite = process.env.INTEGRATION_RUN === "1" ? describe : describe.skip;

suite("public UNQX information", () => {
  let app, origin, prisma;
  const admin = express();
  const token = "i".repeat(48);
  const patch = (data, role = "admin") => request(admin).patch("/settings/info")
    .set("Origin", origin).set("x-csrf-token", token).set("x-test-role", role).send(data);
  const entities = html => [...html.matchAll(/type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(match => JSON.parse(match[1]));

  beforeAll(() => {
    ({ prisma } = require("../../src/db/prisma"));
    origin = require("../../src/config/env").env.APP_URL;
    app = require("../../src/app").createApp();
    admin.use(express.json(), (req, res, next) => {
      req.session = { admin: { login: "qa", role: req.get("x-test-role") }, csrfToken: token };
      next();
    });
    admin.use(require("../../src/routes/api/admin-features").adminFeaturesApiRouter);
  });

  test("visitor and crawler receive the same public content and current Premium prices", async () => {
    const sitemap = await request(app).get("/sitemap.xml").expect(200);
    expect(sitemap.text).toContain("<loc>" + origin + "/info</loc>");
    const { text } = await request(app).get("/info").expect(200);
    const bot = await request(app).get("/info").set("user-agent", "OAI-SearchBot").expect(200);
    expect(entities(bot.text)).toEqual(entities(text));
    expect(bot.text.split('<div class="info-model">')[1]).toEqual(text.split('<div class="info-model">')[1]);
    expect(text).toContain('rel="canonical" href="' + origin + '/info"');
    expect(text).toContain('name="robots" content="index, follow');
    const { body } = await request(app).get("/api/cards/pricing").expect(200);
    expect(entities(text)[0].about.offers.map(o => o.price)).toEqual([body.planPremiumMonthlyPriceUzs, body.planPremiumYearlyPriceUzs]);
    expect(text).toContain("$219,7 млн");
    expect(text).toContain("рыночной стоимости");
  });

  test("example quotes include current discounts and match the public calculator", async () => {
    const sale = await prisma.flashSale.create({ data: {
      title: "Test 000", conditionType: "pattern_000", discountPercent: 80,
      startsAt: new Date(Date.now() - 60000), endsAt: new Date(Date.now() + 60000),
    } });
    try {
      const { text } = await request(app).get("/info").expect(200);
      expect(text).toContain("−80%");
      for (const slug of ["LNZ482", "LNZ777", "AAA000"]) {
        const { body } = await request(app).get("/api/cards/slug-price?slug=" + slug).expect(200);
        const row = text.split("calcSlug=" + slug)[1].split("</dd>")[0];
        expect(row).toContain("<strong>" + body.price.toLocaleString("ru-RU") + " сум</strong>");
      }
    } finally {
      await prisma.flashSale.delete({ where: { id: sale.id } });
    }
  });

  test("only admins edit public copy and can remove the hypothetical scenarios", async () => {
    const before = await request(admin).get("/settings/info").set("x-test-role", "admin").expect(200);
    const original = Object.fromEntries(before.body.items.map(item => [item.key, item.value]));
    await patch({ info_heading: "Test" }, "manager").expect(403);
    await patch({ info_heading: " " }).expect(400);
    const answer = "Пример </script> & текст";
    try {
      await patch({ info_faq_answer: answer, info_show_scenarios: false }).expect(200);
      const { text } = await request(app).get("/info").expect(200);
      expect(text).not.toContain("$219,7 млн");
      expect(text).toContain("Пример &lt;/script&gt; &amp; текст");
      expect(entities(text)[1].mainEntity.at(-1).acceptedAnswer.text).toEqual(answer);
    } finally {
      await patch(original).expect(200);
    }
  });
});
