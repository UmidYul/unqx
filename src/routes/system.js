const express = require("express");

const { prisma } = require("../db/prisma");
const { getBaseUrl } = require("../utils/url");
const { asyncHandler } = require("../middleware/async");
const { getFeatureSetting } = require("../services/feature-settings");

const router = express.Router();

router.get("/robots.txt", (_req, res) => {
  const content = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /manager",
    "Disallow: /api/",
    "Disallow: /profile",
    `Sitemap: ${getBaseUrl()}/sitemap.xml`,
    "",
  ].join("\n");
  res.type("text/plain").send(content);
});

router.get(
  "/sitemap.xml",
  asyncHandler(async (_req, res) => {
    // Keep the sitemap public without publishing a bulk list of profile links.
    const [leaderboardSettings, dropsCount] = await Promise.all([
      getFeatureSetting("leaderboard"),
      prisma.drop.count(),
    ]);

    const base = getBaseUrl();
    const nowIso = new Date().toISOString();
    const homeUrl = `<url><loc>${base}/</loc><lastmod>${nowIso}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`;
    const seoUrls = [
      "/info",
      "/guides",
      "/guides/digital-business-card",
      "/guides/nfc-business-card",
      "/guides/unq-slug",
      "/guides/cases",
      "/faq",
      "/terms",
      "/policy",
      "/child-safety",
    ]
      .map((path) => `<url><loc>${base}${path}</loc><lastmod>${nowIso}</lastmod><changefreq>weekly</changefreq><priority>0.75</priority></url>`)
      .join("");

    const leaderboardUrl = leaderboardSettings.enabled
      ? `<url><loc>${base}/leaderboard</loc><lastmod>${nowIso}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`
      : "";
    const dropsUrl = dropsCount > 0
      ? `<url><loc>${base}/drops</loc><lastmod>${nowIso}</lastmod><changefreq>hourly</changefreq><priority>0.7</priority></url>`
      : `<url><loc>${base}/drops</loc><lastmod>${nowIso}</lastmod><changefreq>daily</changefreq><priority>0.6</priority></url>`;

    const xml = `<?xml version=\"1.0\" encoding=\"UTF-8\"?><urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">${homeUrl}${seoUrls}${leaderboardUrl}${dropsUrl}</urlset>`;

    res.type("application/xml").send(xml);
  }),
);

module.exports = {
  systemRouter: router,
};
