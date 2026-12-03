const path = require("node:path");
const fs = require("node:fs");
const ejs = require("ejs");

async function renderLeaderboardTemplate(locals = {}) {
  const file = path.join(process.cwd(), "src", "views", "public", "leaderboard.ejs");
  return ejs.renderFile(file, {
    title: "Топ визиток недели · UNQX",
    description: "Топ визиток UNQX",
    period: "week",
    type: "all",
    items: [],
    userSummary: null,
    cspNonce: "nonce",
    csrfToken: "csrf",
    baseUrl: "https://unqx.uz",
    canonicalUrl: "https://unqx.uz/leaderboard",
    ...locals,
  });
}

describe("leaderboard page", () => {
  test("renders leaderboard without crash", async () => {
    const html = await renderLeaderboardTemplate();
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("Топ визиток недели");
  });

  test("shows empty state when leaderboard has no items", async () => {
    const html = await renderLeaderboardTemplate({ items: [] });
    expect(html).toContain("Рейтинг пока пуст.");
  });

  test("renders top item without medal emoji", async () => {
    const html = await renderLeaderboardTemplate({
      items: [
        {
          rank: 1,
          slug: "ABC123",
          ownerName: "Alex",
          avatarUrl: "/brand/unq-mark.svg",
          score: 512,
          topPercent: 9,
          rarityLabel: "RARE",
          views: 100,
          plan: "premium",
        },
      ],
    });
    expect(html).toContain("ABC123");
    expect(html).not.toContain("🥇");
    expect(html).not.toContain("🥈");
    expect(html).not.toContain("🥉");
  });

  test("renders user summary block", async () => {
    const html = await renderLeaderboardTemplate({
      userSummary: { rank: 5, views: 412, limit: 20, toTopViews: 89 },
    });
    expect(html).toContain("412");
    expect(html).toContain("#5");
    expect(html).toContain("89");
  });

  test("renders both filter values in one GET form with the current options selected", async () => {
    const html = await renderLeaderboardTemplate({ period: "week", type: "company" });
    expect(html).toContain('class="leaderboard-controls" method="get" action="/leaderboard"');
    expect(html).toMatch(/<select name="period">[\s\S]*?<option value="week" selected>Неделя<\/option>/);
    expect(html).toMatch(/<select name="type">[\s\S]*?<option value="company" selected>Компании<\/option>/);
    expect(html).toContain('<option value="all">Всё</option>');
    expect(html).toContain('<option value="person">Личности</option>');
  });

  test("renders the shared navigation above the compact filter bar", async () => {
    const html = await renderLeaderboardTemplate({ period: "day", type: "all" });
    expect(html).toContain('class="public-site-header"');
    expect(html).toContain('href="/leaderboard" aria-current="page">UNQ ELITE');
    expect(html).toContain('href="/login?next=%2Fleaderboard"');
    expect(html.indexOf("public-site-header")).toBeLessThan(html.indexOf("leaderboard-controls"));
    expect(html).toContain('class="leaderboard-filter"');
    expect(html).not.toContain(">Период</p>");
    expect(html).not.toContain(">Сегмент</p>");
    expect(html).not.toContain("min-h-11 items-center justify-center whitespace-nowrap rounded-lg");
  });

  test("puts the rank in the same identity block as the profile name and keeps the share action", async () => {
    const html = await renderLeaderboardTemplate({
      viewerTelegramId: "current",
      items: [{ rank: 1, slug: "ABC123", ownerName: "Alex", views: 20, telegramId: "current" }],
    });
    expect(html).toMatch(/class="leaderboard-podium-identity"[\s\S]*?class="leaderboard-podium-name"[\s\S]*?Alex[\s\S]*?class="leaderboard-podium-place"[\s\S]*?class="leaderboard-podium-slug"/);
    expect(html).toContain('data-share-slug="ABC123" data-share-rank="1"');
  });

  test("shows rank, owner with all linked UNQs, and views in the table", async () => {
    const items = Array.from({ length: 4 }, (_, index) => ({
      rank: index + 1, slug: `ABC12${index}`, ownerName: `Resident ${index}`, views: 20, score: 512,
    }));
    items[3].slugs = ["ABC123", "DEF456"];
    const html = await renderLeaderboardTemplate({ items });
    const table = html.match(/<table\b[\s\S]*?<\/table>/)[0];
    expect(table.match(/<th\b/g)).toHaveLength(3);
    expect(table.match(/<td\b/g)).toHaveLength(3);
    expect(table).toMatch(/class="leaderboard-row-identity"[\s\S]*?Resident 3[\s\S]*?href="\/ABC123">ABC123[\s\S]*?href="\/DEF456">DEF456/);
    expect(table).not.toMatch(/UNQ Score|Тариф|ПРЕМИУМ/);
    expect(html).toContain('UNQ Score <strong>512</strong>');
    expect(html).toMatch(/class="leaderboard-views">\s*<span class="sr-only">Просмотры<\/span>\s*20/);
  });

  test("contains leaderboard share live region for accessibility", async () => {
    const html = await renderLeaderboardTemplate();
    expect(html).toContain('id="leaderboard-toast-region"');
    expect(html).toContain('aria-live="polite"');
  });

  test("share script does not use emoji in copied text", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "public", "js", "leaderboard.js"), "utf-8");
    expect(source.includes("🔥")).toBe(false);
    expect(source).toContain("Я на #");
    expect(source).toContain("Скопировано");
  });
});
