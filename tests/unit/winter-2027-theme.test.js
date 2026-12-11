const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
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
    expect(html).toMatch(/<nav class="public-card-navigation"[\s\S]*?<\/nav>\s*<div id="card-view-root"/);
  });

  test("keeps the standard card markup for slugs, sale, music, rank, and profile tabs", () => {
    const window = { location: { href: "https://unqx.uz/ABC123", origin: "https://unqx.uz" } };
    const document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
    const script = fs.readFileSync(path.join(process.cwd(), "public/js/card-view.js"), "utf8");
    vm.runInNewContext(script, { window, document, URL });
    const card = {
      slug: "ABC123", slugs: ["ABC123", "DEF456", "XYZ789"],
      slugSaleListings: { ABC123: { salePrice: 777777 } },
      name: "Амина", tariff: "premium", role: "Дизайнер", tags: ["Дизайн"],
      buttons: [{ type: "telegram", label: "Написать", url: "https://t.me/example", isActive: true }],
      selectedTrack: { id: "track", title: "Музыка", audioUrl: "/track.mp3" },
    };
    const options = { topBadge: { rank: 9 }, wall: { enabled: true } };
    const ordinary = window.CardView.renderCardView({ ...card, theme: "default_dark" }, options);
    const winter = window.CardView.renderCardView({ ...card, theme: "winter_2027", seasonalTheme: "winter_2027" }, options);
    const withoutThemePaint = (html) => html
      .replace(/<div data-card-view[^>]*>/, "<div data-card-view>")
      .replace(/(<div class="unq-ref-card-overlay">)[\s\S]*?(<\/div>)/, "$1$2");

    expect(winter.match(/data-profile-slug-chip/g)).toHaveLength(3);
    expect(winter).toContain("unq-ref-sale-bubble");
    expect(winter).toContain("data-profile-music-player");
    expect(winter).toContain("Топ #9 этой недели");
    expect(winter).toContain('data-card-tab="wishlist"');
    expect(withoutThemePaint(winter)).toBe(withoutThemePaint(ordinary));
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
