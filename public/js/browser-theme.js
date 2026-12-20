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
    jade_luxe: "#020403",
    comic_fire: "#3b160e",
    forged_carbon: "#050505",
    maftun: "#301d17",
    scarlet_portrait: "#610717",
    winter_2027: "#9f1e27",
    crimson_crown_2d: "#231e20",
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
    ocean_2d: "#dff7ff",
    greek_olympus_2d: "#0f1a14",
    aurora_codex: "#f4ead2",
    codex_da_vinci: "#dfd0b8",
    nebula_glass: "#0a0f24",
    galaxy: "#12072b",
    volt_sport: "#b6ff00",
    minion_yellow: "#ffe45c",
    casino_royale: "#073b2e",
    soviet_carpet: "#800000",
    vintage_mickey: "#f5e6ca",
    looney_tunes: "#98d4e7",
    rick_morty_portal: "#0b001a",
    gravity_falls: "#1a2e22",
    venom_symbiote: "#050508",
    snow_leopard: "#e2e8f0",
    shinobi_path: "#c84b31",
    shinobi_way: "#d15f47",
    samarkand_heritage: "#c5a07a",
    uzbekistan_35: "#0a192f",
    uzbekistan_2d: "#08121e",
    turtle_power: "#151d24",
    egypt_nile: "#c17a44",
    kawaii_kitty: "#ffc0cb",
    sakura_blossom: "#eadbc8",
    starry_night: "#0b1528",
    velours: "#2d0a12",
    graffiti: "#050506",
    graffiti_neon: "#12111d",
    heritage_crest: "#fff5f9",
    ivory_tennis: "#050608",
    grand_slam_clay: "#0a1f4d",
    racing_green: "#f5f9ff",
    polo_navy: "#061422",
    alpine_ski: "#fff8fe",
    boxing_legend: "#2b0900",
    basketball_court: "#180821",
    football_pitch: "#07251d",
    olympic_gold: "#180825",
    anime_blush: "#fff1fa",
    cheetah_spots: "#5a2b0d",
    serpent_scale: "#07190f",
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

  return { THEME_CANVAS, opaqueColor, resolveBrowserTheme, readingPalette, mount };
});
