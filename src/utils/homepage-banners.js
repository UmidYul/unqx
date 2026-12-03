const MAX_HOMEPAGE_BANNERS = 5;
const HOMEPAGE_BANNER_KEYS = [
  "homepage_promo_banner_visible",
  "homepage_promo_banner_image_url",
  "homepage_promo_banner_target_url",
  "homepage_promo_banner_alt",
  "homepage_promo_banner_slides",
];

function normalizeBannerUrl(value, { allowAnchor = false, allowRelative = false } = {}) {
  const url = typeof value === "string" ? value.trim() : "";
  if (!url || /[\u0000-\u001f\u007f\\]/.test(url)) return "";
  if (/^\/(?!\/)/.test(url) || (allowAnchor && url.startsWith("#"))) return url;
  if (allowRelative && !/^(?:[/?#]|[a-z][a-z\d+.-]*:)/i.test(url)) return `/${url}`;
  if (!/^https?:\/\//i.test(url)) return "";

  try {
    const parsed = new URL(url);
    return parsed.hostname && !parsed.username && !parsed.password ? url : "";
  } catch {
    return "";
  }
}

function normalizeHomepageBanner(input) {
  return {
    imageUrl: normalizeBannerUrl(input?.imageUrl),
    targetUrl: normalizeBannerUrl(input?.targetUrl, { allowAnchor: true }),
    alt: (typeof input?.alt === "string" ? input.alt.trim().slice(0, 160) : "") || "Промо-баннер UNQX",
  };
}

function readHomepageBanners(settings = {}) {
  const legacyImage = normalizeBannerUrl(settings.homepage_promo_banner_image_url, { allowRelative: true });
  const first = normalizeHomepageBanner({
    imageUrl: legacyImage,
    targetUrl: settings.homepage_promo_banner_target_url,
    alt: settings.homepage_promo_banner_alt,
  });
  const additional = Array.isArray(settings.homepage_promo_banner_slides) ? settings.homepage_promo_banner_slides : [];

  return [{
    imageUrl: first.imageUrl || "/images/card.png",
    targetUrl: first.targetUrl || "#calculator",
    alt: first.alt,
  }, ...additional.slice(0, MAX_HOMEPAGE_BANNERS - 1).map(normalizeHomepageBanner)
    .filter((banner) => banner.imageUrl && banner.targetUrl)];
}

module.exports = { HOMEPAGE_BANNER_KEYS, MAX_HOMEPAGE_BANNERS, normalizeHomepageBanner, readHomepageBanners };
