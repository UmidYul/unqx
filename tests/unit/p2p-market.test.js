const path = require("node:path");
const { randomBytes } = require("node:crypto");
const ejs = require("ejs");
const { makeQuote, parsePrice, parseUsdRate } = require("../../src/services/p2p-quote");
const { derivePayoutKey, normalizePayoutCard, encryptPayoutCard, decryptPayoutCard } = require("../../src/services/p2p-payout");

test("the checkout total includes the rounded commission and service fee in UZS", () => {
  const rate = parseUsdRate([{ Ccy: "USD", Nominal: "1", Rate: "12345.61", Date: "04.12.2026" }]);
  expect(makeQuote(parsePrice("1 250 005"), rate)).toEqual({
    price: 1250005n, commission: 125001n, serviceFee: 123456n, total: 1498462n, rateDate: "04.12.2026",
  });
  expect(() => parseUsdRate([])).toThrow();
});

test("payout card ciphertext is authenticated and belongs to one listing", () => {
  const secret = randomBytes(32).toString("hex");
  const key = derivePayoutKey(secret);
  expect(derivePayoutKey("dev-secret")).toBeNull();
  expect(derivePayoutKey(secret)).toBe(key);
  expect(key).not.toBe(secret);
  const card = normalizePayoutCard("4242 4242 4242 4242");
  const encrypted = encryptPayoutCard(card, "listing-a", key);
  expect(encrypted).not.toContain(card);
  expect(encryptPayoutCard(card, "listing-a", key)).not.toBe(encrypted);
  expect(decryptPayoutCard(encrypted, "listing-a", key)).toBe(card);
  expect(() => decryptPayoutCard(encrypted, "listing-b", key)).toThrow();
});

test("P2P follows Posts in both public navigations", async () => {
  const html = await ejs.renderFile(path.join(__dirname, "../../src/views/partials/public-site-header.ejs"), {
    activeRoute: "posts", navReturnTo: "/posts",
  });
  const links = html.match(/<a href="\/(?:posts|market)"[^>]*>[^<]*<\/a>/g);
  expect(links.map((link) => link.match(/href="([^"]+)"/)[1])).toEqual(["/posts", "/market", "/posts", "/market"]);
  expect(links[3]).toContain(">P2P<");
});
