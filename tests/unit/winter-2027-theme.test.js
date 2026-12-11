const path = require("node:path");
const ejs = require("ejs");

function renderCard(appearance) {
  return ejs.renderFile(path.join(process.cwd(), "src/views/public/card.ejs"), {
    card: { slug: "ABC123", name: "Амина", tariff: "none", buttons: [], ...appearance },
    cspNonce: "test", csrfToken: "test", assetVersion: "test", publicSettings: {}, userSession: null,
  });
}

describe("Winter 2027 profile theme", () => {
  test("loads the winter theme and falling snow on an eligible free card", async () => {
    const html = await renderCard({ theme: "winter_2027", seasonalTheme: "winter_2027" });

    expect(html).toContain('data-card-theme="winter_2027"');
    expect(html).toContain('data-seasonal-card-snow="winter_2027"');
    expect(html).toContain('"seasonalTheme":"winter_2027"');
    expect(html).toContain("/css/winter-2027.css");
    expect(html).toContain("/js/site-snow.js");
  });

  test("restores the saved Premium theme and removes winter assets once the season is cleared", async () => {
    const html = await renderCard({ tariff: "premium", theme: "jade_luxe", seasonalTheme: null });

    expect(html).toContain('data-card-theme="jade_luxe"');
    expect(html).not.toContain("data-seasonal-card-snow");
    expect(html).not.toContain("/css/winter-2027.css");
    expect(html).not.toContain("/js/site-snow.js");
  });

  test("requires an active seasonal selection even for a Premium card", async () => {
    const html = await renderCard({ tariff: "premium", theme: "winter_2027" });

    expect(html).toContain('data-card-theme="default_dark"');
    expect(html).not.toContain("data-seasonal-card-snow");
  });
});
