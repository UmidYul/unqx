(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else {
    root.UNQBrowserTheme = api;
    api.mount(document);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // Solid canvas beneath each theme's gradients, including the Safari safe areas.
  const THEME_CANVAS = Object.freeze({
    default_dark: "#f7f8fa",
    arctic: "#e8f3f9",
    linen: "#f3ecdf",
    marble: "#ffffff",
    forest: "#071a10",
    sage_luxe: "#eef4ef",
    midnight_obsidian: "#090f16",
    golden_noir: "#0b0e16",
    black_gold_leaf: "#000000",
    comic_fire: "#3b160e",
    maftun: "#301d17",
    scarlet_portrait: "#610717",
    winter_2027: "#9f1e27",
    newsprint: "#f2f0eb",
    one_win: "#002533",
    star_bolt: "#e9f8fc",
    celestial_fresco: "#fffaf0",
    crimson_script: "#0b0809",
    spider_verse: "#100f19",
    thunderstrike: "#041727",
    mr_krabs: "#10132b",
    phantom_garden: "#050a11",
    suzuka_26: "#0e0c0d",
    pony_magic: "#ffdfed",
    cumulus: "#205478",
    intaglio: "#faf8f1",
    street_lens: "#080d0c",
    vice_city: "#10091c",
    serpent_noir: "#000000",
    carbon_graphite: "#101112",
    medusa_ink: "#080a06",
    jade_cat: "#052e29",
    polar_atlas: "#d3c9ab",
    pearl_leopard: "#810815",
    halftone_sky: "#060606",
    beyond_wall: "#d6b98e",
    rose_ink: "#efdac6",
    prism_nova: "#10111c",
    sky_etching: "#21539b",
    ruby_carpet: "#650e1a",
    street_swing: "#fff1d9",
    manga_rush: "#ffffff",
    cherry_pop: "#65b5a7",
    chess_fairytale: "#f0d9b5",
    doomsday_2026: "#113a1e",
    arcadia_painted: "#34402a",
    sakura_blossom: "#eadbc8",
    velours: "#2d0a12",
    grand_slam_clay: "#0a1f4d",
    color_red: "#3c0710",
    color_orange: "#4f2100",
    color_yellow: "#5f4600",
    color_green: "#0d3317",
    color_teal: "#072f33",
    color_blue: "#0b234d",
    color_purple: "#33124f",
    color_pink: "#57163b",
  });

  function opaqueColor(background, minimumOpacity = 1) {
    // Ignore image URLs and faint highlights. Return the solid RGB channels of the paint.
    const source = String(background || "").replace(/url\([^)]*\)/gi, "");
    const colors = source.match(/#(?:[a-f0-9]{8}|[a-f0-9]{6}|[a-f0-9]{4}|[a-f0-9]{3})\b|rgba?\([^)]*\)/gi) || [];
    for (const color of colors) {
      if (color.startsWith("#")) {
        const hex = color.length <= 5 ? color.slice(1).replace(/./g, "$&$&") : color.slice(1);
        if (hex.length === 8 && Number.parseInt(hex.slice(6), 16) / 255 < minimumOpacity) continue;
        return `#${hex.slice(0, 6).toLowerCase()}`;
      }
      const parts = color.match(/[\d.]+/g)?.map(Number) || [];
      if (parts.length < 3 || (parts.length > 3 && parts[3] < minimumOpacity)) continue;
      return "#" + parts.slice(0, 3).map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("");
    }
    return "";
  }

  function luminance(color) {
    const rgb = [1, 3, 5].map((i) => {
      const c = Number.parseInt(color.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function resolveBrowserTheme(key, background = "") {
    const color = opaqueColor(background) || (Object.prototype.hasOwnProperty.call(THEME_CANVAS, key) ? THEME_CANVAS[key] : "#111111");
    return { color, scheme: luminance(color) > 0.179 ? "light" : "dark" };
  }

  function mix(from, to, weight) {
    return "#" + [1, 3, 5].map((i) => {
      const a = Number.parseInt(from.slice(i, i + 2), 16);
      const b = Number.parseInt(to.slice(i, i + 2), 16);
      return Math.round(a + (b - a) * weight).toString(16).padStart(2, "0");
    }).join("");
  }

  function orbitPalette(key, { cardBg, accentColor, nameColor }) {
    const { color, scheme } = resolveBrowserTheme(key, opaqueColor(cardBg, 0.5));
    const light = scheme === "light";
    const edge = light ? "#000000" : "#ffffff";
    const accent = opaqueColor(accentColor, 0.5) || opaqueColor(nameColor, 0.5) || edge;
    const shade = mix(accent, "#000000", 0.88);
    const ink = light ? "#ffffff" : shade;
    // The line doubles as the caption's least contrasting gradient stop.
    const contrast = (a, b) => (luminance(a) + 0.05) / (luminance(b) + 0.05);
    const readable = (tone) => light
      ? contrast(color, tone) >= 3 && contrast(ink, tone) >= 4.5
      : contrast(tone, color) >= 3 && contrast(tone, ink) >= 4.5;
    let line = accent;
    for (let i = 1; i <= 20 && !readable(line); i++) line = mix(accent, edge, i / 20);
    return {
      accent, line, shade, ink,
      highlight: mix(line, edge, 0.5),
      ambient: light ? mix(accent, "#ffffff", 0.42) : accent,
      rim: mix(accent, "#ffffff", 0.5),
    };
  }

  function readingPalette(tokens) {
    const base = opaqueColor(tokens.readingBg || tokens.cardBg, 0.5) || "#ffffff";
    const light = luminance(base) > 0.179;
    const ink = light ? "#000000" : "#ffffff";
    const paper = light ? "#ffffff" : "#000000";
    const opacity = 0.82;
    // Test against the most disruptive possible pixel of the illustration under the tint.
    const backdrop = (tint) => luminance(mix(ink, tint, opacity)) + 0.05;
    const contrast = (color, bg) => light ? bg / (luminance(color) + 0.05) : (luminance(color) + 0.05) / bg;
    let tint = base;
    for (let i = 1; i <= 10 && contrast(ink, backdrop(tint)) < 8; i++) {
      tint = mix(base, paper, i / 10);
    }
    const bg = backdrop(tint);
    const readable = (value, target) => {
      const original = opaqueColor(value, 0) || ink;
      let color = original;
      for (let i = 1; i <= 20 && contrast(color, bg) < target; i++) {
        color = mix(original, ink, i / 20);
      }
      return color;
    };
    return {
      tint, opacity,
      text: readable(tokens.nameColor, 7),
      muted: readable(tokens.mutedColor, 4.8),
      accent: readable(tokens.accentColor, 5.5),
      role: readable(tokens.roleColor, 4.8),
      icon: readable(tokens.emailColor, 4.8),
    };
  }

  function mount(doc) {
    const root = doc.documentElement;
    const body = doc.body;
    if (!body?.hasAttribute("data-card-theme")) return;
    const initialKey = body.dataset.cardTheme;
    const sync = () => {
      const key = body.dataset.cardTheme;
      const customBg = root.style.getPropertyValue("--unqx-public-page-bg");
      const initialBg = doc.defaultView.getComputedStyle(root).getPropertyValue("--unqx-browser-initial-bg");
      const customColor = opaqueColor(customBg);
      const fallback = key === initialKey ? initialBg : "";
      const theme = resolveBrowserTheme(key, customColor || fallback);
      if (root.style.getPropertyValue("--unqx-browser-canvas") !== theme.color) root.style.setProperty("--unqx-browser-canvas", theme.color);
      if (root.style.colorScheme !== theme.scheme) root.style.colorScheme = theme.scheme;
      for (const [name, value] of [["theme-color", theme.color], ["color-scheme", theme.scheme]]) {
        const meta = doc.querySelector(`meta[name="${name}"]`);
        if (meta && meta.content !== value) meta.content = value;
      }
    };
    sync();
    const observer = new doc.defaultView.MutationObserver(sync);
    observer.observe(body, { attributes: true, attributeFilter: ["data-card-theme"] });
    observer.observe(root, { attributes: true, attributeFilter: ["style"] });
    doc.defaultView.addEventListener("pageshow", sync);
  }

  return { THEME_CANVAS, opaqueColor, resolveBrowserTheme, readingPalette, orbitPalette, mount };
});
