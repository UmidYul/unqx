(function initCardViewGlobal() {
  const COLOR_THEME_KEYS = [
    "color_red",
    "color_orange",
    "color_yellow",
    "color_green",
    "color_teal",
    "color_blue",
    "color_purple",
    "color_pink",
  ];
  const SEASONAL_THEME_KEYS = ["winter_2027", "doomsday_2026"];
  const THEME_KEYS = [
    "default_dark",
    ...SEASONAL_THEME_KEYS,
    "arctic",
    "linen",
    "marble",
    "forest",
    "sage_luxe",
    "midnight_obsidian",
    "golden_noir",
    "black_gold_leaf",
    "jade_luxe",
    "comic_fire",
    "forged_carbon",
    "maftun",
    "scarlet_portrait",
    "crimson_crown_2d",
    "pony_magic",
    "cumulus",
    "intaglio",
    "street_lens",
    "vice_city",
    "serpent_noir",
    "carbon_graphite",
    "medusa_ink",
    "jade_cat",
    "polar_atlas",
    "pearl_leopard",
    "halftone_sky",
    "beyond_wall",
    "rose_ink",
    "prism_nova",
    "sky_etching",
    "ruby_carpet",
    "street_swing",
    "manga_rush",
    "cherry_pop",
    "chess_fairytale",
    "arcadia_painted",
    "ocean_2d",
    "aurora_codex",
    "codex_da_vinci",
    "nebula_glass",
    "galaxy",
    "volt_sport",
    "minion_yellow",
    "casino_royale",
    "soviet_carpet",
    "vintage_mickey",
    "looney_tunes",
    "rick_morty_portal",
    "gravity_falls",
    "venom_symbiote",
    "snow_leopard",
    "shinobi_path",
    "shinobi_way",
    "samarkand_heritage",
    "uzbekistan_35",
    "uzbekistan_2d",
    "turtle_power",
    "egypt_nile",
    "kawaii_kitty",
    "sakura_blossom",
    "starry_night",
    "velours",
    "graffiti",
    "graffiti_neon",
    "heritage_crest",
    "ivory_tennis",
    "grand_slam_clay",
    "racing_green",
    "polo_navy",
    "alpine_ski",
    "boxing_legend",
    "basketball_court",
    "football_pitch",
    "olympic_gold",
    "anime_blush",
    "cheetah_spots",
    "serpent_scale",
    ...COLOR_THEME_KEYS,
  ];
  const AVATAR_FRAME_KEYS = [
    "none",
    "golden_viper",
    "chrome_ring",
    "neon_spray",
    "sticker_bubble",
    "chain_link",
    "pixel_glow",
    "starburst",
    "drip_outline",
    "tape_collage",
    "orbit_dots",
    "laurel_wreath",
    "trophy_gold",
    "tennis_lines",
    "racing_stripes",
    "varsity_patch",
    "boxing_rope",
    "basketball_arc",
    "football_stitch",
    "stopwatch_ring",
    "medal_ribbon",
  "dragon_orbit",
  ];
  const EMOJI_BACKGROUND_PACK_KEYS = [
    "none",
    "ghosts",
    "stars",
    "lightning",
    "crowns",
    "webs",
    "hearts",
  ];
  const PET_TYPE_KEYS = ["kitten", "puppy", "snake"];
  const PET_TYPE_LABELS = {
    kitten: "Коала",
    puppy: "Котик",
    snake: "Леопард",
  };
  const PET_ASSET_URLS = {
    kitten: "/assets/pets/pet1.png",
    puppy: "/assets/pets/pet2.png",
    snake: "/assets/pets/pet3.png",
  };
  const PET_RENDER_PRIORITY = {
    kitten: 0,
    puppy: 1,
    snake: 2,
  };

  function hexToRgb(value) {
    const raw = String(value || "").trim();
    const match = /^#?([0-9a-f]{6})$/i.exec(raw);
    if (!match) return null;
    const normalized = match[1];
    return {
      r: Number.parseInt(normalized.slice(0, 2), 16),
      g: Number.parseInt(normalized.slice(2, 4), 16),
      b: Number.parseInt(normalized.slice(4, 6), 16),
    };
  }

  function rgba(value, alpha) {
    const rgb = hexToRgb(value);
    if (!rgb) return value;
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
  }

  function createMonochromeTheme({
    surfaceBg,
    base,
    deep,
    accent,
    text,
    role,
    muted,
    buttonText,
    buttonSecondaryText,
    badgeText,
    border,
    fontFamily = "'Manrope', 'Avenir Next', 'Segoe UI', sans-serif",
    nameFontWeight = "700",
    roleLetterSpacing = "0.12em",
    radius = "24px",
    isLight = false,
  }) {
    return {
      cardBg: `linear-gradient(165deg, ${deep} 0%, ${base} 54%, ${surfaceBg} 100%)`,
      cardBgOverlay: "monochrome_flow",
      surfaceBg: rgba(surfaceBg, isLight ? 0.88 : 0.74),
      cardBorder: `1px solid ${border}`,
      surfaceBorder: `1px solid ${rgba(accent, isLight ? 0.26 : 0.24)}`,
      dividerColor: rgba(accent, isLight ? 0.24 : 0.2),
      nameColor: text,
      roleColor: role,
      mutedColor: muted,
      accentColor: accent,
      emailColor: text,
      buttonPrimaryBg: `linear-gradient(135deg, ${accent}, ${base})`,
      buttonPrimaryText: buttonText,
      buttonPrimaryBorder: rgba(accent, 0.78),
      buttonSecondaryBg: isLight ? rgba("#ffffff", 0.44) : rgba(deep, 0.34),
      buttonSecondaryText: buttonSecondaryText || text,
      buttonSecondaryBorder: rgba(accent, isLight ? 0.36 : 0.28),
      badgeText,
      badgeBg: isLight ? rgba("#ffffff", 0.22) : rgba("#000000", 0.16),
      badgeBorder: `1px solid ${rgba(accent, isLight ? 0.3 : 0.24)}`,
      topLineGradient: `linear-gradient(90deg, transparent, ${rgba(accent, 0.7)}, transparent)`,
      avatarBg: `linear-gradient(135deg, ${base}, ${surfaceBg})`,
      avatarText: text,
      avatarBorder: `2px solid ${rgba(accent, isLight ? 0.42 : 0.28)}`,
      cardBorderRadius: radius,
      fontFamily,
      nameFontStyle: "normal",
      nameFontWeight,
      roleLetterSpacing,
      scoreLabelColor: role,
      scoreValueColor: text,
      scoreBarFill: accent,
      scoreBarTrack: rgba(base, isLight ? 0.18 : 0.4),
      scorePercentileColor: muted,
      cardShadow: isLight
        ? `0 18px 42px ${rgba(base, 0.16)}`
        : `0 18px 46px ${rgba(deep, 0.52)}`,
      buttonShineGradient: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${rgba(text, 0.14)} 45%, ${rgba(
        text,
        0.24,
      )} 50%, ${rgba(text, 0.14)} 55%, rgba(255,255,255,0) 100%)`,
    };
  }

  function createGraffitiTheme() {
    return {
      cardBg: "linear-gradient(165deg, #12111d 0%, #19142a 48%, #0f1220 100%)",
      cardBgOverlay: "graffiti_chaos",
      surfaceBg: "rgba(15, 18, 31, 0.82)",
      cardBorder: "1px solid rgba(94, 247, 255, 0.28)",
      surfaceBorder: "1px solid rgba(242, 132, 255, 0.22)",
      dividerColor: "rgba(139, 255, 94, 0.24)",
      nameColor: "#f7fbff",
      roleColor: "#86f7ff",
      mutedColor: "#f284ff",
      accentColor: "#9bff62",
      emailColor: "#dffcff",
      buttonPrimaryBg: "linear-gradient(135deg, #5ef7ff 0%, #f54fff 52%, #b5ff5e 100%)",
      buttonPrimaryText: "#11131a",
      buttonPrimaryBorder: "rgba(94, 247, 255, 0.54)",
      buttonSecondaryBg: "rgba(16, 20, 32, 0.54)",
      buttonSecondaryText: "#f5fbff",
      buttonSecondaryBorder: "rgba(242, 132, 255, 0.34)",
      badgeText: "#f8a7ff",
      badgeBg: "rgba(30, 18, 45, 0.52)",
      badgeBorder: "1px solid rgba(242, 132, 255, 0.34)",
      topLineGradient: "linear-gradient(90deg, rgba(94,247,255,0), rgba(94,247,255,0.92), rgba(181,255,94,0.9), rgba(245,79,255,0))",
      avatarBg: "linear-gradient(135deg, #19142a, #10131f)",
      avatarText: "#f7fbff",
      avatarBorder: "2px solid rgba(94, 247, 255, 0.26)",
      cardBorderRadius: "26px",
      fontFamily: "'Trebuchet MS', 'Arial Black', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "0.16em",
      scoreLabelColor: "#86f7ff",
      scoreValueColor: "#f7fbff",
      scoreBarFill: "#9bff62",
      scoreBarTrack: "rgba(94, 247, 255, 0.18)",
      scorePercentileColor: "#f284ff",
      cardShadow: "0 22px 56px rgba(4, 8, 18, 0.7)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.18) 45%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0.18) 55%, rgba(255,255,255,0) 100%)",
    };
  }

  const THEME_CONFIG = {
    default_dark: {
      cardBg: "#ffffff",
      cardBgOverlay: "none",
      surfaceBg: "#f5f5f5",
      cardBorder: "1px solid #d8d8d8",
      surfaceBorder: "1px solid #e5e5e5",
      dividerColor: "#e6e6e6",
      nameColor: "#242424",
      roleColor: "#737373",
      mutedColor: "#a0a0a0",
      accentColor: "#202020",
      emailColor: "#4b5563",
      buttonPrimaryBg: "#151515",
      buttonPrimaryText: "#ffffff",
      buttonPrimaryBorder: "#151515",
      buttonSecondaryBg: "#151515",
      buttonSecondaryText: "#ffffff",
      buttonSecondaryBorder: "#151515",
      badgeText: "#5f6368",
      badgeBg: "#fafafa",
      badgeBorder: "#d6d6d6",
      topLineGradient: "none",
      avatarBg: "#ededed",
      avatarText: "#4a4a4a",
      avatarBorder: "1px solid #ececec",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "400",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#737373",
      scoreValueColor: "#111111",
      scoreBarFill: "#171717",
      scoreBarTrack: "#e5e5e5",
      scorePercentileColor: "#737373",
      cardShadow: "0 1px 2px rgba(17, 17, 17, 0.08)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.2) 45%, rgba(255,255,255,0.42) 50%, rgba(255,255,255,0.2) 55%, rgba(255,255,255,0) 100%)",
    },
    winter_2027: {
      cardBg: "linear-gradient(140deg, rgba(142,29,42,.97), rgba(102,18,30,.96))",
      cardBgOverlay: "none",
      surfaceBg: "rgba(255,246,237,.10)",
      cardBorder: "1px solid rgba(252,188,178,.36)",
      surfaceBorder: "1px solid rgba(252,188,178,.27)",
      dividerColor: "rgba(252,188,178,.18)",
      nameColor: "#fff6ed",
      roleColor: "#ffdbd3",
      mutedColor: "#ffdbd3",
      accentColor: "#fff6ed",
      emailColor: "#fff6ed",
      buttonPrimaryBg: "#ffeee2",
      buttonPrimaryText: "#651019",
      buttonPrimaryBorder: "#ffeee2",
      buttonSecondaryBg: "rgba(255,246,237,.10)",
      buttonSecondaryText: "#fff6ed",
      buttonSecondaryBorder: "rgba(252,188,178,.27)",
      badgeText: "#fff6ed",
      badgeBg: "rgba(255,246,237,.11)",
      badgeBorder: "0",
      topLineGradient: "none",
      avatarBg: "#971d28",
      avatarText: "#fff6ed",
      avatarBorder: "1px solid #fff0e5",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "400",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#ffdbd3",
      scoreValueColor: "#fff6ed",
      scoreBarFill: "#ffeee2",
      scoreBarTrack: "rgba(255,246,237,.15)",
      scorePercentileColor: "#ffdbd3",
      cardShadow: "0 14px 36px rgba(64,9,21,.35)",
      buttonShineGradient: "none",
    },
    doomsday_2026: {
      cardBg: "linear-gradient(165deg, #306333, #1a5029 35%, #103c1e 78%, #0e321b)",
      cardBgOverlay: "doomsday_2026",
      surfaceBg: "#275f33",
      cardBorder: "2px solid #0a2512",
      surfaceBorder: "1px solid #63995b",
      dividerColor: "#57814a",
      nameColor: "#fff5ce",
      roleColor: "#c6e4b3",
      mutedColor: "#c3dbb4",
      accentColor: "#d6ef94",
      emailColor: "#d6ef94",
      buttonPrimaryBg: "#c7e984",
      buttonPrimaryText: "#102d12",
      buttonPrimaryBorder: "#0b2511",
      buttonSecondaryBg: "#286332",
      buttonSecondaryText: "#f5ffdf",
      buttonSecondaryBorder: "#71a85d",
      badgeText: "#382b16",
      badgeBg: "#ffdf92",
      badgeBorder: "1.5px solid #0c3115",
      badgeBorderRadius: "7px",
      topLineGradient: "none",
      avatarBg: "#275529",
      avatarText: "#fff0b8",
      avatarBorder: "2px solid #0b2914",
      cardBorderRadius: "22px",
      buttonBorderRadius: "12px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      nameFontSize: "32px",
      roleFontSize: "13px",
      roleLetterSpacing: ".02em",
      scoreLabelColor: "#c6e4b3",
      scoreValueColor: "#fff5ce",
      scoreBarFill: "#c7e984",
      scoreBarTrack: "#376938",
      scorePercentileColor: "#c6e4b3",
      cardShadow: "0 4px 0 #0a2512, 0 22px 56px rgba(3,21,8,.45), inset 0 0 0 1px #96b56688",
      buttonShineGradient: "none",
    },
    pony_magic: {
      cardBg: "#fff9f8",
      cardBgOverlay: "none",
      surfaceBg: "#fff0f6",
      cardBorder: "2px solid #422641",
      surfaceBorder: "1px solid #dcaece",
      dividerColor: "#6e345d36",
      nameColor: "#37203e",
      roleColor: "#763663",
      mutedColor: "#674961",
      accentColor: "#77365f",
      emailColor: "#674086",
      buttonPrimaryBg: "#ffa7d1",
      buttonPrimaryText: "#37203e",
      buttonPrimaryBorder: "#422641",
      buttonSecondaryBg: "#fff9f8",
      buttonSecondaryText: "#37203e",
      buttonSecondaryBorder: "#553357",
      buttonBorderRadius: "999px",
      badgeText: "#37203e",
      badgeBg: "#fff0f6",
      badgeBorder: "1px solid #cf9bc1",
      topLineGradient: "none",
      avatarBg: "#e5c6fc",
      avatarText: "#442356",
      avatarBorder: "3px solid #fff9f8",
      cardBorderRadius: "24px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "800",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#674961",
      scoreValueColor: "#37203e",
      scoreBarFill: "#77365f",
      scoreBarTrack: "#f3d9ed",
      scorePercentileColor: "#763663",
      cardShadow: "0 4px 0 #422641, 0 14px 40px #4f26542e",
      buttonShineGradient: "none",
    },
    cumulus: {
      cardBg: "#fbf6e9",
      cardBgOverlay: "none",
      surfaceBg: "#f4eedc",
      cardBorder: "1px solid #e9e4cf",
      surfaceBorder: "1px solid #bfcbba",
      dividerColor: "#33566b40",
      nameColor: "#153b53",
      roleColor: "#44572f",
      mutedColor: "#485c61",
      accentColor: "#204e71",
      emailColor: "#1c5071",
      buttonPrimaryBg: "#40542b",
      buttonPrimaryText: "#fbf6e9",
      buttonPrimaryBorder: "#40542b",
      buttonSecondaryBg: "#fbf6e9",
      buttonSecondaryText: "#204e71",
      buttonSecondaryBorder: "#345d71",
      buttonBorderRadius: "999px",
      badgeText: "#153b53",
      badgeBg: "#f4eedc",
      badgeBorder: "1px solid #becbb4",
      topLineGradient: "none",
      avatarBg: "#235779",
      avatarText: "#fbf6e9",
      avatarBorder: "3px solid #fbf6e9",
      cardBorderRadius: "22px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "700",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#485c61",
      scoreValueColor: "#153b53",
      scoreBarFill: "#204e71",
      scoreBarTrack: "#d7dfce",
      scorePercentileColor: "#44572f",
      cardShadow: "0 14px 46px #0d253b47",
      buttonShineGradient: "none",
    },
    intaglio: {
      cardBg: "#faf8f1",
      cardBgOverlay: "none",
      surfaceBg: "#f5f2e9",
      cardBorder: "1px solid #24241e",
      surfaceBorder: "1px solid #a9a495",
      dividerColor: "#22201542",
      nameColor: "#151513",
      roleColor: "#35342e",
      mutedColor: "#504e47",
      accentColor: "#181816",
      emailColor: "#24241e",
      buttonPrimaryBg: "#171715",
      buttonPrimaryText: "#faf8f1",
      buttonPrimaryBorder: "#151513",
      buttonSecondaryBg: "#faf8f1",
      buttonSecondaryText: "#171715",
      buttonSecondaryBorder: "#393832",
      buttonBorderRadius: "10px",
      badgeText: "#171715",
      badgeBg: "#f5f2e9",
      badgeBorder: "1px solid #928e81",
      topLineGradient: "none",
      avatarBg: "#171715",
      avatarText: "#faf8f1",
      avatarBorder: "3px solid #faf8f1",
      cardBorderRadius: "16px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "700",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#504e47",
      scoreValueColor: "#151513",
      scoreBarFill: "#181816",
      scoreBarTrack: "#d7d4ca",
      scorePercentileColor: "#35342e",
      cardShadow: "0 14px 46px #2a211226",
      buttonShineGradient: "none",
    },
    street_lens: {
      cardBg: "#080d0c",
      cardBgOverlay: "none",
      surfaceBg: "#111d1e",
      cardBorder: "1px solid #cc8531",
      surfaceBorder: "1px solid #546456",
      dividerColor: "#ead09545",
      nameColor: "#fff0ce",
      roleColor: "#8cdbec",
      mutedColor: "#d3c6ac",
      accentColor: "#ffb249",
      emailColor: "#92d8e4",
      buttonPrimaryBg: "linear-gradient(105deg, #ff980e, #ffb537 62%, #ffd06b)",
      buttonPrimaryText: "#100e08",
      buttonPrimaryBorder: "#ffcd69",
      buttonSecondaryBg: "#0b1c21",
      buttonSecondaryText: "#a3e0ed",
      buttonSecondaryBorder: "#43869d",
      buttonBorderRadius: "12px",
      badgeText: "#d8e77e",
      badgeBg: "#19210e",
      badgeBorder: "1px solid #83943c",
      topLineGradient: "none",
      avatarBg: "linear-gradient(155deg, #135473, #080d0c)",
      avatarText: "#fff0ce",
      avatarBorder: "3px solid #060b08",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "800",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#d3c6ac",
      scoreValueColor: "#fff0ce",
      scoreBarFill: "#ffb249",
      scoreBarTrack: "#34433b",
      scorePercentileColor: "#8cdbec",
      cardShadow: "0 14px 46px #01040294",
      buttonShineGradient: "none",
    },
    vice_city: {
      cardBg: "#10091c",
      cardBgOverlay: "none",
      surfaceBg: "#221432",
      cardBorder: "1px solid #fc70bb",
      surfaceBorder: "1px solid #925889",
      dividerColor: "#d695cf47",
      nameColor: "#fff7e9",
      roleColor: "#65edff",
      mutedColor: "#e0cde6",
      accentColor: "#ff85cb",
      emailColor: "#6eecff",
      buttonPrimaryBg: "linear-gradient(105deg, #ff6aba, #ffa2d2 62%, #ff8fae)",
      buttonPrimaryText: "#15071c",
      buttonPrimaryBorder: "#ffb9dd",
      buttonSecondaryBg: "#180e29",
      buttonSecondaryText: "#91f6ff",
      buttonSecondaryBorder: "#68d4e5",
      buttonBorderRadius: "12px",
      badgeText: "#9af6ff",
      badgeBg: "#211536",
      badgeBorder: "1px solid #559ead",
      topLineGradient: "none",
      avatarBg: "linear-gradient(155deg, #25164a, #10091c)",
      avatarText: "#fff7e9",
      avatarBorder: "3px solid #0a0410",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "800",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#e0cde6",
      scoreValueColor: "#fff7e9",
      scoreBarFill: "#ff85cb",
      scoreBarTrack: "#40264c",
      scorePercentileColor: "#65edff",
      cardShadow: "0 14px 46px #06021099",
      buttonShineGradient: "none",
    },
    serpent_noir: {
      cardBg: "#000000",
      cardBgOverlay: "none",
      surfaceBg: "#0b0b0b",
      cardBorder: "1px solid #a27337",
      surfaceBorder: "1px solid #674826",
      dividerColor: "#dbad5f54",
      nameColor: "#fff8e8",
      roleColor: "#ffda8f",
      mutedColor: "#d3c5af",
      accentColor: "#ffda8f",
      emailColor: "#ffe3ac",
      buttonPrimaryBg: "linear-gradient(112deg, #c88c38, #ffe4a0 22%, #fff0c5 35%, #dba450 67%, #ffe2a0 89%, #d5a555)",
      buttonPrimaryText: "#100900",
      buttonPrimaryBorder: "#ffe1a1",
      buttonSecondaryBg: "#000000",
      buttonSecondaryText: "#ffe1a1",
      buttonSecondaryBorder: "#966a32",
      buttonBorderRadius: "12px",
      badgeText: "#ffe1a1",
      badgeBg: "#000000",
      badgeBorder: "1px solid #926729",
      topLineGradient: "none",
      avatarBg: "#000000",
      avatarText: "#ffe4a5",
      avatarBorder: "1px solid #bc914c",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "760",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#d3c5af",
      scoreValueColor: "#fff8e8",
      scoreBarFill: "#ffda8f",
      scoreBarTrack: "#3c2b17",
      scorePercentileColor: "#ffda8f",
      cardShadow: "0 12px 46px #0009",
      buttonShineGradient: "none",
    },
    carbon_graphite: {
      cardBg: "#101112",
      cardBgOverlay: "none",
      surfaceBg: "#202123",
      cardBorder: "1px solid #929496",
      surfaceBorder: "1px solid #535658",
      dividerColor: "#bfc4ca40",
      nameColor: "#f7f7f7",
      roleColor: "#d5d7da",
      mutedColor: "#c6c8ca",
      accentColor: "#eceeef",
      emailColor: "#dadde1",
      buttonPrimaryBg: "linear-gradient(109deg, #bfc2c6, #f5f6f7 38%, #c6c9cd 77%, #e3e4e5)",
      buttonPrimaryText: "#101112",
      buttonPrimaryBorder: "#f0f1f2",
      buttonSecondaryBg: "#18191bef",
      buttonSecondaryText: "#f7f7f7",
      buttonSecondaryBorder: "#7a7e82",
      buttonBorderRadius: "12px",
      badgeText: "#e9eaeb",
      badgeBg: "#202123",
      badgeBorder: "1px solid #65686a",
      topLineGradient: "none",
      avatarBg: "linear-gradient(145deg,#393b3d,#101112 72%)",
      avatarText: "#ffffff",
      avatarBorder: "2px solid #101112",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontWeight: "760",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#c6c8ca",
      scoreValueColor: "#ffffff",
      scoreBarFill: "#e5e7ec",
      scoreBarTrack: "#35373a",
      scorePercentileColor: "#d5d7da",
      cardShadow: "0 20px 68px #000b, 0 2px 8px #0008",
      buttonShineGradient: "none",
    },
    medusa_ink: {
      cardBg: "#090b07",
      cardBgOverlay: "none",
      surfaceBg: "#12180b",
      cardBorder: "1px solid #a7e921",
      surfaceBorder: "1px solid #728945",
      dividerColor: "#83a54c69",
      nameColor: "#f1f8da",
      roleColor: "#b5f533",
      mutedColor: "#d2dcba",
      accentColor: "#b5f533",
      emailColor: "#f1f8da",
      buttonPrimaryBg: "#b5f533",
      buttonPrimaryText: "#0b0e05",
      buttonPrimaryBorder: "#befb4c",
      buttonSecondaryBg: "#0a1006",
      buttonSecondaryText: "#f1f8da",
      buttonSecondaryBorder: "#b5f533",
      buttonBorderRadius: "7px",
      badgeText: "#141d0b",
      badgeBg: "#b5f533",
      badgeBorder: "1px solid #f1f8da",
      topLineGradient: "none",
      avatarBg: "#141d0b",
      avatarText: "#f1f8da",
      avatarBorder: "2px solid #b5f533",
      cardBorderRadius: "16px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "900",
      roleLetterSpacing: ".025em",
      scoreLabelColor: "#d2dcba",
      scoreValueColor: "#f1f8da",
      scoreBarFill: "#b5f533",
      scoreBarTrack: "#364321",
      scorePercentileColor: "#d2dcba",
      cardShadow: "0 0 0 4px #050604, 0 18px 58px #000c",
      buttonShineGradient: "none",
    },
    jade_cat: {
      cardBg: "#053c34",
      cardBgOverlay: "none",
      surfaceBg: "#063b32",
      cardBorder: "1px solid #83b997",
      surfaceBorder: "1px solid #8cc7a491",
      dividerColor: "#a1d8ae54",
      nameColor: "#fff4cf",
      roleColor: "#e2f292",
      mutedColor: "#b9e6c8",
      accentColor: "#e2f292",
      emailColor: "#fff4cf",
      buttonPrimaryBg: "#fff0bb",
      buttonPrimaryText: "#07372b",
      buttonPrimaryBorder: "#fff6d9",
      buttonSecondaryBg: "#07342d",
      buttonSecondaryText: "#fff4cf",
      buttonSecondaryBorder: "#86c8a9",
      buttonBorderRadius: "24px",
      badgeText: "#062a26",
      badgeBg: "#e2f292",
      badgeBorder: "1px solid #fff4cf",
      topLineGradient: "none",
      avatarBg: "#062a26",
      avatarText: "#fff4cf",
      avatarBorder: "2px solid #fff2bb",
      cardBorderRadius: "25px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "600",
      roleLetterSpacing: ".025em",
      scoreLabelColor: "#b9e6c8",
      scoreValueColor: "#fff4cf",
      scoreBarFill: "#e2f292",
      scoreBarTrack: "#24604a",
      scorePercentileColor: "#b9e6c8",
      cardShadow: "0 3px 8px #001e1c52, 0 18px 64px #0016138c",
      buttonShineGradient: "none",
    },
    polar_atlas: {
      cardBg: "#faefd3",
      cardBgOverlay: "none",
      surfaceBg: "#f8ebc9",
      cardBorder: "1px solid #493a27",
      surfaceBorder: "1px solid #806d4c",
      dividerColor: "#66533863",
      nameColor: "#29251a",
      roleColor: "#902d19",
      mutedColor: "#55472e",
      accentColor: "#902d19",
      emailColor: "#293c2e",
      buttonPrimaryBg: "#293c2e",
      buttonPrimaryText: "#fff4d7",
      buttonPrimaryBorder: "#192b1c",
      buttonSecondaryBg: "#fff4d7",
      buttonSecondaryText: "#293c2e",
      buttonSecondaryBorder: "#334633",
      buttonBorderRadius: "7px",
      badgeText: "#fff4d7",
      badgeBg: "#942f20",
      badgeBorder: "1px solid #752b15",
      topLineGradient: "none",
      avatarBg: "#293c2e",
      avatarText: "#fff4d7",
      avatarBorder: "2px solid #312c1e",
      cardBorderRadius: "15px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: ".035em",
      scoreLabelColor: "#55472e",
      scoreValueColor: "#29251a",
      scoreBarFill: "#902d19",
      scoreBarTrack: "#decaa1",
      scorePercentileColor: "#55472e",
      cardShadow: "0 0 0 3px #faefd3, 0 0 0 4px #433922, 0 14px 40px #2b211a66",
      buttonShineGradient: "none",
    },
    pearl_leopard: {
      cardBg: "#700919",
      cardBgOverlay: "none",
      surfaceBg: "#5f0714",
      cardBorder: "1px solid #deb07a",
      surfaceBorder: "1px solid #e8bd887a",
      dividerColor: "#f3cc974a",
      nameColor: "#fff5d8",
      roleColor: "#ffdfa0",
      mutedColor: "#f5d6ad",
      accentColor: "#ffe4aa",
      emailColor: "#fff1cf",
      buttonPrimaryBg: "linear-gradient(110deg,#ebbd79,#fff2cc 48%,#f2c982)",
      buttonPrimaryText: "#4d0813",
      buttonPrimaryBorder: "#ffe8b3",
      buttonSecondaryBg: "#500714",
      buttonSecondaryText: "#fff2ce",
      buttonSecondaryBorder: "#dbac72",
      buttonBorderRadius: "24px",
      badgeText: "#4d0813",
      badgeBg: "#ffe4aa",
      badgeBorder: "1px solid #fff1cf",
      topLineGradient: "none",
      avatarBg: "#490c15",
      avatarText: "#fff5d8",
      avatarBorder: "2px solid #ffdf9b",
      cardBorderRadius: "22px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: ".025em",
      scoreLabelColor: "#f5d6ad",
      scoreValueColor: "#fff5d8",
      scoreBarFill: "#f3cc81",
      scoreBarTrack: "#852632",
      scorePercentileColor: "#f5d6ad",
      cardShadow: "0 0 0 3px #490711, 0 0 0 4px #eebd7966, 0 16px 54px #29010791",
      buttonShineGradient: "none",
    },
    halftone_sky: {
      cardBg: "#060606",
      cardBgOverlay: "none",
      surfaceBg: "#101010",
      cardBorder: "1px solid #d4d4d4",
      surfaceBorder: "1px solid #727272",
      dividerColor: "#ffffff3d",
      nameColor: "#fff",
      roleColor: "#ddd",
      mutedColor: "#ccc",
      accentColor: "#fff",
      emailColor: "#f6f6f6",
      buttonPrimaryBg: "#fff",
      buttonPrimaryText: "#060606",
      buttonPrimaryBorder: "#fff",
      buttonSecondaryBg: "#101010",
      buttonSecondaryText: "#fff",
      buttonSecondaryBorder: "#a2a2a2",
      buttonBorderRadius: "24px",
      badgeText: "#060606",
      badgeBg: "#fff",
      badgeBorder: "1px solid #060606",
      topLineGradient: "none",
      avatarBg: "#111",
      avatarText: "#fff",
      avatarBorder: "2px solid #fff",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: ".025em",
      scoreLabelColor: "#ccc",
      scoreValueColor: "#fff",
      scoreBarFill: "#fff",
      scoreBarTrack: "#414141",
      scorePercentileColor: "#ddd",
      cardShadow: "0 0 0 3px #060606, 0 16px 44px #0009",
      buttonShineGradient: "none",
    },
    beyond_wall: {
      cardBg: "#f3dfbc",
      cardBgOverlay: "none",
      surfaceBg: "#f7e5c2",
      cardBorder: "1px solid #4d3825",
      surfaceBorder: "1px solid #775c3e",
      dividerColor: "#5b422b66",
      nameColor: "#2c2118",
      roleColor: "#494b2f",
      mutedColor: "#59412e",
      accentColor: "#40452d",
      emailColor: "#49321f",
      buttonPrimaryBg: "#36402e",
      buttonPrimaryText: "#fff1ce",
      buttonPrimaryBorder: "#282719",
      buttonSecondaryBg: "#f5e2bd",
      buttonSecondaryText: "#2c2118",
      buttonSecondaryBorder: "#503822",
      buttonBorderRadius: "7px",
      badgeText: "#fff1ce",
      badgeBg: "#343b2a",
      badgeBorder: "1px solid #332617",
      topLineGradient: "none",
      avatarBg: "#343b2a",
      avatarText: "#fff1ce",
      avatarBorder: "2px solid #302214",
      cardBorderRadius: "12px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "750",
      roleLetterSpacing: ".02em",
      scoreLabelColor: "#59412e",
      scoreValueColor: "#2c2118",
      scoreBarFill: "#40452d",
      scoreBarTrack: "#d6b98e",
      scorePercentileColor: "#494b2f",
      cardShadow: "0 0 0 3px #f2d8aa, 0 0 0 4px #44311e, 0 14px 42px #25170d63",
      buttonShineGradient: "none",
    },
    rose_ink: {
      cardBg: "#fff0dc",
      cardBgOverlay: "none",
      surfaceBg: "#fff2de",
      cardBorder: "1px solid #30272a",
      surfaceBorder: "1px solid #513539",
      dividerColor: "#70404755",
      nameColor: "#251f21",
      roleColor: "#8f2636",
      mutedColor: "#60484a",
      accentColor: "#932837",
      emailColor: "#80253a",
      buttonPrimaryBg: "#a3333e",
      buttonPrimaryText: "#fff6e6",
      buttonPrimaryBorder: "#30272a",
      buttonSecondaryBg: "#fff2de",
      buttonSecondaryText: "#251f21",
      buttonSecondaryBorder: "#30272a",
      buttonBorderRadius: "6px",
      badgeText: "#fff1db",
      badgeBg: "#322a2e",
      badgeBorder: "1px solid #241d20",
      topLineGradient: "none",
      avatarBg: "#322a2e",
      avatarText: "#ffd4bf",
      avatarBorder: "2px solid #251f21",
      cardBorderRadius: "9px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "850",
      roleLetterSpacing: ".02em",
      scoreLabelColor: "#60484a",
      scoreValueColor: "#251f21",
      scoreBarFill: "#a3333e",
      scoreBarTrack: "#e6c4b6",
      scorePercentileColor: "#80253a",
      cardShadow: "0 0 0 1px #30272a, 4px 5px 0 #30272a, 0 12px 40px #341c2433",
      buttonShineGradient: "none",
    },
    prism_nova: {
      cardBg: "#10111c",
      cardBgOverlay: "none",
      surfaceBg: "#202036",
      cardBorder: "1px solid #e3c0d385",
      surfaceBorder: "1px solid #c3c7ee54",
      dividerColor: "#c0b9dc40",
      nameColor: "#fff7e9",
      roleColor: "#ffd9a0",
      mutedColor: "#cecbe6",
      accentColor: "#ffe1ac",
      emailColor: "#afdcff",
      buttonPrimaryBg: "linear-gradient(110deg, #ffc686, #fff1cd 48%, #ffb7c7)",
      buttonPrimaryText: "#241629",
      buttonPrimaryBorder: "#fff1c7",
      buttonSecondaryBg: "#23243c",
      buttonSecondaryText: "#fff8ed",
      buttonSecondaryBorder: "#9688ad",
      buttonBorderRadius: "14px",
      badgeText: "#201529",
      badgeBg: "#ffdfac",
      badgeBorder: "1px solid #fff0d9",
      topLineGradient: "none",
      avatarBg: "#191931",
      avatarText: "#fff2d6",
      avatarBorder: "2px solid #fff0cf",
      cardBorderRadius: "22px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#cecbe6",
      scoreValueColor: "#fff7e9",
      scoreBarFill: "#ffcc91",
      scoreBarTrack: "#373654",
      scorePercentileColor: "#cecbe6",
      cardShadow: "0 1px 0 #fbc59f45, 0 20px 76px #04030cbe, 0 0 36px #5449c124",
      buttonShineGradient: "none",
    },
    sky_etching: {
      cardBg: "#fff9e9",
      cardBgOverlay: "none",
      surfaceBg: "#f4f1e6",
      cardBorder: "1px solid #123d7e",
      surfaceBorder: "1px solid #214b8e66",
      dividerColor: "#19418049",
      nameColor: "#092f6a",
      roleColor: "#18498c",
      mutedColor: "#314e77",
      accentColor: "#164886",
      emailColor: "#103f84",
      buttonPrimaryBg: "#103f84",
      buttonPrimaryText: "#fff9e9",
      buttonPrimaryBorder: "#092e6b",
      buttonSecondaryBg: "#fff9e9",
      buttonSecondaryText: "#0b3270",
      buttonSecondaryBorder: "#164886",
      buttonBorderRadius: "12px",
      badgeText: "#fff9e9",
      badgeBg: "#0e3779",
      badgeBorder: "1px solid #fff9e9",
      topLineGradient: "none",
      avatarBg: "#123d7e",
      avatarText: "#fff9e9",
      avatarBorder: "2px solid #fff9e9",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#314e77",
      scoreValueColor: "#092f6a",
      scoreBarFill: "#164886",
      scoreBarTrack: "#b6c6d9",
      scorePercentileColor: "#314e77",
      cardShadow: "0 0 0 3px #fcf6e5, 0 0 0 4px #0b3778, 0 18px 50px #051f524f",
      buttonShineGradient: "none",
    },
    ruby_carpet: {
      cardBg: "#540b19",
      cardBgOverlay: "none",
      surfaceBg: "#731423",
      cardBorder: "1px solid #dbaf76",
      surfaceBorder: "1px solid #ce945c99",
      dividerColor: "#e9b87952",
      nameColor: "#fff5de",
      roleColor: "#ffdea8",
      mutedColor: "#f5dab6",
      accentColor: "#ffda92",
      emailColor: "#ffe5b6",
      buttonPrimaryBg: "linear-gradient(115deg,#f0cb8a,#fff0ca 48%,#f5d297)",
      buttonPrimaryText: "#540b19",
      buttonPrimaryBorder: "#ffecc7",
      buttonSecondaryBg: "#801526",
      buttonSecondaryText: "#fff3d5",
      buttonSecondaryBorder: "#dba66c",
      buttonBorderRadius: "14px",
      badgeText: "#53111b",
      badgeBg: "#ffdda1",
      badgeBorder: "1px solid #ffeece",
      topLineGradient: "none",
      avatarBg: "#490b17",
      avatarText: "#ffebc2",
      avatarBorder: "2px solid #ffe0a5",
      cardBorderRadius: "22px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#ffdfa2",
      scoreValueColor: "#fff5de",
      scoreBarFill: "#ffdc9c",
      scoreBarTrack: "#380612",
      scorePercentileColor: "#f5dab6",
      cardShadow: "0 0 0 3px #380711, 0 0 0 4px #dca972, 0 16px 50px #21020bd9",
      buttonShineGradient: "none",
    },
    street_swing: {
      cardBg: "#fff6e6",
      cardBgOverlay: "none",
      surfaceBg: "#ffe4cb",
      cardBorder: "1px solid #151228",
      surfaceBorder: "1px solid #151228",
      dividerColor: "#2513393b",
      nameColor: "#151228",
      roleColor: "#483244",
      mutedColor: "#503748",
      accentColor: "#2140a6",
      emailColor: "#192f8b",
      buttonPrimaryBg: "#2243ac",
      buttonPrimaryText: "#fff9ec",
      buttonPrimaryBorder: "#151228",
      buttonSecondaryBg: "#ffcc35",
      buttonSecondaryText: "#151228",
      buttonSecondaryBorder: "#151228",
      buttonBorderRadius: "14px",
      badgeText: "#fff6e6",
      badgeBg: "#151228",
      badgeBorder: "0",
      topLineGradient: "none",
      avatarBg: "#151228",
      avatarText: "#fff6e6",
      avatarBorder: "2px solid #151228",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "900",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#503748",
      scoreValueColor: "#151228",
      scoreBarFill: "#2140a6",
      scoreBarTrack: "#bad9fc",
      scorePercentileColor: "#503748",
      cardShadow: "0 0 0 1px #151228, 4px 5px 0 #151228, 0 18px 54px #28102547",
      buttonShineGradient: "none",
    },
    manga_rush: {
      cardBg: "#ffffff",
      cardBgOverlay: "none",
      surfaceBg: "#f4f4f4",
      cardBorder: "1px solid #090909",
      surfaceBorder: "1px solid #191919",
      dividerColor: "#09090940",
      nameColor: "#090909",
      roleColor: "#393939",
      mutedColor: "#454545",
      accentColor: "#000000",
      emailColor: "#090909",
      buttonPrimaryBg: "#090909",
      buttonPrimaryText: "#ffffff",
      buttonPrimaryBorder: "#090909",
      buttonSecondaryBg: "#ffffff",
      buttonSecondaryText: "#090909",
      buttonSecondaryBorder: "#090909",
      buttonBorderRadius: "5px",
      badgeText: "#ffffff",
      badgeBg: "#090909",
      badgeBorder: "0",
      topLineGradient: "none",
      avatarBg: "#090909",
      avatarText: "#ffffff",
      avatarBorder: "2px solid #090909",
      cardBorderRadius: "12px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "900",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#393939",
      scoreValueColor: "#090909",
      scoreBarFill: "#090909",
      scoreBarTrack: "#e4e4e4",
      scorePercentileColor: "#454545",
      cardShadow: "0 0 0 1px #090909, 4px 5px 0 #090909, 0 0 0 7px #fff, 0 8px 32px #0003",
      buttonShineGradient: "none",
    },
    cherry_pop: {
      cardBg: "#fff9dd",
      cardBgOverlay: "none",
      surfaceBg: "#d5f5d9",
      cardBorder: "1px solid #17132b",
      surfaceBorder: "1px solid #50425c",
      dividerColor: "#24133238",
      nameColor: "#17132b",
      roleColor: "#52415c",
      mutedColor: "#514157",
      accentColor: "#c90040",
      emailColor: "#a0083d",
      buttonPrimaryBg: "#cd003e",
      buttonPrimaryText: "#fff9dd",
      buttonPrimaryBorder: "#17132b",
      buttonSecondaryBg: "#91f2d6",
      buttonSecondaryText: "#17132b",
      buttonSecondaryBorder: "#17132b",
      badgeText: "#fff9dd",
      badgeBg: "#17132b",
      badgeBorder: "0",
      topLineGradient: "none",
      avatarBg: "#91f2d6",
      avatarText: "#17132b",
      avatarBorder: "2px solid #17132b",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#514157",
      scoreValueColor: "#17132b",
      scoreBarFill: "#c90040",
      scoreBarTrack: "#bcead3",
      scorePercentileColor: "#514157",
      cardShadow: "0 0 0 1px #17132b, 4px 5px 0 #17132b, 0 12px 36px #13102828",
      buttonShineGradient: "none",
    },
    chess_fairytale: {
      cardBg: "#fff8ed",
      cardBgOverlay: "none",
      surfaceBg: "#f1e1ca",
      cardBorder: "1px solid #b98d6bcc",
      surfaceBorder: "1px solid #dcc2a4",
      dividerColor: "#dcc2a4",
      nameColor: "#39281e",
      roleColor: "#705440",
      mutedColor: "#705440",
      accentColor: "#79533c",
      emailColor: "#705440",
      buttonPrimaryBg: "#79533c",
      buttonPrimaryText: "#fffcf5",
      buttonPrimaryBorder: "#54382a",
      buttonSecondaryBg: "#f1e1ca",
      buttonSecondaryText: "#39281e",
      buttonSecondaryBorder: "#dcc2a4",
      badgeText: "#705440",
      badgeBg: "#f1e1ca",
      badgeBorder: "0",
      topLineGradient: "none",
      avatarBg: "#f1e1ca",
      avatarText: "#39281e",
      avatarBorder: "2px solid #fff8ed",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "400",
      roleLetterSpacing: "normal",
      scoreLabelColor: "#705440",
      scoreValueColor: "#39281e",
      scoreBarFill: "#79533c",
      scoreBarTrack: "#dcc2a4",
      scorePercentileColor: "#705440",
      cardShadow: "0 13px 36px #54382a3d",
      buttonShineGradient: "none",
    },
    arctic: {
      cardBg: "linear-gradient(160deg, #f8fafc 0%, #eef2f7 100%)",
      cardBgOverlay: "none",
      surfaceBg: "#f0f5f9",
      cardBorder: "1px solid #dce4ed",
      surfaceBorder: "1px solid #dce4ed",
      dividerColor: "#dce4ed",
      nameColor: "#1a2a3a",
      roleColor: "#7a9db8",
      mutedColor: "#a0b8c8",
      accentColor: "#7a9db8",
      emailColor: "#4a6880",
      buttonPrimaryBg: "#1a2a3a",
      buttonPrimaryText: "#f0f6ff",
      buttonPrimaryBorder: "#1a2a3a",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#4a6880",
      buttonSecondaryBorder: "#c8d4de",
      badgeText: "#7a9db8",
      badgeBg: "transparent",
      badgeBorder: "transparent",
      topLineGradient: "linear-gradient(90deg, #b0c4d4, #7a9db8, #b0c4d4)",
      avatarBg: "linear-gradient(135deg, #e0eaf4, #c4d6e8)",
      avatarText: "#4a6880",
      avatarBorder: "2px solid #b0c4d4",
      cardBorderRadius: "24px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "300",
      roleLetterSpacing: "2px",
      scoreLabelColor: "#7a9db8",
      scoreValueColor: "#1a2a3a",
      scoreBarFill: "#1a2a3a",
      scoreBarTrack: "#dce4ed",
      scorePercentileColor: "#a0b8c8",
      cardShadow: "0 1px 2px rgba(17, 17, 17, 0.08)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.16) 45%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.16) 55%, rgba(255,255,255,0) 100%)",
    },
    linen: {
      cardBg: "linear-gradient(160deg, #faf8f4 0%, #f2ede6 100%)",
      cardBgOverlay: "none",
      surfaceBg: "#f5f0ea",
      cardBorder: "1px solid #e0d8ce",
      surfaceBorder: "1px solid #e0d4c8",
      dividerColor: "#d4c4b0",
      nameColor: "#3a2e24",
      roleColor: "#a08060",
      mutedColor: "#b0a090",
      accentColor: "#c8a882",
      emailColor: "#8a7060",
      buttonPrimaryBg: "#3a2e24",
      buttonPrimaryText: "#f2ede6",
      buttonPrimaryBorder: "#3a2e24",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#705342",
      buttonSecondaryBorder: "#d4c4b0",
      badgeText: "#b09070",
      badgeBg: "transparent",
      badgeBorder: "transparent",
      topLineGradient: "linear-gradient(90deg, transparent, #c8a882, transparent)",
      avatarBg: "linear-gradient(135deg, #ede8e0, #d8cfc4)",
      avatarText: "#7a6650",
      avatarBorder: "2px solid #c8bdb0",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "400",
      roleLetterSpacing: "2px",
      scoreLabelColor: "#b09070",
      scoreValueColor: "#3a2e24",
      scoreBarFill: "#c8a882",
      scoreBarTrack: "#e0d8ce",
      scorePercentileColor: "#b0a090",
      cardShadow: "0 1px 2px rgba(58, 46, 36, 0.08)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.12) 45%, rgba(255,255,255,0.24) 50%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0) 100%)",
    },
    marble: {
      cardBg: "#ffffff",
      cardBgOverlay: "marble_veins",
      surfaceBg: "#ffffff",
      cardBorder: "1px solid #ebebeb",
      surfaceBorder: "1px solid #ebebeb",
      dividerColor: "#ebebeb",
      nameColor: "#0a0a0a",
      roleColor: "#aaaaaa",
      mutedColor: "#cccccc",
      accentColor: "#0a0a0a",
      emailColor: "#999999",
      buttonPrimaryBg: "#0a0a0a",
      buttonPrimaryText: "#ffffff",
      buttonPrimaryBorder: "#0a0a0a",
      buttonSecondaryBg: "#ffffff",
      buttonSecondaryText: "#333333",
      buttonSecondaryBorder: "#ebebeb",
      badgeText: "#bbbbbb",
      badgeBg: "transparent",
      badgeBorder: "transparent",
      topLineGradient: "none",
      topLineSolid: "#0a0a0a",
      avatarBg: "linear-gradient(135deg, #f5f5f5, #e8e8e8)",
      avatarText: "#555555",
      avatarBorder: "2px solid #dddddd",
      cardBorderRadius: "0px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "3px",
      scoreLabelColor: "#aaaaaa",
      scoreValueColor: "#0a0a0a",
      scoreBarFill: "#0a0a0a",
      scoreBarTrack: "#ebebeb",
      scorePercentileColor: "#cccccc",
      cardShadow: "0 1px 2px rgba(10, 10, 10, 0.06)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.16) 45%, rgba(255,255,255,0.32) 50%, rgba(255,255,255,0.16) 55%, rgba(255,255,255,0) 100%)",
    },
    forest: {
      cardBg: "linear-gradient(170deg, #153c27 0%, #1f5335 56%, #112f20 100%)",
      cardBgOverlay: "forest_grain",
      surfaceBg: "#103320",
      cardBorder: "1px solid #2f6b47",
      surfaceBorder: "1px solid #285d3d",
      dividerColor: "#3b7c56",
      nameColor: "#e7dbbf",
      roleColor: "#e7dbbf",
      mutedColor: "#e7dbbf",
      accentColor: "#e7dbbf",
      emailColor: "#e7dbbf",
      buttonPrimaryBg: "linear-gradient(135deg, #18472d, #245f3d)",
      buttonPrimaryText: "#e7dbbf",
      buttonPrimaryBorder: "#3b7c56",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#e7dbbf",
      buttonSecondaryBorder: "#2f6b47",
      badgeText: "#e7dbbf",
      badgeBg: "transparent",
      badgeBorder: "transparent",
      topLineGradient: "linear-gradient(90deg, transparent, #e7dbbf55, transparent)",
      avatarBg: "linear-gradient(135deg, #18472d, #235b3a)",
      avatarText: "#e7dbbf",
      avatarBorder: "2px solid rgba(231, 219, 191, 0.24)",
      cardBorderRadius: "20px",
      fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "400",
      roleLetterSpacing: "2px",
      scoreLabelColor: "#e7dbbf",
      scoreValueColor: "#e7dbbf",
      scoreBarFill: "#e7dbbf",
      scoreBarTrack: "#2a6040",
      scorePercentileColor: "#e7dbbf",
      cardShadow: "0 1px 2px rgba(10, 28, 18, 0.6)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(231,219,191,0) 0%, rgba(231,219,191,0.11) 45%, rgba(231,219,191,0.18) 50%, rgba(231,219,191,0.11) 55%, rgba(231,219,191,0) 100%)",
    },
    sage_luxe: {
      cardBg: "linear-gradient(165deg, #f7faf7 0%, #edf2ee 54%, #e6ece7 100%)",
      cardBgOverlay: "sage_geometry",
      surfaceBg: "#f3f7f3",
      cardBorder: "1px solid #cfd8cf",
      surfaceBorder: "1px solid #d8e0d8",
      dividerColor: "#c9d3c9",
      nameColor: "#1f2a23",
      roleColor: "#667569",
      mutedColor: "#8a988d",
      accentColor: "#7f927f",
      emailColor: "#4f5e54",
      buttonPrimaryBg: "linear-gradient(135deg, #243129, #33443a)",
      buttonPrimaryText: "#f1f6f2",
      buttonPrimaryBorder: "#2e3e34",
      buttonSecondaryBg: "rgba(249, 252, 249, 0.72)",
      buttonSecondaryText: "#425245",
      buttonSecondaryBorder: "#c6d0c6",
      badgeText: "#5f6d62",
      badgeBg: "rgba(245, 250, 245, 0.85)",
      badgeBorder: "1px solid rgba(122, 140, 124, 0.28)",
      topLineGradient: "linear-gradient(90deg, transparent, #94a492, transparent)",
      avatarBg: "linear-gradient(135deg, #dce5dd, #c7d3c9)",
      avatarText: "#3f5143",
      avatarBorder: "2px solid rgba(109, 126, 110, 0.3)",
      cardBorderRadius: "24px",
      fontFamily: "'Manrope', 'Avenir Next', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "600",
      roleLetterSpacing: "1.2px",
      scoreLabelColor: "#627164",
      scoreValueColor: "#243228",
      scoreBarFill: "#758976",
      scoreBarTrack: "#d9e2d9",
      scorePercentileColor: "#7d8d80",
      cardShadow: "0 16px 40px rgba(58, 76, 63, 0.14)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(241,246,242,0) 0%, rgba(241,246,242,0.18) 45%, rgba(241,246,242,0.32) 50%, rgba(241,246,242,0.18) 55%, rgba(241,246,242,0) 100%)",
    },
    midnight_obsidian: {
      cardBg: "linear-gradient(160deg, #0c1118 0%, #111927 45%, #0a0f15 100%)",
      cardBgOverlay: "midnight_constellation",
      surfaceBg: "#101827",
      cardBorder: "1px solid #2b3547",
      surfaceBorder: "1px solid #273245",
      dividerColor: "#2f3b52",
      nameColor: "#d5e4ff",
      roleColor: "#8ea7cf",
      mutedColor: "#7084a5",
      accentColor: "#7fb3ff",
      emailColor: "#b8c8e6",
      buttonPrimaryBg: "linear-gradient(135deg, #1b2f4f, #284c78)",
      buttonPrimaryText: "#ecf3ff",
      buttonPrimaryBorder: "#3f5f8e",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#c2d6f7",
      buttonSecondaryBorder: "#3a5379",
      badgeText: "#9db6da",
      badgeBg: "rgba(45, 60, 90, 0.26)",
      badgeBorder: "1px solid rgba(141, 170, 213, 0.38)",
      topLineGradient: "linear-gradient(90deg, transparent, #6ea3f3, transparent)",
      avatarBg: "linear-gradient(135deg, #172238, #0f1829)",
      avatarText: "#d6e6ff",
      avatarBorder: "2px solid rgba(123, 157, 211, 0.34)",
      cardBorderRadius: "20px",
      fontFamily: "'Sora', 'Avenir Next', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "500",
      roleLetterSpacing: "1.5px",
      scoreLabelColor: "#8ea7cf",
      scoreValueColor: "#d7e7ff",
      scoreBarFill: "#7fb3ff",
      scoreBarTrack: "#273245",
      scorePercentileColor: "#7f97bc",
      cardShadow: "0 18px 42px rgba(3, 7, 13, 0.6)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(205,225,255,0) 0%, rgba(205,225,255,0.16) 45%, rgba(205,225,255,0.28) 50%, rgba(205,225,255,0.16) 55%, rgba(205,225,255,0) 100%)",
    },
    golden_noir: {
      cardBg: "linear-gradient(160deg, #0f121b 0%, #161b28 46%, #0d1018 100%)",
      cardBgOverlay: "noir_gold_dust",
      surfaceBg: "#121724",
      cardBorder: "1px solid #2e3444",
      surfaceBorder: "1px solid #30384a",
      dividerColor: "#394257",
      nameColor: "#d8c184",
      roleColor: "#bba56f",
      mutedColor: "#8b7c57",
      accentColor: "#c9ad6a",
      emailColor: "#cdb67f",
      buttonPrimaryBg: "linear-gradient(135deg, #b89d63, #d8c184)",
      buttonPrimaryText: "#11151f",
      buttonPrimaryBorder: "#cdb375",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#cdb67f",
      buttonSecondaryBorder: "#6e603f",
      badgeText: "#d6bf85",
      badgeBg: "rgba(36, 29, 16, 0.38)",
      badgeBorder: "1px solid rgba(201, 173, 106, 0.36)",
      topLineGradient: "linear-gradient(90deg, transparent, #c9ad6a, transparent)",
      avatarBg: "linear-gradient(135deg, #2a2f3e, #171b26)",
      avatarText: "#d9c184",
      avatarBorder: "2px solid rgba(201, 173, 106, 0.3)",
      cardBorderRadius: "20px",
      fontFamily: "'DM Serif Display', 'Cormorant Garamond', Georgia, serif",
      nameFontStyle: "normal",
      nameFontWeight: "500",
      roleLetterSpacing: "1.4px",
      scoreLabelColor: "#bba56f",
      scoreValueColor: "#dfc98e",
      scoreBarFill: "#c9ad6a",
      scoreBarTrack: "#2e3444",
      scorePercentileColor: "#8b7c57",
      cardShadow: "0 18px 42px rgba(6, 8, 13, 0.62)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(234,214,161,0) 0%, rgba(234,214,161,0.18) 45%, rgba(234,214,161,0.3) 50%, rgba(234,214,161,0.18) 55%, rgba(234,214,161,0) 100%)",
    },
    maftun: {
      pageBg: "#301d17",
      cardBg: "linear-gradient(158deg, #593421, #301d17 48%, #3d2018)",
      surfaceBg: "#41271d",
      cardBorder: "1px solid #a7663d",
      surfaceBorder: "1px solid #83563c",
      dividerColor: "#7d5038",
      nameColor: "#fff0d9",
      roleColor: "#f3cda4",
      mutedColor: "#e0bfa9",
      accentColor: "#ffcd83",
      emailColor: "#ffdb9d",
      buttonPrimaryBg: "#efb360",
      buttonPrimaryText: "#311b13",
      buttonPrimaryBorder: "#ffcf88",
      buttonSecondaryBg: "#4b291e",
      buttonSecondaryText: "#ffe4bc",
      buttonSecondaryBorder: "#b77c4d",
      badgeText: "#ffe3b2",
      badgeBg: "#5b3021",
      badgeBorder: "1px solid #b77c4d",
      topLineGradient: "linear-gradient(90deg, transparent, #eba95a, transparent)",
      avatarBg: "#693822",
      avatarText: "#ffdb9d",
      avatarBorder: "2px solid #d49457",
      cardBorderRadius: "22px",
      surfaceBorderRadius: "12px",
      buttonBorderRadius: "11px",
      nameFontWeight: "600",
      nameLetterSpacing: "-.025em",
      roleLetterSpacing: ".07em",
      scoreLabelColor: "#f3cda4",
      scoreValueColor: "#ffdb9d",
      scoreBarFill: "linear-gradient(90deg, #b4512c, #ffcd83)",
      scoreBarTrack: "#6f402c",
      scorePercentileColor: "#f3cda4",
      cardShadow: "0 24px 60px rgba(28, 13, 8, .45)",
      buttonShineGradient: "none",
    },
    scarlet_portrait: {
      pageBg: "#610717",
      cardBg: "linear-gradient(155deg, #610717, #32101a 53%, #240e15)",
      surfaceBg: "#34141e",
      cardBorder: "1px solid #F6B43C",
      surfaceBorder: "1px solid #926236",
      dividerColor: "#976433",
      nameColor: "#F6B43C",
      roleColor: "#f4d2a6",
      mutedColor: "#dfbbb4",
      accentColor: "#F6B43C",
      emailColor: "#F6B43C",
      buttonPrimaryBg: "#F6B43C",
      buttonPrimaryText: "#240e15",
      buttonPrimaryBorder: "#F6B43C",
      buttonSecondaryBg: "#33121de8",
      buttonSecondaryText: "#F6B43C",
      buttonSecondaryBorder: "#F6B43C",
      badgeText: "#F6B43C",
      badgeBg: "#35111b",
      badgeBorder: "1px solid #F6B43C",
      topLineGradient: "linear-gradient(90deg, transparent, #F6B43C, transparent)",
      avatarBg: "#39101b",
      avatarText: "#F6B43C",
      avatarBorder: "2px solid #F6B43C",
      cardBorderRadius: "20px",
      surfaceBorderRadius: "12px",
      buttonBorderRadius: "9px",
      nameFontWeight: "600",
      nameLetterSpacing: "-.035em",
      scoreLabelColor: "#dfbbb4",
      scoreValueColor: "#F6B43C",
      scoreBarFill: "linear-gradient(90deg, #ab532f, #F6B43C)",
      scoreBarTrack: "#603442",
      scorePercentileColor: "#f4d2a6",
      cardShadow: "0 22px 58px #17090da8",
      buttonShineGradient: "none",
    },
    crimson_crown_2d: {
      pageBg: "#231e20",
      cardBg: "linear-gradient(160deg, #38101b, #231e20 50%, #291219)",
      surfaceBg: "#2d2024",
      cardBorder: "1px solid #a77542",
      surfaceBorder: "1px solid #704a39",
      dividerColor: "#674437",
      nameColor: "#fff0d7",
      roleColor: "#efcc98",
      mutedColor: "#d3b6a7",
      accentColor: "#f3b342",
      emailColor: "#ffd086",
      buttonPrimaryBg: "#f3b342",
      buttonPrimaryText: "#2b1219",
      buttonPrimaryBorder: "#f8c775",
      buttonSecondaryBg: "#38151f",
      buttonSecondaryText: "#ffe4b4",
      buttonSecondaryBorder: "#9b6746",
      badgeText: "#ffdf9e",
      badgeBg: "#471522",
      badgeBorder: "1px solid #9b6746",
      topLineGradient: "linear-gradient(90deg, transparent, #f3b342, transparent)",
      avatarBg: "#481825",
      avatarText: "#ffd086",
      avatarBorder: "2px solid #dba653",
      cardBorderRadius: "20px",
      surfaceBorderRadius: "12px",
      buttonBorderRadius: "9px",
      nameFontWeight: "600",
      nameLetterSpacing: "-.025em",
      roleLetterSpacing: ".08em",
      scoreLabelColor: "#efcc98",
      scoreValueColor: "#ffd086",
      scoreBarFill: "linear-gradient(90deg, #a25436, #f3b342)",
      scoreBarTrack: "#563039",
      scorePercentileColor: "#efcc98",
      cardShadow: "0 22px 56px rgba(12, 5, 8, .48)",
      buttonShineGradient: "none",
    },
    arcadia_painted: {
      pageBg: "#34402a",
      cardBg: "linear-gradient(145deg, #f5edda, #e7d9b8)",
      cardBgOverlay: "arcadia_painted",
      surfaceBg: "rgba(248,241,222,.92)",
      cardBorder: "1px solid #ac9361",
      surfaceBorder: "1px solid rgba(140,119,75,.45)",
      dividerColor: "rgba(140,119,75,.32)",
      nameColor: "#2f402a",
      roleColor: "#79613e",
      mutedColor: "#6d654e",
      accentColor: "#476748",
      emailColor: "#355c70",
      buttonPrimaryBg: "linear-gradient(135deg, #536d45, #2d432c)",
      buttonPrimaryText: "#f6edd4",
      buttonPrimaryBorder: "#7b895a",
      buttonSecondaryBg: "linear-gradient(135deg, #f0e4c7, #dfcea7)",
      buttonSecondaryText: "#3c5133",
      buttonSecondaryBorder: "#ae996b",
      badgeText: "#f3e7c9",
      badgeBg: "#3f5336",
      badgeBorder: "1px solid #b3a277",
      topLineGradient: "linear-gradient(90deg, transparent, #8f793c, #bfa467, #8f793c, transparent)",
      avatarBg: "linear-gradient(145deg, #638093, #344f59)",
      avatarText: "#f5ecd9",
      avatarBorder: "2px solid #ac9361",
      cardBorderRadius: "22px",
      surfaceBorderRadius: "13px",
      buttonBorderRadius: "10px",
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "500",
      nameLetterSpacing: "-.025em",
      roleLetterSpacing: "1.4px",
      scoreLabelColor: "#6d654e",
      scoreValueColor: "#3f5336",
      scoreBarFill: "linear-gradient(90deg, #475b35, #7d8b51, #bc9d57)",
      scoreBarTrack: "#dbcfad",
      scorePercentileColor: "#6d654e",
      cardShadow: "0 25px 65px rgba(18,29,18,.45), inset 0 0 0 5px rgba(251,243,221,.5)",
      buttonShineGradient: "linear-gradient(100deg, transparent, rgba(243,227,182,.25), transparent)",
    },
    forged_carbon: {
      pageBg: "#121212",
      cardBg: "linear-gradient(145deg, rgba(35,35,35,.84), rgba(13,13,13,.92))",
      cardBgOverlay: "forged_carbon",
      surfaceBg: "rgba(38,38,38,.96)",
      cardBorder: "1px solid #626262",
      surfaceBorder: "1px solid #4c4c4c",
      dividerColor: "#414141",
      nameColor: "#eeeeee",
      roleColor: "#c4c4c4",
      mutedColor: "#b0b0b0",
      accentColor: "#aaaaaa",
      emailColor: "#dedede",
      buttonPrimaryBg: "linear-gradient(145deg, #565656, #292929)",
      buttonPrimaryText: "#eeeeee",
      buttonPrimaryBorder: "#828282",
      buttonSecondaryBg: "linear-gradient(145deg, #3c3c3c, #202020)",
      buttonSecondaryText: "#e0e0e0",
      buttonSecondaryBorder: "#666666",
      badgeText: "#e0e0e0",
      badgeBg: "#303030",
      badgeBorder: "1px solid #717171",
      topLineGradient: "linear-gradient(90deg, transparent, #242424, #777777, #242424, transparent)",
      avatarBg: "linear-gradient(145deg, #414141, #171717)",
      avatarText: "#dedede",
      avatarBorder: "2px solid #747474",
      cardBorderRadius: "20px",
      surfaceBorderRadius: "12px",
      buttonBorderRadius: "9px",
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "600",
      nameLetterSpacing: "-.03em",
      roleLetterSpacing: "1.6px",
      scoreLabelColor: "#b0b0b0",
      scoreValueColor: "#dedede",
      scoreBarFill: "linear-gradient(90deg, #333333, #b0b0b0)",
      scoreBarTrack: "#202020",
      scorePercentileColor: "#b0b0b0",
      cardShadow: "0 28px 70px rgba(0,0,0,.8), inset 0 1px 0 rgba(160,160,160,.08)",
      buttonShineGradient: "linear-gradient(100deg, transparent, rgba(150,150,150,.15), transparent)",
    },
    comic_fire: {
      pageBg: "radial-gradient(ellipse at 50% 100%, #d63d17, #5b100b 60%, #290b09)",
      cardBg: "#fff8e9",
      cardBgOverlay: "comic_fire",
      surfaceBg: "#fffdf5",
      cardBorder: "3px solid #25110d",
      surfaceBorder: "2px solid #25110d",
      dividerColor: "rgba(100, 45, 22, .2)",
      nameColor: "#25110d",
      roleColor: "#ac3017",
      mutedColor: "#745040",
      accentColor: "#e73823",
      emailColor: "#9a2917",
      buttonPrimaryBg: "#ff851b",
      buttonPrimaryText: "#25110d",
      buttonPrimaryBorder: "#25110d",
      buttonSecondaryBg: "#ffe04b",
      buttonSecondaryText: "#25110d",
      buttonSecondaryBorder: "#25110d",
      badgeText: "#25110d",
      badgeBg: "#ffe04b",
      badgeBorder: "2px solid #25110d",
      topLineGradient: "linear-gradient(90deg, #e73823 0% 33%, #ff851b 33% 66%, #ffe04b 66%)",
      avatarBg: "#ffca35",
      avatarText: "#25110d",
      avatarBorder: "3px solid #25110d",
      cardBorderRadius: "22px",
      surfaceBorderRadius: "12px",
      buttonBorderRadius: "10px",
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "900",
      nameLetterSpacing: "-.04em",
      roleLetterSpacing: "1px",
      scoreLabelColor: "#745040",
      scoreValueColor: "#ac3017",
      scoreBarFill: "linear-gradient(90deg, #e73823, #ff851b, #ffe04b)",
      scoreBarTrack: "#f3d8b6",
      scorePercentileColor: "#745040",
      cardShadow: "8px 8px 0 #25110d, 0 24px 60px rgba(30,0,0,.3)",
      buttonShineGradient: "linear-gradient(100deg, transparent, rgba(255,255,255,.4), transparent)",
    },
    jade_luxe: {
      pageBg: "radial-gradient(ellipse at 80% 15%, #07130d 0%, #020403 58%, #000000 100%)",
      cardBg: "radial-gradient(ellipse at 90% 0%, rgba(0,168,107,.08), transparent 45%), linear-gradient(155deg, #050a07, #010201)",
      cardBgOverlay: "jade_luxe",
      surfaceBg: "rgba(3, 9, 6, 0.88)",
      cardBorder: "1px solid rgba(35, 239, 155, 0.55)",
      surfaceBorder: "1px solid rgba(35, 239, 155, 0.28)",
      dividerColor: "rgba(119, 190, 146, 0.16)",
      nameColor: "#e9ede4",
      roleColor: "#7dffc1",
      mutedColor: "#a2b0a7",
      accentColor: "#00a86b",
      emailColor: "#7dffc1",
      buttonPrimaryBg: "linear-gradient(125deg, #2bd998 0%, #08774c 28%, #023822 70%, #0bab6c)",
      buttonPrimaryText: "#f0fff3",
      buttonPrimaryBorder: "rgba(78,255,173,.7)",
      buttonSecondaryBg: "rgba(0,30,18,.5)",
      buttonSecondaryText: "#8affc7",
      buttonSecondaryBorder: "rgba(35,239,155,.4)",
      badgeText: "#7dffc1",
      badgeBg: "rgba(27,77,62,.28)",
      badgeBorder: "1px solid rgba(119,190,146,.26)",
      topLineGradient: "linear-gradient(90deg, transparent, #2e8b57, #48d1cc, transparent)",
      avatarBg: "linear-gradient(145deg, #075335, #010c07)",
      avatarText: "#7dffc1",
      avatarBorder: "2px solid rgba(35,239,155,.7)",
      cardBorderRadius: "24px",
      surfaceBorderRadius: "18px",
      buttonBorderRadius: "14px",
      fontFamily: "'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "500",
      nameLetterSpacing: "-.025em",
      roleLetterSpacing: "1.2px",
      scoreLabelColor: "#a2b0a7",
      scoreValueColor: "#7dffc1",
      scoreBarFill: "linear-gradient(90deg, #1b4d3e, #00a86b, #48d1cc)",
      scoreBarTrack: "rgba(119,190,146,.13)",
      scorePercentileColor: "#a2b0a7",
      cardShadow: "0 24px 64px rgba(0,0,0,.8), 0 0 40px rgba(0,238,145,.14)",
      buttonShineGradient: "linear-gradient(100deg, transparent, rgba(176,223,194,.24), transparent)",
    },
    black_gold_leaf: {
      pageBg: "#000000",
      cardBg: "radial-gradient(circle at 72% 8%, rgba(212, 175, 55, 0.14), transparent 32%), linear-gradient(155deg, #000000 0%, #050505 48%, #000000 100%)",
      cardBgOverlay: "black_gold_leaf",
      surfaceBg: "rgba(5, 5, 5, 0.82)",
      cardBorder: "1px solid rgba(246, 213, 107, 0.46)",
      surfaceBorder: "1px solid rgba(246, 213, 107, 0.24)",
      dividerColor: "rgba(246, 213, 107, 0.18)",
      nameColor: "#f0dfad",
      roleColor: "#f6d56b",
      mutedColor: "#a8904a",
      accentColor: "#d4af37",
      emailColor: "#ead184",
      buttonPrimaryBg: "linear-gradient(135deg, #d4af37, #ffe38a 48%, #d4af37)",
      buttonPrimaryText: "#000000",
      buttonPrimaryBorder: "rgba(255, 227, 138, 0.72)",
      buttonSecondaryBg: "rgba(255, 255, 255, 0.035)",
      buttonSecondaryText: "#f6d56b",
      buttonSecondaryBorder: "rgba(246, 213, 107, 0.38)",
      badgeText: "#f6d56b",
      badgeBg: "rgba(0, 0, 0, 0.38)",
      badgeBorder: "1px solid rgba(246, 213, 107, 0.34)",
      topLineGradient: "linear-gradient(90deg, transparent, rgba(212,175,55,0.88), transparent)",
      avatarBg: "linear-gradient(135deg, #0a0a0a, #000000)",
      avatarText: "#e7ca80",
      avatarBorder: "2px solid rgba(246, 213, 107, 0.36)",
      cardBorderRadius: "22px",
      surfaceBorderRadius: "18px",
      buttonBorderRadius: "16px",
      fontFamily: "'Montserrat', 'Avenir Next', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      nameLetterSpacing: "0",
      roleLetterSpacing: "1.3px",
      scoreLabelColor: "#d4af37",
      scoreValueColor: "#f0dfad",
      scoreBarFill: "#d4af37",
      scoreBarTrack: "rgba(246, 213, 107, 0.14)",
      scorePercentileColor: "#a8904a",
      cardShadow: "0 22px 52px rgba(0, 0, 0, 0.72), 0 0 36px rgba(212, 175, 55, 0.08)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,225,150,0) 0%, rgba(255,225,150,0.15) 45%, rgba(255,246,194,0.34) 50%, rgba(255,225,150,0.15) 55%, rgba(255,225,150,0) 100%)",
    },
    ocean_2d: {
      readingBg: "#064465",
      pageBg: "linear-gradient(180deg, #dff7ff 0%, #aee7fb 44%, #d8f8ff 100%)",
      cardBg: "linear-gradient(180deg, #effdff 0%, #b9efff 34%, #45badf 66%, #0b6f95 100%)",
      cardBgOverlay: "ocean_2d",
      surfaceBg: "rgba(238, 252, 255, 0.82)",
      cardBorder: "3px solid rgba(255, 255, 255, 0.86)",
      surfaceBorder: "1px solid rgba(255, 255, 255, 0.68)",
      dividerColor: "rgba(255, 255, 255, 0.5)",
      nameColor: "#ffffff",
      roleColor: "#d6f8ff",
      mutedColor: "#bcefff",
      accentColor: "#ffffff",
      emailColor: "#ffffff",
      buttonPrimaryBg: "linear-gradient(135deg, rgba(255,255,255,0.96), rgba(205,245,255,0.9))",
      buttonPrimaryText: "#075985",
      buttonPrimaryBorder: "rgba(255, 255, 255, 0.72)",
      buttonSecondaryBg: "rgba(255, 255, 255, 0.2)",
      buttonSecondaryText: "#ffffff",
      buttonSecondaryBorder: "rgba(255, 255, 255, 0.42)",
      badgeText: "#075985",
      badgeBg: "rgba(255, 255, 255, 0.88)",
      badgeBorder: "1px solid rgba(255, 255, 255, 0.72)",
      topLineGradient: "linear-gradient(90deg, transparent, rgba(255,255,255,0.86), transparent)",
      avatarBg: "linear-gradient(135deg, #ffffff, #bdefff 52%, #5ccff0)",
      avatarText: "#075985",
      avatarBorder: "4px solid rgba(255, 255, 255, 0.9)",
      cardBorderRadius: "30px",
      surfaceBorderRadius: "22px",
      buttonBorderRadius: "20px",
      fontFamily: "'Comfortaa', 'Montserrat', system-ui, sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      nameLetterSpacing: "0",
      roleLetterSpacing: "0.6px",
      scoreLabelColor: "#d6f8ff",
      scoreValueColor: "#ffffff",
      scoreBarFill: "#ffffff",
      scoreBarTrack: "rgba(255, 255, 255, 0.28)",
      scorePercentileColor: "#bcefff",
      cardShadow: "0 24px 58px rgba(6, 95, 126, 0.28), inset 0 0 0 1px rgba(255, 255, 255, 0.28)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.28) 45%, rgba(255,255,255,0.62) 50%, rgba(255,255,255,0.28) 55%, rgba(255,255,255,0) 100%)",
    },
    aurora_codex: {
      cardBg: "linear-gradient(166deg, #fbf4e6 0%, #f4ead3 50%, #fcf7ea 100%)",
      cardBgOverlay: "codex_corner_lines",
      surfaceBg: "rgba(255, 251, 243, 0.86)",
      cardBorder: "1px solid #bfa781",
      surfaceBorder: "1px solid #c6af88",
      dividerColor: "#b69a73",
      nameColor: "#1f1711",
      roleColor: "#5c4636",
      mutedColor: "#866a54",
      accentColor: "#8f2820",
      emailColor: "#4a382c",
      buttonPrimaryBg: "linear-gradient(135deg, rgba(143, 40, 32, 0.92), rgba(173, 58, 41, 0.9))",
      buttonPrimaryText: "#fff7ea",
      buttonPrimaryBorder: "#8f2820",
      buttonSecondaryBg: "rgba(143, 40, 32, 0.07)",
      buttonSecondaryText: "#61241e",
      buttonSecondaryBorder: "#b89f79",
      badgeText: "#6f5440",
      badgeBg: "rgba(255, 250, 241, 0.86)",
      badgeBorder: "1px solid rgba(122, 86, 58, 0.24)",
      topLineGradient: "linear-gradient(90deg, #7e1f1d, #c54e3d, #7e1f1d)",
      avatarBg: "linear-gradient(135deg, #4d3222, #2f2017)",
      avatarText: "#f4e3cb",
      avatarBorder: "1px solid rgba(120, 76, 48, 0.66)",
      cardBorderRadius: "3px",
      fontFamily: "'Cormorant Garamond', 'Iowan Old Style', 'Times New Roman', serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "0.05em",
      scoreLabelColor: "#7e624d",
      scoreValueColor: "#2d1f15",
      scoreBarFill: "#8f2820",
      scoreBarTrack: "#e8dcc6",
      scorePercentileColor: "#8f7258",
      cardShadow: "0 18px 34px rgba(86, 59, 33, 0.18)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,248,232,0) 0%, rgba(255,248,232,0.2) 45%, rgba(255,248,232,0.36) 50%, rgba(255,248,232,0.2) 55%, rgba(255,248,232,0) 100%)",
    },
    codex_da_vinci: {
      cardBg: "linear-gradient(180deg, rgba(30,30,36,0.94), rgba(30,30,36,0.99))",
      cardBgOverlay: "codex_da_vinci",
      surfaceBg: "rgba(223, 208, 184, 0.08)",
      cardBorder: "1px solid rgba(197, 168, 128, 0.3)",
      borderColor: "#C5A880",
      surfaceBorder: "1px solid rgba(197, 168, 128, 0.26)",
      dividerColor: "rgba(197, 168, 128, 0.24)",
      nameColor: "#DFD0B8",
      roleColor: "#C5A880",
      mutedColor: "rgba(223, 208, 184, 0.72)",
      accentColor: "#C5A880",
      emailColor: "#DFD0B8",
      buttonPrimaryBg: "linear-gradient(135deg, #C5A880 0%, #A3845B 100%)",
      buttonPrimaryText: "#1E1E24",
      buttonPrimaryBorder: "#1E1E24",
      buttonSecondaryBg: "rgba(30, 30, 36, 0.78)",
      buttonSecondaryText: "#C5A880",
      buttonSecondaryBorder: "rgba(197, 168, 128, 0.48)",
      badgeText: "#1E1E24",
      badgeBg: "#C5A880",
      badgeBorder: "1px solid rgba(223, 208, 184, 0.38)",
      topLineGradient: "linear-gradient(90deg, transparent, #C5A880, #DFD0B8, #C5A880, transparent)",
      avatarBg: "radial-gradient(circle at 35% 28%, #DFD0B8 0%, #C5A880 42%, #1E1E24 100%)",
      avatarText: "#1E1E24",
      avatarBorder: "1px solid rgba(197, 168, 128, 0.64)",
      cardBorderRadius: "4px",
      fontFamily: "'Montserrat', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "italic",
      nameFontWeight: "600",
      roleLetterSpacing: "0.16em",
      scoreLabelColor: "rgba(223, 208, 184, 0.7)",
      scoreValueColor: "#C5A880",
      scoreBarFill: "linear-gradient(90deg, #A3845B, #C5A880, #DFD0B8)",
      scoreBarTrack: "rgba(197, 168, 128, 0.14)",
      scorePercentileColor: "#C5A880",
      cardShadow: "0 30px 60px rgba(0,0,0,0.5), 0 0 40px rgba(197,168,128,0.1)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(197,168,128,0) 0%, rgba(223,208,184,0.28) 50%, rgba(197,168,128,0) 100%)",
    },
    nebula_glass: {
      cardBg: "rgba(10, 15, 30, 0.55)",
      cardBgOverlay: "none",
      surfaceBg: "rgba(255, 255, 255, 0.045)",
      cardBorder: "1px solid rgba(255, 255, 255, 0.08)",
      surfaceBorder: "1px solid rgba(255, 255, 255, 0.12)",
      dividerColor: "rgba(255, 255, 255, 0.08)",
      nameColor: "#ffffff",
      roleColor: "rgba(225, 235, 255, 0.7)",
      mutedColor: "rgba(225, 235, 255, 0.58)",
      accentColor: "#a9c7ff",
      emailColor: "rgba(229, 239, 255, 0.82)",
      buttonPrimaryBg: "rgba(255, 255, 255, 0.04)",
      buttonPrimaryText: "#ffffff",
      buttonPrimaryBorder: "rgba(255, 255, 255, 0.12)",
      buttonSecondaryBg: "rgba(255, 255, 255, 0.04)",
      buttonSecondaryText: "#ffffff",
      buttonSecondaryBorder: "rgba(255, 255, 255, 0.12)",
      badgeText: "#ffffff",
      badgeBg: "rgba(255, 255, 255, 0.055)",
      badgeBorder: "1px solid rgba(255, 255, 255, 0.14)",
      topLineGradient: "linear-gradient(90deg, rgba(255,255,255,0), rgba(168,199,255,0.38), rgba(255,255,255,0))",
      avatarBg: "rgba(255, 255, 255, 0.06)",
      avatarText: "#ffffff",
      avatarBorder: "1px solid rgba(255, 255, 255, 0.18)",
      cardBorderRadius: "28px",
      fontFamily: "'SF Pro Display', 'Helvetica Neue', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "600",
      roleLetterSpacing: "0.08em",
      scoreLabelColor: "rgba(255, 255, 255, 0.62)",
      scoreValueColor: "#ffffff",
      scoreBarFill: "rgba(255, 255, 255, 0.68)",
      scoreBarTrack: "rgba(255, 255, 255, 0.18)",
      scorePercentileColor: "rgba(255, 255, 255, 0.6)",
      cardShadow: "0 28px 70px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.1)",
      buttonShineGradient: "none",
    },
    galaxy: {
      cardBg: "rgba(26, 11, 54, 0.75)",
      cardBgOverlay: "none",
      surfaceBg: "rgba(26, 11, 54, 0.75)",
      cardBorder: "1px solid rgba(0, 229, 255, 0.28)",
      surfaceBorder: "1px solid rgba(0, 229, 255, 0.28)",
      dividerColor: "rgba(0, 229, 255, 0.38)",
      nameColor: "#ffffff",
      roleColor: "#f1eaff",
      mutedColor: "rgba(241, 234, 255, 0.72)",
      accentColor: "#00e5ff",
      emailColor: "#f1eaff",
      buttonPrimaryBg: "linear-gradient(135deg, #00e5ff, #00a3ff)",
      buttonPrimaryText: "#061123",
      buttonPrimaryBorder: "rgba(0, 229, 255, 0.45)",
      buttonSecondaryBg: "rgba(26, 11, 54, 0.75)",
      buttonSecondaryText: "#f1eaff",
      buttonSecondaryBorder: "rgba(0, 229, 255, 0.32)",
      badgeText: "#061123",
      badgeBg: "linear-gradient(135deg, #00e5ff, #00a3ff)",
      badgeBorder: "1px solid rgba(0, 229, 255, 0.42)",
      topLineGradient: "linear-gradient(90deg, transparent, #00e5ff, transparent)",
      avatarBg: "linear-gradient(135deg, #12072b, #2a085c 56%, #00a3ff)",
      avatarText: "#ffffff",
      avatarBorder: "1px solid rgba(0, 229, 255, 0.38)",
      cardBorderRadius: "32px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "0.08em",
      scoreLabelColor: "rgba(241, 234, 255, 0.72)",
      scoreValueColor: "#ffffff",
      scoreBarFill: "#00e5ff",
      scoreBarTrack: "rgba(241, 234, 255, 0.16)",
      scorePercentileColor: "#00e5ff",
      cardShadow: "0 0 10px rgba(0, 229, 255, 0.5), 0 28px 70px rgba(6, 2, 20, 0.55)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.38) 50%, rgba(255,255,255,0) 100%)",
    },
    volt_sport: {
      cardBg: "linear-gradient(165deg, #B6FF00 0%, #9DFF00 56%, #E8FF5B 100%)",
      cardBgOverlay: "volt_sport",
      surfaceBg: "rgba(137, 243, 8, 0.78)",
      cardBorder: "2px solid #000000",
      surfaceBorder: "1px solid rgba(0, 0, 0, 0.28)",
      dividerColor: "rgba(0, 0, 0, 0.24)",
      nameColor: "#071000",
      roleColor: "#1c2d00",
      mutedColor: "#334600",
      accentColor: "#000000",
      emailColor: "#071000",
      buttonPrimaryBg: "linear-gradient(135deg, #000000 0%, #263500 100%)",
      buttonPrimaryText: "#B6FF00",
      buttonPrimaryBorder: "#000000",
      buttonSecondaryBg: "rgba(255, 255, 255, 0.34)",
      buttonSecondaryText: "#071000",
      buttonSecondaryBorder: "rgba(0, 0, 0, 0.34)",
      badgeText: "#B6FF00",
      badgeBg: "#000000",
      badgeBorder: "1px solid #000000",
      topLineGradient: "linear-gradient(90deg, transparent, #000000, transparent)",
      avatarBg: "linear-gradient(135deg, #071000, #263500)",
      avatarText: "#B6FF00",
      avatarBorder: "2px solid #000000",
      cardBorderRadius: "28px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "#1c2d00",
      scoreValueColor: "#071000",
      scoreBarFill: "#000000",
      scoreBarTrack: "rgba(0, 0, 0, 0.18)",
      scorePercentileColor: "#1c2d00",
      cardShadow: "0 22px 54px rgba(87, 125, 0, 0.34)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(182,255,0,0) 0%, rgba(182,255,0,0.3) 48%, rgba(255,255,255,0.42) 50%, rgba(182,255,0,0.3) 52%, rgba(182,255,0,0) 100%)",
    },
    minion_yellow: {
      cardBg: "linear-gradient(165deg, #FFE45C 0%, #FFD42A 52%, #F6B900 100%)",
      cardBgOverlay: "minion_yellow",
      surfaceBg: "rgba(255, 247, 172, 0.78)",
      cardBorder: "2px solid #000000",
      surfaceBorder: "1px solid rgba(0, 0, 0, 0.28)",
      dividerColor: "rgba(0, 0, 0, 0.22)",
      nameColor: "#181818",
      roleColor: "#3c3210",
      mutedColor: "#5a4a12",
      accentColor: "#1f4ea8",
      emailColor: "#181818",
      buttonPrimaryBg: "linear-gradient(135deg, #1f4ea8 0%, #12326f 100%)",
      buttonPrimaryText: "#fff4a6",
      buttonPrimaryBorder: "#000000",
      buttonSecondaryBg: "rgba(255, 255, 255, 0.42)",
      buttonSecondaryText: "#181818",
      buttonSecondaryBorder: "rgba(0, 0, 0, 0.38)",
      badgeText: "#fff4a6",
      badgeBg: "#1f4ea8",
      badgeBorder: "1px solid #000000",
      topLineGradient: "linear-gradient(90deg, transparent, #1f4ea8, transparent)",
      avatarBg: "linear-gradient(135deg, #1f4ea8, #12326f)",
      avatarText: "#FFE45C",
      avatarBorder: "2px solid #000000",
      cardBorderRadius: "30px",
      fontFamily: "'Nunito', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.1em",
      scoreLabelColor: "#3c3210",
      scoreValueColor: "#181818",
      scoreBarFill: "#1f4ea8",
      scoreBarTrack: "rgba(0, 0, 0, 0.18)",
      scorePercentileColor: "#3c3210",
      cardShadow: "0 20px 48px rgba(124, 88, 0, 0.32)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.3) 48%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0.3) 52%, rgba(255,255,255,0) 100%)",
    },
    casino_royale: {
      cardBg: "rgba(17, 17, 17, 0.86)",
      cardBgOverlay: "casino_royale",
      surfaceBg: "rgba(7, 59, 46, 0.54)",
      cardBorder: "3px solid #D4AF37",
      borderColor: "#D4AF37",
      surfaceBorder: "1px solid rgba(212, 175, 55, 0.44)",
      dividerColor: "rgba(212, 175, 55, 0.32)",
      nameColor: "#D4AF37",
      roleColor: "#F8E8A4",
      mutedColor: "rgba(248, 232, 164, 0.76)",
      accentColor: "#C8102E",
      emailColor: "#F8E8A4",
      buttonPrimaryBg: "linear-gradient(135deg, #C8102E 0%, #8B0000 100%)",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "#FFFFFF",
      buttonSecondaryBg: "rgba(7, 59, 46, 0.74)",
      buttonSecondaryText: "#D4AF37",
      buttonSecondaryBorder: "rgba(212, 175, 55, 0.68)",
      badgeText: "#111111",
      badgeBg: "linear-gradient(135deg, #D4AF37 0%, #F8E8A4 100%)",
      badgeBorder: "2px solid rgba(17, 17, 17, 0.82)",
      topLineGradient: "linear-gradient(90deg, transparent, #D4AF37, #C8102E, #D4AF37, transparent)",
      avatarBg: "radial-gradient(circle at 35% 30%, #F8E8A4 0%, #D4AF37 42%, #5C2C16 100%)",
      avatarText: "#111111",
      avatarBorder: "3px solid #D4AF37",
      cardBorderRadius: "24px",
      fontFamily: "'Montserrat', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.14em",
      scoreLabelColor: "rgba(248, 232, 164, 0.72)",
      scoreValueColor: "#D4AF37",
      scoreBarFill: "linear-gradient(90deg, #C8102E, #D4AF37)",
      scoreBarTrack: "rgba(212, 175, 55, 0.14)",
      scorePercentileColor: "#F8E8A4",
      cardShadow: "0 0 15px rgba(212, 175, 55, 0.3), inset 0 0 15px rgba(212, 175, 55, 0.2), 0 20px 40px rgba(0, 0, 0, 0.6)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(212,175,55,0) 0%, rgba(248,232,164,0.52) 50%, rgba(212,175,55,0) 100%)",
    },
    soviet_carpet: {
      cardBg: "rgba(25, 10, 10, 0.92)",
      cardBgOverlay: "soviet_carpet",
      surfaceBg: "rgba(71, 18, 18, 0.72)",
      cardBorder: "3px solid #D4AF37",
      borderColor: "#D4AF37",
      surfaceBorder: "1px solid rgba(212, 175, 55, 0.36)",
      dividerColor: "rgba(212, 175, 55, 0.34)",
      nameColor: "#FDF5E6",
      roleColor: "#C8A2C8",
      mutedColor: "rgba(253, 245, 230, 0.74)",
      accentColor: "#FF3333",
      emailColor: "#FDF5E6",
      buttonPrimaryBg: "linear-gradient(135deg, #FF3333 0%, #800000 100%)",
      buttonPrimaryText: "#FDF5E6",
      buttonPrimaryBorder: "#D4AF37",
      buttonSecondaryBg: "rgba(253, 245, 230, 0.08)",
      buttonSecondaryText: "#FDF5E6",
      buttonSecondaryBorder: "rgba(212, 175, 55, 0.48)",
      badgeText: "#FDF5E6",
      badgeBg: "rgba(128, 0, 0, 0.72)",
      badgeBorder: "1px solid rgba(212, 175, 55, 0.56)",
      topLineGradient: "linear-gradient(90deg, transparent, #D4AF37, #FF3333, #D4AF37, transparent)",
      avatarBg: "linear-gradient(135deg, #800000 0%, #250a0a 100%)",
      avatarText: "#FDF5E6",
      avatarBorder: "2px solid #D4AF37",
      cardBorderRadius: "28px",
      fontFamily: "'Cormorant Garamond', 'Iowan Old Style', 'Times New Roman', serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(253, 245, 230, 0.72)",
      scoreValueColor: "#FDF5E6",
      scoreBarFill: "#D4AF37",
      scoreBarTrack: "rgba(253, 245, 230, 0.16)",
      scorePercentileColor: "#C8A2C8",
      cardShadow: "0 24px 56px rgba(40, 0, 0, 0.55)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(253,245,230,0) 0%, rgba(253,245,230,0.26) 50%, rgba(253,245,230,0) 100%)",
    },
    vintage_mickey: {
      cardBg: "#FFFFFF",
      cardBgOverlay: "vintage_mickey",
      surfaceBg: "rgba(245, 230, 202, 0.82)",
      cardBorder: "3px solid #D35252",
      borderColor: "#D35252",
      surfaceBorder: "2px solid rgba(211, 82, 82, 0.44)",
      dividerColor: "rgba(211, 82, 82, 0.28)",
      nameColor: "#2B2B2B",
      roleColor: "#7D7461",
      mutedColor: "#7D7461",
      accentColor: "#4A9F89",
      emailColor: "#2B2B2B",
      buttonPrimaryBg: "linear-gradient(135deg, #4A9F89 0%, #8ECAA5 100%)",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "#2B2B2B",
      buttonSecondaryBg: "#F5E6CA",
      buttonSecondaryText: "#2B2B2B",
      buttonSecondaryBorder: "#D35252",
      badgeText: "#FFFFFF",
      badgeBg: "#D35252",
      badgeBorder: "2px solid #2B2B2B",
      topLineGradient: "linear-gradient(90deg, transparent, #D35252, #F4D068, #4A9F89, transparent)",
      avatarBg: "linear-gradient(135deg, #2B2B2B 0%, #D35252 100%)",
      avatarText: "#F5E6CA",
      avatarBorder: "3px solid #2B2B2B",
      cardBorderRadius: "30px",
      fontFamily: "'Cooper Black', 'Baloo 2', 'Nunito', 'Inter', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.1em",
      scoreLabelColor: "#7D7461",
      scoreValueColor: "#2B2B2B",
      scoreBarFill: "#4A9F89",
      scoreBarTrack: "rgba(211, 82, 82, 0.18)",
      scorePercentileColor: "#D35252",
      cardShadow: "0 24px 46px rgba(43, 43, 43, 0.18)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0) 100%)",
    },
    looney_tunes: {
      cardBg: "#FFFFFF",
      cardBgOverlay: "looney_tunes",
      surfaceBg: "#FFF7D6",
      cardBorder: "4px solid #111111",
      borderColor: "#111111",
      surfaceBorder: "3px solid #111111",
      dividerColor: "rgba(17, 17, 17, 0.16)",
      nameColor: "#FCD116",
      roleColor: "#CC0000",
      mutedColor: "#343434",
      accentColor: "#FF6600",
      emailColor: "#111111",
      buttonPrimaryBg: "#FF6600",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "#111111",
      buttonSecondaryBg: "#FCD116",
      buttonSecondaryText: "#111111",
      buttonSecondaryBorder: "#111111",
      badgeText: "#111111",
      badgeBg: "#FCD116",
      badgeBorder: "3px solid #111111",
      topLineGradient: "linear-gradient(90deg, #CC0000, #FF6600, #FCD116, #98D4E7)",
      avatarBg: "radial-gradient(circle at 35% 28%, #FFFFFF 0%, #98D4E7 46%, #CC0000 100%)",
      avatarText: "#111111",
      avatarBorder: "4px solid #111111",
      cardBorderRadius: "30px",
      fontFamily: "'Fredoka One', 'Fredoka', 'Boogaloo', 'Comic Sans MS', cursive",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.08em",
      scoreLabelColor: "#343434",
      scoreValueColor: "#CC0000",
      scoreBarFill: "linear-gradient(90deg, #CC0000, #FF6600, #FCD116)",
      scoreBarTrack: "rgba(17, 17, 17, 0.14)",
      scorePercentileColor: "#FF6600",
      cardShadow: "8px 8px 0 #111111, 0 20px 40px rgba(17, 17, 17, 0.2)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.68) 50%, rgba(255,255,255,0) 100%)",
    },
    rick_morty_portal: {
      cardBg: "rgba(18, 5, 36, 0.9)",
      cardBgOverlay: "rick_morty_portal",
      surfaceBg: "rgba(10, 30, 18, 0.54)",
      cardBorder: "2px solid #39FF14",
      borderColor: "#39FF14",
      surfaceBorder: "1px solid rgba(57, 255, 20, 0.34)",
      dividerColor: "rgba(166, 255, 150, 0.26)",
      nameColor: "#A6FF96",
      roleColor: "#39FF14",
      mutedColor: "rgba(166, 255, 150, 0.72)",
      accentColor: "#FFE400",
      emailColor: "#A6FF96",
      buttonPrimaryBg: "linear-gradient(135deg, #39FF14 0%, #A6FF96 100%)",
      buttonPrimaryText: "#0B001A",
      buttonPrimaryBorder: "#39FF14",
      buttonSecondaryBg: "rgba(11, 0, 26, 0.72)",
      buttonSecondaryText: "#A6FF96",
      buttonSecondaryBorder: "rgba(57, 255, 20, 0.82)",
      badgeText: "#0B001A",
      badgeBg: "#FFE400",
      badgeBorder: "2px solid #39FF14",
      topLineGradient: "linear-gradient(90deg, transparent, #39FF14, #FFE400, #39FF14, transparent)",
      avatarBg: "radial-gradient(circle at 35% 28%, #A6FF96, #39FF14 44%, #0B001A 100%)",
      avatarText: "#0B001A",
      avatarBorder: "2px solid #39FF14",
      cardBorderRadius: "30px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(166, 255, 150, 0.75)",
      scoreValueColor: "#FFE400",
      scoreBarFill: "linear-gradient(90deg, #39FF14, #FFE400)",
      scoreBarTrack: "rgba(57, 255, 20, 0.16)",
      scorePercentileColor: "#A6FF96",
      cardShadow: "0 0 20px rgba(57, 255, 20, 0.25), 0 26px 70px rgba(0, 0, 0, 0.55)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,228,0,0) 0%, rgba(255,228,0,0.4) 50%, rgba(255,228,0,0) 100%)",
    },
    gravity_falls: {
      cardBg: "rgba(43, 31, 25, 0.93)",
      cardBgOverlay: "gravity_falls",
      surfaceBg: "rgba(26, 46, 34, 0.62)",
      cardBorder: "3px solid #E5A93C",
      borderColor: "#E5A93C",
      surfaceBorder: "1px solid rgba(229, 169, 60, 0.42)",
      dividerColor: "rgba(229, 169, 60, 0.3)",
      nameColor: "#F2E3C6",
      roleColor: "#E5A93C",
      mutedColor: "rgba(242, 227, 198, 0.74)",
      accentColor: "#FF6B8B",
      emailColor: "#F2E3C6",
      buttonPrimaryBg: "linear-gradient(135deg, #FF6B8B 0%, #E5A93C 100%)",
      buttonPrimaryText: "#2B1F19",
      buttonPrimaryBorder: "#E5A93C",
      buttonSecondaryBg: "rgba(26, 46, 34, 0.74)",
      buttonSecondaryText: "#F2E3C6",
      buttonSecondaryBorder: "rgba(229, 169, 60, 0.72)",
      badgeText: "#2B1F19",
      badgeBg: "#E5A93C",
      badgeBorder: "2px solid rgba(242, 227, 198, 0.45)",
      topLineGradient: "linear-gradient(90deg, transparent, #E5A93C, #FF6B8B, #E5A93C, transparent)",
      avatarBg: "linear-gradient(135deg, #1A2E22 0%, #2B1F19 58%, #E5A93C 100%)",
      avatarText: "#F2E3C6",
      avatarBorder: "2px solid #E5A93C",
      cardBorderRadius: "28px",
      fontFamily: "'Courier New', 'Sora', 'Inter', monospace",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(242, 227, 198, 0.72)",
      scoreValueColor: "#E5A93C",
      scoreBarFill: "linear-gradient(90deg, #E5A93C, #FF6B8B)",
      scoreBarTrack: "rgba(242, 227, 198, 0.16)",
      scorePercentileColor: "#FF6B8B",
      cardShadow: "0 24px 58px rgba(8, 16, 11, 0.58), 0 0 18px rgba(229, 169, 60, 0.2)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,107,139,0) 0%, rgba(255,107,139,0.42) 50%, rgba(255,107,139,0) 100%)",
    },
    venom_symbiote: {
      cardBg: "rgba(8, 8, 12, 0.95)",
      cardBgOverlay: "venom_symbiote",
      surfaceBg: "rgba(16, 8, 14, 0.7)",
      cardBorder: "2px solid #E53E6D",
      borderColor: "#E53E6D",
      surfaceBorder: "1px solid rgba(0, 240, 255, 0.36)",
      dividerColor: "rgba(0, 240, 255, 0.32)",
      nameColor: "#FFFFFF",
      roleColor: "#00F0FF",
      mutedColor: "rgba(255, 255, 255, 0.72)",
      accentColor: "#00F0FF",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "linear-gradient(135deg, #00F0FF 0%, #E53E6D 100%)",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "#E53E6D",
      buttonSecondaryBg: "rgba(8, 8, 12, 0.76)",
      buttonSecondaryText: "#00F0FF",
      buttonSecondaryBorder: "rgba(229, 62, 109, 0.82)",
      badgeText: "#FFFFFF",
      badgeBg: "linear-gradient(135deg, #E53E6D 0%, #15040A 100%)",
      badgeBorder: "2px solid #00F0FF",
      topLineGradient: "linear-gradient(90deg, transparent, #00F0FF, #E53E6D, #00F0FF, transparent)",
      avatarBg: "radial-gradient(circle at 30% 24%, #00F0FF, #E53E6D 48%, #08080C 100%)",
      avatarText: "#FFFFFF",
      avatarBorder: "2px solid #E53E6D",
      cardBorderRadius: "30px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(255, 255, 255, 0.68)",
      scoreValueColor: "#00F0FF",
      scoreBarFill: "linear-gradient(90deg, #00F0FF, #E53E6D)",
      scoreBarTrack: "rgba(0, 240, 255, 0.14)",
      scorePercentileColor: "#E53E6D",
      cardShadow: "0 0 25px rgba(0, 240, 255, 0.15), 0 0 40px rgba(229, 62, 109, 0.1), 0 28px 70px rgba(0, 0, 0, 0.62)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(0,240,255,0) 0%, rgba(0,240,255,0.36) 46%, rgba(229,62,109,0.42) 54%, rgba(0,240,255,0) 100%)",
    },
    shinobi_path: {
      cardBg: "rgba(29, 38, 55, 0.94)",
      cardBgOverlay: "shinobi_path",
      surfaceBg: "rgba(18, 27, 42, 0.72)",
      cardBorder: "2px solid #FF8c00",
      borderColor: "#00F0FF",
      surfaceBorder: "1px solid rgba(0, 240, 255, 0.38)",
      dividerColor: "rgba(255, 140, 0, 0.32)",
      nameColor: "#00F0FF",
      roleColor: "#FF8c00",
      mutedColor: "rgba(255, 255, 255, 0.72)",
      accentColor: "#00F0FF",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "linear-gradient(135deg, #FF8c00 0%, #F2552C 100%)",
      buttonPrimaryText: "#111a29",
      buttonPrimaryBorder: "#00F0FF",
      buttonSecondaryBg: "rgba(29, 38, 55, 0.74)",
      buttonSecondaryText: "#00F0FF",
      buttonSecondaryBorder: "rgba(255, 140, 0, 0.76)",
      badgeText: "#111a29",
      badgeBg: "#00F0FF",
      badgeBorder: "2px solid #FF8c00",
      topLineGradient: "linear-gradient(90deg, transparent, #00F0FF, #FF8c00, #00F0FF, transparent)",
      avatarBg: "linear-gradient(135deg, #1D2637 0%, #2D4263 48%, #FF8c00 100%)",
      avatarText: "#FFFFFF",
      avatarBorder: "2px solid #00F0FF",
      cardBorderRadius: "28px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(255, 255, 255, 0.72)",
      scoreValueColor: "#00F0FF",
      scoreBarFill: "linear-gradient(90deg, #00F0FF, #FF8c00)",
      scoreBarTrack: "rgba(0, 240, 255, 0.15)",
      scorePercentileColor: "#FF8c00",
      cardShadow: "0 0 15px rgba(255, 140, 0, 0.2), inset 0 0 10px rgba(0, 240, 255, 0.1), 0 28px 68px rgba(14, 20, 30, 0.54)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(0,240,255,0) 0%, rgba(0,240,255,0.34) 48%, rgba(255,140,0,0.38) 52%, rgba(0,240,255,0) 100%)",
    },
    shinobi_way: {
      cardBg: "#2C364D",
      cardBgOverlay: "shinobi_way",
      surfaceBg: "rgba(31, 40, 58, 0.78)",
      cardBorder: "3px solid #EE893B",
      borderColor: "#009793",
      surfaceBorder: "1px solid rgba(0, 151, 147, 0.42)",
      dividerColor: "rgba(238, 137, 59, 0.34)",
      nameColor: "#FFC355",
      roleColor: "#EE893B",
      mutedColor: "rgba(255, 255, 255, 0.76)",
      accentColor: "#009793",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "#EE893B",
      buttonPrimaryText: "#2C364D",
      buttonPrimaryBorder: "#2C364D",
      buttonSecondaryBg: "rgba(44, 54, 77, 0.86)",
      buttonSecondaryText: "#FFC355",
      buttonSecondaryBorder: "#009793",
      badgeText: "#2C364D",
      badgeBg: "#FFC355",
      badgeBorder: "2px solid #009793",
      topLineGradient: "linear-gradient(90deg, transparent, #009793, #FFC355, #EE893B, transparent)",
      avatarBg: "linear-gradient(135deg, #2C364D 0%, #009793 48%, #EE893B 100%)",
      avatarText: "#FFFFFF",
      avatarBorder: "2px solid #FFC355",
      cardBorderRadius: "24px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(255, 255, 255, 0.72)",
      scoreValueColor: "#FFC355",
      scoreBarFill: "linear-gradient(90deg, #009793, #FFC355, #EE893B)",
      scoreBarTrack: "rgba(0, 151, 147, 0.16)",
      scorePercentileColor: "#EE893B",
      cardShadow: "0 15px 35px rgba(44, 54, 77, 0.4), 0 0 20px rgba(238, 137, 59, 0.3)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(238,137,59,0) 0%, rgba(255,195,85,0.48) 48%, rgba(0,151,147,0.38) 52%, rgba(238,137,59,0) 100%)",
    },
    samarkand_heritage: {
      cardBg: "rgba(30, 77, 156, 0.92)",
      cardBgOverlay: "samarkand_heritage",
      surfaceBg: "rgba(20, 56, 116, 0.72)",
      cardBorder: "3px solid #A87E43",
      borderColor: "#A87E43",
      surfaceBorder: "1px solid rgba(168, 126, 67, 0.54)",
      dividerColor: "rgba(197, 160, 122, 0.44)",
      nameColor: "#FFFFFF",
      roleColor: "#E6C17A",
      mutedColor: "rgba(255, 255, 255, 0.72)",
      accentColor: "#208A85",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "rgba(32, 138, 133, 0.9)",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "#A87E43",
      buttonSecondaryBg: "rgba(197, 160, 122, 0.18)",
      buttonSecondaryText: "#FFFFFF",
      buttonSecondaryBorder: "#208A85",
      badgeText: "#1E4D9C",
      badgeBg: "#E6C17A",
      badgeBorder: "1.5px solid #208A85",
      topLineGradient: "linear-gradient(90deg, transparent, #208A85, #A87E43, #E6C17A, #208A85, transparent)",
      avatarBg: "linear-gradient(135deg, #1E4D9C 0%, #208A85 48%, #A87E43 100%)",
      avatarText: "#FFFFFF",
      avatarBorder: "2px solid #E6C17A",
      cardBorderRadius: "16px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "0.11em",
      scoreLabelColor: "rgba(255, 255, 255, 0.68)",
      scoreValueColor: "#E6C17A",
      scoreBarFill: "linear-gradient(90deg, #208A85, #A87E43, #E6C17A)",
      scoreBarTrack: "rgba(197, 160, 122, 0.18)",
      scorePercentileColor: "#C5A07A",
      cardShadow: "0 20px 45px rgba(29, 41, 57, 0.5), 0 0 25px rgba(168, 126, 67, 0.25)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(32,138,133,0) 0%, rgba(230,193,122,0.45) 48%, rgba(255,255,255,0.42) 52%, rgba(32,138,133,0) 100%)",
    },
    uzbekistan_35: {
      cardBg: "rgba(10, 25, 47, 0.84)",
      cardBgOverlay: "uzbekistan_35",
      surfaceBg: "rgba(10, 25, 47, 0.62)",
      cardBorder: "1px solid rgba(212, 175, 55, 0.62)",
      borderColor: "#D4AF37",
      surfaceBorder: "1px solid rgba(212, 175, 55, 0.48)",
      dividerColor: "rgba(212, 175, 55, 0.24)",
      nameColor: "#FFFFFF",
      roleColor: "#D4AF37",
      mutedColor: "rgba(255, 255, 255, 0.72)",
      accentColor: "#D4AF37",
      emailColor: "rgba(255, 255, 255, 0.84)",
      buttonPrimaryBg: "linear-gradient(135deg, rgba(212,175,55,0.22) 0%, rgba(212,175,55,0.08) 100%)",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "rgba(212,175,55,0.74)",
      buttonSecondaryBg: "rgba(10, 25, 47, 0.62)",
      buttonSecondaryText: "#FFFFFF",
      buttonSecondaryBorder: "rgba(212,175,55,0.5)",
      badgeText: "#0A192F",
      badgeBg: "linear-gradient(90deg, #D4AF37 0%, #FFF3A8 50%, #D4AF37 100%)",
      badgeBorder: "1px solid rgba(255, 255, 255, 0.35)",
      topLineGradient: "linear-gradient(90deg, transparent, #0092B3, #D4AF37, #1EB53A, transparent)",
      avatarBg: "radial-gradient(circle at 34% 28%, #FFFFFF 0%, #0092B3 42%, #0A192F 100%)",
      avatarText: "#FFFFFF",
      avatarBorder: "2px solid rgba(212,175,55,0.72)",
      cardBorderRadius: "16px",
      fontFamily: "'Montserrat', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "0.16em",
      scoreLabelColor: "rgba(255,255,255,0.72)",
      scoreValueColor: "#D4AF37",
      scoreBarFill: "linear-gradient(90deg, #0092B3, #D4AF37, #1EB53A)",
      scoreBarTrack: "rgba(255,255,255,0.16)",
      scorePercentileColor: "#D4AF37",
      cardShadow: "0 25px 50px rgba(0,0,0,0.6), 0 0 30px rgba(212,175,55,0.16), inset 0 0 15px rgba(212,175,55,0.1)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(212,175,55,0) 0%, rgba(255,243,168,0.42) 50%, rgba(212,175,55,0) 100%)",
    },
    uzbekistan_2d: {
      cardBg: "rgba(8, 18, 30, 0.78)",
      cardBgOverlay: "uzbekistan_2d",
      surfaceBg: "rgba(8, 18, 30, 0.5)",
      cardBorder: "1px solid rgba(212, 175, 55, 0.58)",
      borderColor: "#D4AF37",
      surfaceBorder: "1px solid rgba(212, 175, 55, 0.32)",
      dividerColor: "rgba(212, 175, 55, 0.22)",
      nameColor: "#F8FAFC",
      roleColor: "#D4AF37",
      mutedColor: "rgba(248, 250, 252, 0.7)",
      accentColor: "#D4AF37",
      emailColor: "rgba(248, 250, 252, 0.86)",
      buttonPrimaryBg: "linear-gradient(135deg, rgba(212,175,55,0.2), rgba(8,18,30,0.72))",
      buttonPrimaryText: "#F8FAFC",
      buttonPrimaryBorder: "rgba(212,175,55,0.58)",
      buttonSecondaryBg: "rgba(8, 18, 30, 0.54)",
      buttonSecondaryText: "#D4AF37",
      buttonSecondaryBorder: "rgba(212,175,55,0.42)",
      badgeText: "#D4AF37",
      badgeBg: "rgba(212, 175, 55, 0.1)",
      badgeBorder: "1px solid rgba(212, 175, 55, 0.45)",
      topLineGradient: "linear-gradient(90deg, transparent, rgba(0,153,181,0.5), rgba(212,175,55,0.9), rgba(30,181,58,0.5), transparent)",
      avatarBg: "linear-gradient(135deg, #08121E 0%, #0A192F 55%, #D4AF37 100%)",
      avatarText: "#D4AF37",
      avatarBorder: "1px solid rgba(212,175,55,0.72)",
      cardBorderRadius: "18px",
      fontFamily: "'Cinzel', 'Montserrat', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "0.18em",
      scoreLabelColor: "rgba(248,250,252,0.62)",
      scoreValueColor: "#D4AF37",
      scoreBarFill: "linear-gradient(90deg, rgba(0,153,181,0.6), #D4AF37, rgba(30,181,58,0.6))",
      scoreBarTrack: "rgba(248,250,252,0.1)",
      scorePercentileColor: "#D4AF37",
      cardShadow: "0 28px 70px rgba(0,0,0,0.58), 0 0 36px rgba(212,175,55,0.12), inset 0 1px 0 rgba(255,255,255,0.08)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(212,175,55,0) 0%, rgba(255,243,168,0.26) 50%, rgba(212,175,55,0) 100%)",
    },
    turtle_power: {
      cardBg: "repeating-linear-gradient(45deg, #4A7836, #4A7836 10px, #3f672e 10px, #3f672e 20px)",
      cardBgOverlay: "turtle_power",
      surfaceBg: "rgba(21, 29, 36, 0.76)",
      cardBorder: "4px solid #1E293B",
      borderColor: "#4A7836",
      surfaceBorder: "3px solid #1E293B",
      dividerColor: "rgba(30, 41, 59, 0.36)",
      nameColor: "#FFE600",
      roleColor: "#FFFFFF",
      mutedColor: "rgba(255, 255, 255, 0.78)",
      accentColor: "#C81D25",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "#C81D25",
      buttonPrimaryText: "#FFFFFF",
      buttonPrimaryBorder: "#1E293B",
      buttonSecondaryBg: "#1E293B",
      buttonSecondaryText: "#FFFFFF",
      buttonSecondaryBorder: "#FFE600",
      badgeText: "#1E293B",
      badgeBg: "#FFE600",
      badgeBorder: "2px solid #1E293B",
      topLineGradient: "linear-gradient(90deg, transparent, #FFE600, #C81D25, #4A7836, transparent)",
      avatarBg: "radial-gradient(circle at 34% 28%, #FFE600, #C81D25 34%, #4A7836 66%, #1E293B)",
      avatarText: "#FFFFFF",
      avatarBorder: "3px solid #1E293B",
      cardBorderRadius: "24px",
      fontFamily: "'Permanent Marker', 'Impact', 'Arial Black', cursive",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "#FFFFFF",
      scoreValueColor: "#FFE600",
      scoreBarFill: "linear-gradient(90deg, #FFE600, #C81D25, #4A7836)",
      scoreBarTrack: "rgba(30, 41, 59, 0.16)",
      scorePercentileColor: "#C81D25",
      cardShadow: "12px 12px 0px #1E293B, 0 0 30px rgba(74, 120, 54, 0.6)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(200,29,37,0) 0%, rgba(255,230,0,0.55) 48%, rgba(255,255,255,0.45) 52%, rgba(200,29,37,0) 100%)",
    },
    egypt_nile: {
      cardBg: "linear-gradient(rgba(26, 54, 93, 0.88), rgba(26, 54, 93, 0.96))",
      cardBgOverlay: "egypt_nile",
      surfaceBg: "rgba(15, 36, 66, 0.72)",
      cardBorder: "4px solid #E6A141",
      borderColor: "#E6A141",
      surfaceBorder: "2px solid rgba(230, 161, 65, 0.54)",
      dividerColor: "rgba(230, 161, 65, 0.4)",
      nameColor: "#E6A141",
      roleColor: "#F5D18B",
      mutedColor: "rgba(245, 209, 139, 0.76)",
      accentColor: "#1E5E4A",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "linear-gradient(135deg, #E6A141 0%, #b3741b 100%)",
      buttonPrimaryText: "#1A365D",
      buttonPrimaryBorder: "#1A365D",
      buttonSecondaryBg: "rgba(26, 54, 93, 0.78)",
      buttonSecondaryText: "#E6A141",
      buttonSecondaryBorder: "#E6A141",
      badgeText: "#1A365D",
      badgeBg: "#E6A141",
      badgeBorder: "2px solid #1A365D",
      topLineGradient: "linear-gradient(90deg, transparent, #E6A141, #8FA5C7, #E6A141, transparent)",
      avatarBg: "radial-gradient(circle at 35% 25%, #E6A141, #1E5E4A 42%, #1A365D 72%)",
      avatarText: "#F5D18B",
      avatarBorder: "3px solid #E6A141",
      cardBorderRadius: "18px",
      fontFamily: "'Comfortaa', 'Sora', 'Inter', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.14em",
      scoreLabelColor: "rgba(245, 209, 139, 0.78)",
      scoreValueColor: "#E6A141",
      scoreBarFill: "linear-gradient(90deg, #E6A141, #8FA5C7, #1E5E4A)",
      scoreBarTrack: "rgba(230, 161, 65, 0.18)",
      scorePercentileColor: "#8FA5C7",
      cardShadow: "0 25px 50px rgba(0, 0, 0, 0.5), 0 0 22px rgba(230, 161, 65, 0.22)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(230,161,65,0) 0%, rgba(255,255,255,0.45) 50%, rgba(230,161,65,0) 100%)",
    },
    kawaii_kitty: {
      cardBg: "#FFFFFF",
      cardBgOverlay: "kawaii_kitty",
      surfaceBg: "#FFF0F2",
      cardBorder: "4px solid #1E1E1E",
      borderColor: "#FF6B8B",
      surfaceBorder: "3px solid #1E1E1E",
      dividerColor: "rgba(255, 107, 139, 0.34)",
      nameColor: "#FF6B8B",
      roleColor: "#1E1E1E",
      mutedColor: "rgba(30, 30, 30, 0.72)",
      accentColor: "#FF6B8B",
      emailColor: "#1E1E1E",
      buttonPrimaryBg: "#FFF0F2",
      buttonPrimaryText: "#b52450",
      buttonPrimaryBorder: "#1E1E1E",
      buttonSecondaryBg: "#FFFFFF",
      buttonSecondaryText: "#b52450",
      buttonSecondaryBorder: "#1E1E1E",
      badgeText: "#1E1E1E",
      badgeBg: "#FFB2BF",
      badgeBorder: "3px solid #1E1E1E",
      topLineGradient: "linear-gradient(90deg, transparent, #FFB2BF, #FF6B8B, #FFB2BF, transparent)",
      avatarBg: "radial-gradient(circle at 35% 25%, #FFFFFF, #FFB2BF 42%, #FF6B8B 72%)",
      avatarText: "#1E1E1E",
      avatarBorder: "4px solid #1E1E1E",
      cardBorderRadius: "32px",
      fontFamily: "'Fredoka', 'Sora', 'Inter', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.08em",
      scoreLabelColor: "rgba(30, 30, 30, 0.72)",
      scoreValueColor: "#FF6B8B",
      scoreBarFill: "linear-gradient(90deg, #FFB2BF, #FF6B8B)",
      scoreBarTrack: "rgba(255, 178, 191, 0.32)",
      scorePercentileColor: "#FF6B8B",
      cardShadow: "0 12px 0px #FF8CA3, 0 20px 30px rgba(255, 140, 163, 0.4)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,240,242,0) 0%, rgba(255,255,255,0.72) 50%, rgba(255,240,242,0) 100%)",
    },
    snow_leopard: {
      cardBg: "rgba(248, 250, 252, 0.85)",
      cardBgOverlay: "snow_leopard",
      surfaceBg: "rgba(226, 232, 240, 0.78)",
      cardBorder: "2px solid rgba(255, 255, 255, 0.72)",
      borderColor: "#CBD5E1",
      surfaceBorder: "1px solid rgba(203, 213, 225, 0.74)",
      dividerColor: "rgba(148, 163, 184, 0.32)",
      nameColor: "#0F172A",
      roleColor: "#475569",
      mutedColor: "rgba(30, 41, 59, 0.66)",
      accentColor: "#94A3B8",
      emailColor: "#1E293B",
      buttonPrimaryBg: "linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 100%)",
      buttonPrimaryText: "#0F172A",
      buttonPrimaryBorder: "#CBD5E1",
      buttonSecondaryBg: "rgba(226, 232, 240, 0.8)",
      buttonSecondaryText: "#1E293B",
      buttonSecondaryBorder: "#CBD5E1",
      badgeText: "#0F172A",
      badgeBg: "rgba(255, 255, 255, 0.84)",
      badgeBorder: "1px solid rgba(148, 163, 184, 0.52)",
      topLineGradient: "linear-gradient(90deg, transparent, #CBD5E1, #FFFFFF, #94A3B8, transparent)",
      avatarBg: "radial-gradient(circle at 34% 28%, #FFFFFF 0%, #CBD5E1 42%, #64748B 100%)",
      avatarText: "#0F172A",
      avatarBorder: "2px solid rgba(255, 255, 255, 0.78)",
      cardBorderRadius: "24px",
      fontFamily: "'Sora', 'Inter', 'Segoe UI', sans-serif",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.1em",
      scoreLabelColor: "rgba(30, 41, 59, 0.62)",
      scoreValueColor: "#0F172A",
      scoreBarFill: "linear-gradient(90deg, #94A3B8, #FFFFFF, #CBD5E1)",
      scoreBarTrack: "rgba(148, 163, 184, 0.2)",
      scorePercentileColor: "#475569",
      cardShadow: "0 15px 35px rgba(15, 23, 42, 0.1), inset 0 0 15px rgba(255, 255, 255, 0.6)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.76) 50%, rgba(255,255,255,0) 100%)",
    },
    sakura_blossom: {
      cardBg: "rgba(253, 250, 242, 0.93)",
      cardBgOverlay: "sakura_blossom",
      surfaceBg: "rgba(255, 255, 255, 0.48)",
      cardBorder: "1px solid rgba(211, 162, 151, 0.5)",
      borderColor: "#D3A297",
      surfaceBorder: "1px solid rgba(211, 162, 151, 0.38)",
      dividerColor: "rgba(200, 92, 92, 0.2)",
      nameColor: "#1F1412",
      roleColor: "#B04B4B",
      mutedColor: "rgba(31, 20, 18, 0.66)",
      accentColor: "#FF8397",
      emailColor: "#1F1412",
      buttonPrimaryBg: "linear-gradient(135deg, #FFB5C2 0%, #FF8397 100%)",
      buttonPrimaryText: "#1F1412",
      buttonPrimaryBorder: "rgba(211, 162, 151, 0.72)",
      buttonSecondaryBg: "rgba(253, 250, 242, 0.72)",
      buttonSecondaryText: "#1F1412",
      buttonSecondaryBorder: "rgba(211, 162, 151, 0.58)",
      badgeText: "#1F1412",
      badgeBg: "rgba(255, 181, 194, 0.76)",
      badgeBorder: "1px solid rgba(211, 162, 151, 0.68)",
      topLineGradient: "linear-gradient(90deg, transparent, #D2A298, #FF8397, #D2A298, transparent)",
      avatarBg: "linear-gradient(135deg, #1F1412 0%, #B04B4B 58%, #FFB5C2 100%)",
      avatarText: "#FDFAF2",
      avatarBorder: "1px solid rgba(211, 162, 151, 0.78)",
      cardBorderRadius: "30px",
      fontFamily: "'Cormorant Garamond', 'Iowan Old Style', 'Times New Roman', serif",
      nameFontStyle: "normal",
      nameFontWeight: "700",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(31, 20, 18, 0.62)",
      scoreValueColor: "#B04B4B",
      scoreBarFill: "linear-gradient(90deg, #D2A298, #FF8397)",
      scoreBarTrack: "rgba(211, 162, 151, 0.18)",
      scorePercentileColor: "#B04B4B",
      cardShadow: "0 22px 54px rgba(91, 61, 51, 0.16)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,142,158,0) 0%, rgba(255,255,255,0.45) 50%, rgba(255,142,158,0) 100%)",
    },
    starry_night: {
      cardBg: "rgba(12, 26, 48, 0.94)",
      cardBgOverlay: "starry_night",
      surfaceBg: "rgba(15, 22, 38, 0.72)",
      cardBorder: "1px solid rgba(245, 199, 26, 0.25)",
      borderColor: "#213D68",
      surfaceBorder: "1px solid rgba(245, 199, 26, 0.28)",
      dividerColor: "rgba(245, 199, 26, 0.24)",
      nameColor: "#FFF4D0",
      roleColor: "#ECC128",
      mutedColor: "rgba(255, 244, 208, 0.68)",
      accentColor: "#FFD500",
      emailColor: "#FFF4D0",
      buttonPrimaryBg: "linear-gradient(135deg, #ECC128 0%, #FFD500 100%)",
      buttonPrimaryText: "#0C1A30",
      buttonPrimaryBorder: "rgba(245, 199, 26, 0.62)",
      buttonSecondaryBg: "rgba(11, 25, 44, 0.72)",
      buttonSecondaryText: "#FFF4D0",
      buttonSecondaryBorder: "rgba(245, 199, 26, 0.42)",
      badgeText: "#0C1A30",
      badgeBg: "#FFD500",
      badgeBorder: "1px solid rgba(255, 244, 208, 0.48)",
      topLineGradient: "linear-gradient(90deg, transparent, #213D68, #ECC128, #FFD500, transparent)",
      avatarBg: "radial-gradient(circle at 38% 26%, #FFF4D0, #ECC128 34%, #0C1A30 100%)",
      avatarText: "#0C1A30",
      avatarBorder: "1px solid rgba(245, 199, 26, 0.52)",
      cardBorderRadius: "30px",
      fontFamily: "'Cormorant Garamond', 'Iowan Old Style', 'Times New Roman', serif",
      nameFontStyle: "normal",
      nameFontWeight: "800",
      roleLetterSpacing: "0.12em",
      scoreLabelColor: "rgba(255, 244, 208, 0.66)",
      scoreValueColor: "#FFD500",
      scoreBarFill: "linear-gradient(90deg, #213D68, #ECC128, #FFD500)",
      scoreBarTrack: "rgba(255, 244, 208, 0.12)",
      scorePercentileColor: "#ECC128",
      cardShadow: "0 0 30px rgba(15, 22, 38, 0.8), inset 0 0 15px rgba(245, 199, 26, 0.05)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,215,0,0) 0%, rgba(255,245,209,0.42) 50%, rgba(255,215,0,0) 100%)",
    },
    velours: {
      cardBg: "linear-gradient(165deg, #2d0a12 0%, #2a0911 52%, #380d18 100%)",
      cardBgOverlay: "velvet_weave",
      surfaceBg: "#14040a",
      cardBorder: "1px solid #5a1828",
      surfaceBorder: "1px solid #4a1220",
      dividerColor: "#5a1828",
      nameColor: "#f5e8e8",
      roleColor: "#d8b6bf",
      mutedColor: "#b58a94",
      accentColor: "#c9a55a",
      emailColor: "#e6cfd4",
      buttonPrimaryBg: "linear-gradient(135deg, #5a1828, #3a0e18)",
      buttonPrimaryText: "#f5e8e8",
      buttonPrimaryBorder: "#8b2a3a",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#d9be82",
      buttonSecondaryBorder: "rgba(201, 165, 90, 0.44)",
      badgeText: "#c9a55a",
      badgeBg: "transparent",
      badgeBorder: "1px solid rgba(201, 165, 90, 0.26)",
      topLineGradient: "linear-gradient(90deg, transparent, rgba(201, 165, 90, 0.5), transparent)",
      avatarBg: "linear-gradient(135deg, #3a0e18, #220609)",
      avatarText: "#c9a55a",
      avatarBorder: "2px solid rgba(201, 165, 90, 0.19)",
      cardBorderRadius: "22px",
      fontFamily: "'Cormorant Garamond', 'Iowan Old Style', 'Times New Roman', serif",
      nameFontStyle: "normal",
      nameFontWeight: "600",
      roleLetterSpacing: "1.4px",
      scoreLabelColor: "#c9a0a9",
      scoreValueColor: "#f5e8e8",
      scoreBarFill: "#c9a55a",
      scoreBarTrack: "#3a0e18",
      scorePercentileColor: "#c9a0a9",
      cardShadow: "0 18px 44px rgba(24, 3, 9, 0.62)",
      buttonShineGradient: "none",
    },
    graffiti_neon: createGraffitiTheme(),
    graffiti: {
      cardBg: "#0c0c0e",
      cardBgOverlay: "graffiti",
      surfaceBg: "rgba(0, 0, 0, 0.72)",
      cardBorder: "4px solid #EC4899",
      borderColor: "#EC4899",
      surfaceBorder: "3px dashed #FFE600",
      dividerColor: "rgba(236, 72, 153, 0.42)",
      nameColor: "#FFE600",
      roleColor: "#FFE600",
      mutedColor: "rgba(255, 255, 255, 0.72)",
      accentColor: "#EC4899",
      emailColor: "#FFFFFF",
      buttonPrimaryBg: "transparent",
      buttonPrimaryText: "#EC4899",
      buttonPrimaryBorder: "#FFE600",
      buttonSecondaryBg: "transparent",
      buttonSecondaryText: "#EC4899",
      buttonSecondaryBorder: "#FFE600",
      badgeText: "#000000",
      badgeBg: "#FFE600",
      badgeBorder: "3px solid #EC4899",
      topLineGradient: "linear-gradient(90deg, transparent, #FFE600, #EC4899, #FFE600, transparent)",
      avatarBg: "linear-gradient(135deg, #0c0c0e 0%, #EC4899 55%, #FFE600 100%)",
      avatarText: "#FFFFFF",
      avatarBorder: "3px solid #000000",
      cardBorderRadius: "12px",
      fontFamily: "'Sedgwick Ave Display', 'Impact', 'Arial Black', cursive",
      nameFontStyle: "normal",
      nameFontWeight: "900",
      roleLetterSpacing: "0.14em",
      scoreLabelColor: "#FFE600",
      scoreValueColor: "#FFFFFF",
      scoreBarFill: "linear-gradient(90deg, #FFE600, #EC4899)",
      scoreBarTrack: "rgba(255, 255, 255, 0.14)",
      scorePercentileColor: "#EC4899",
      cardShadow: "0 0 30px rgba(236, 72, 153, 0.6), inset 0 0 20px rgba(254, 230, 0, 0.2)",
      buttonShineGradient:
        "linear-gradient(90deg, rgba(255,230,0,0) 0%, rgba(255,255,255,0.58) 48%, rgba(236,72,153,0.38) 52%, rgba(255,230,0,0) 100%)",
    },
    heritage_crest: createMonochromeTheme({
      surfaceBg: "#ffe6f0",
      base: "#ffc6dd",
      deep: "#fff5f9",
      accent: "#ff6fae",
      text: "#6d2447",
      role: "#b34d78",
      muted: "#c97899",
      buttonText: "#fff7fb",
      badgeText: "#9d3b66",
      border: "#ff9fca",
      isLight: true,
    }),
    ivory_tennis: createMonochromeTheme({
      surfaceBg: "#15171c",
      base: "#2b2f36",
      deep: "#050608",
      accent: "#f0c84b",
      text: "#f4f4f5",
      role: "#b8bdc6",
      muted: "#858b96",
      buttonText: "#07080a",
      badgeText: "#f0c84b",
      border: "#3d424c",
    }),
    grand_slam_clay: createMonochromeTheme({
      surfaceBg: "#123b86",
      base: "#cf1f2d",
      deep: "#0a1f4d",
      accent: "#6bb7ff",
      text: "#ffffff",
      role: "#cfe4ff",
      muted: "#8fb8ea",
      buttonText: "#ffffff",
      badgeText: "#d7eaff",
      border: "#224b9c",
    }),
    racing_green: createMonochromeTheme({
      surfaceBg: "#ffeaf3",
      base: "#ffc8df",
      deep: "#f5f9ff",
      accent: "#8ab7ff",
      text: "#6a2a4b",
      role: "#956082",
      muted: "#ba7fa0",
      buttonText: "#ffffff",
      badgeText: "#7f4a73",
      border: "#ffb7d1",
      isLight: true,
    }),
    polo_navy: createMonochromeTheme({
      surfaceBg: "#0a3a52",
      base: "#082033",
      deep: "#061422",
      accent: "#4df7ff",
      text: "#eaffff",
      role: "#91f8ff",
      muted: "#65b9cf",
      buttonText: "#041019",
      badgeText: "#9ffaff",
      border: "#1d6f87",
    }),
    alpine_ski: createMonochromeTheme({
      surfaceBg: "#f3f5ff",
      base: "#d8c7ff",
      deep: "#fff8fe",
      accent: "#74d9ff",
      text: "#4a3f7a",
      role: "#7562a8",
      muted: "#8b7fb8",
      buttonText: "#ffffff",
      badgeText: "#6d5ea0",
      border: "#c7b5ff",
      isLight: true,
    }),
    boxing_legend: createMonochromeTheme({
      surfaceBg: "#6f1c08",
      base: "#d94818",
      deep: "#2b0900",
      accent: "#ffd15a",
      text: "#fff5e8",
      role: "#ffd0a4",
      muted: "#e99569",
      buttonText: "#2b0900",
      badgeText: "#ffe0a0",
      border: "#a43512",
    }),
    basketball_court: createMonochromeTheme({
      surfaceBg: "#4d1457",
      base: "#cf2b9f",
      deep: "#180821",
      accent: "#61f7ff",
      text: "#fff3fb",
      role: "#ffd1f1",
      muted: "#d889c6",
      buttonText: "#180821",
      badgeText: "#bffcff",
      border: "#9933a8",
    }),
    football_pitch: createMonochromeTheme({
      surfaceBg: "#0b5845",
      base: "#1ba879",
      deep: "#07251d",
      accent: "#a8ffd6",
      text: "#f0fff8",
      role: "#c9ffe7",
      muted: "#8ad9bb",
      buttonText: "#06241b",
      badgeText: "#d8ffef",
      border: "#35bd8e",
    }),
    olympic_gold: createMonochromeTheme({
      surfaceBg: "#3a176b",
      base: "#6732bd",
      deep: "#180825",
      accent: "#ffd36e",
      text: "#fff6d8",
      role: "#e7d4ff",
      muted: "#b99ee8",
      buttonText: "#1b0d25",
      badgeText: "#ffe6a6",
      border: "#8b61d8",
    }),
    anime_blush: createMonochromeTheme({
      surfaceBg: "#ffe6f4",
      base: "#ff9ed1",
      deep: "#fff1fa",
      accent: "#a874ff",
      text: "#69264d",
      role: "#a54b7b",
      muted: "#c66f9a",
      buttonText: "#ffffff",
      badgeText: "#873c68",
      border: "#ff8fc7",
      isLight: true,
    }),
    cheetah_spots: createMonochromeTheme({
      surfaceBg: "#b66a20",
      base: "#f5c46b",
      deep: "#5a2b0d",
      accent: "#2b1608",
      text: "#fff0cf",
      role: "#ffe2a6",
      muted: "#d8984e",
      buttonText: "#fff4d8",
      badgeText: "#ffe3a6",
      border: "#7b3f13",
    }),
    serpent_scale: createMonochromeTheme({
      surfaceBg: "#0b2a1a",
      base: "#155332",
      deep: "#07190f",
      accent: "#8ee6a8",
      text: "#ecfff1",
      role: "#b7f6c4",
      muted: "#7fcf93",
      buttonText: "#06160d",
      badgeText: "#caffd4",
      border: "#236f43",
    }),
    color_red: createMonochromeTheme({
      surfaceBg: "#5d0d18",
      base: "#8e1627",
      deep: "#3c0710",
      accent: "#ff6b85",
      text: "#fff2f5",
      role: "#ffc5d1",
      muted: "#ff9eb1",
      buttonText: "#2b050c",
      badgeText: "#ffd2db",
      border: "#8f2438",
    }),
    color_orange: createMonochromeTheme({
      surfaceBg: "#7b3403",
      base: "#c85600",
      deep: "#4f2100",
      accent: "#ffb957",
      text: "#fff4e5",
      role: "#ffd39d",
      muted: "#f5bd6d",
      buttonText: "#301200",
      badgeText: "#ffe0b8",
      border: "#aa4f10",
    }),
    color_yellow: createMonochromeTheme({
      surfaceBg: "#8b6a07",
      base: "#d1a800",
      deep: "#5f4600",
      accent: "#fff3a6",
      text: "#fffbea",
      role: "#ffefb7",
      muted: "#e5ce6e",
      buttonText: "#332500",
      buttonSecondaryText: "#332500",
      badgeText: "#fff7c5",
      border: "#b18f12",
      isLight: true,
    }),
    color_green: createMonochromeTheme({
      surfaceBg: "#145726",
      base: "#1f8f47",
      deep: "#0d3317",
      accent: "#b4ff82",
      text: "#f2fff4",
      role: "#d7ffd5",
      muted: "#a7e0a7",
      buttonText: "#0d2814",
      badgeText: "#d8ffcc",
      border: "#2a7d44",
    }),
    color_teal: createMonochromeTheme({
      surfaceBg: "#0b4e54",
      base: "#0f8c93",
      deep: "#072f33",
      accent: "#91f8ff",
      text: "#ecffff",
      role: "#c6fbff",
      muted: "#9ad6da",
      buttonText: "#07282c",
      badgeText: "#c8feff",
      border: "#17727a",
    }),
    color_blue: createMonochromeTheme({
      surfaceBg: "#123d8a",
      base: "#1d63d6",
      deep: "#0b234d",
      accent: "#8fc8ff",
      text: "#eef6ff",
      role: "#cde3ff",
      muted: "#9bbbe5",
      buttonText: "#0b1f3f",
      badgeText: "#d4e8ff",
      border: "#2d5ea8",
    }),
    color_purple: createMonochromeTheme({
      surfaceBg: "#5b2290",
      base: "#7a2fca",
      deep: "#33124f",
      accent: "#d6adff",
      text: "#fbf4ff",
      role: "#ecd7ff",
      muted: "#c8a7e8",
      buttonText: "#241036",
      badgeText: "#f0dfff",
      border: "#6d3ba8",
    }),
    color_pink: createMonochromeTheme({
      surfaceBg: "#8a235f",
      base: "#d53c84",
      deep: "#57163b",
      accent: "#ffb6dc",
      text: "#fff3f9",
      role: "#ffd3e8",
      muted: "#f0aad0",
      buttonText: "#360d22",
      badgeText: "#ffdced",
      border: "#ab3d72",
    }),
  };

  const EMOJI_BACKGROUND_VIEWBOX_WIDTH = 360;
  const EMOJI_BACKGROUND_VIEWBOX_HEIGHT = 280;
  const EMOJI_BACKGROUND_AVATAR_HOLE = { cx: 180, cy: 104, r: 58 };
  const EMOJI_BACKGROUND_TEXT_HOLE = { cx: 180, cy: 190, rx: 118, ry: 42 };
  const EMOJI_BACKGROUND_PACK_LAYOUTS = {
    ghosts: {
      smallCount: 18,
      accentCount: 8,
      largeCount: 5,
      blobCount: 8,
      smallSize: [10, 15],
      accentSize: [13, 18],
      largeSize: [18, 24],
      blobRadius: [12, 22],
      rotation: [-8, 8],
    },
    stars: {
      smallCount: 20,
      accentCount: 9,
      largeCount: 6,
      blobCount: 4,
      smallSize: [9, 14],
      accentSize: [12, 18],
      largeSize: [16, 22],
      blobRadius: [10, 18],
      rotation: [-14, 14],
    },
    lightning: {
      smallCount: 16,
      accentCount: 8,
      largeCount: 5,
      blobCount: 4,
      smallSize: [10, 16],
      accentSize: [14, 20],
      largeSize: [18, 25],
      blobRadius: [11, 20],
      rotation: [-22, 22],
    },
    crowns: {
      smallCount: 18,
      accentCount: 8,
      largeCount: 6,
      blobCount: 5,
      smallSize: [12, 17],
      accentSize: [15, 21],
      largeSize: [20, 26],
      blobRadius: [10, 18],
      rotation: [-8, 8],
    },
    webs: {
      smallCount: 12,
      accentCount: 7,
      largeCount: 6,
      blobCount: 0,
      smallSize: [13, 18],
      accentSize: [18, 24],
      largeSize: [24, 32],
      blobRadius: [0, 0],
      rotation: [-10, 10],
    },
    hearts: {
      smallCount: 17,
      accentCount: 8,
      largeCount: 5,
      blobCount: 6,
      smallSize: [10, 15],
      accentSize: [13, 19],
      largeSize: [18, 24],
      blobRadius: [10, 18],
      rotation: [-16, 16],
    },
  };
  const EMOJI_BACKGROUND_PACK_SYMBOLS = {
    ghosts: `
      <path fill="currentColor" d="M24 5.5c-8.7 0-15.5 6.8-15.5 15.6V40l5.3-4.1 4.2 4.1 5.1-4.7 4.8 4.7 4.4-4.1 5.3 4.1V21.1C39.5 12.3 32.7 5.5 24 5.5Zm-5.5 16a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4Zm11 0a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4Z"/>
    `,
    stars: `
      <path fill="currentColor" d="m24 6.5 4.9 10.2 11.3 1.6-8.2 7.9 1.9 11.3L24 32.2l-9.9 5.3 1.9-11.3-8.2-7.9 11.3-1.6L24 6.5Z"/>
      <circle cx="11" cy="11" r="2.2" fill="currentColor" opacity="0.72"/>
      <circle cx="37" cy="15" r="1.8" fill="currentColor" opacity="0.58"/>
    `,
    lightning: `
      <path fill="currentColor" d="M28 4 11 26.5h11.2L18 44l19-24.6H25.8L28 4Z"/>
    `,
    crowns: `
      <path d="M8 34h32L36 15l-8 7-4-11-4 11-8-7-4 19Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M12 38h24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="12" cy="14" r="2.1" fill="currentColor"/>
      <circle cx="24" cy="9.5" r="2.1" fill="currentColor"/>
      <circle cx="36" cy="14" r="2.1" fill="currentColor"/>
    `,
    webs: `
      <circle cx="24" cy="24" r="16" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="24" cy="24" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M24 8v32M8 24h32M13 13l22 22M35 13 13 35" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `,
    hearts: `
      <path fill="currentColor" d="M24 38 9 24.4C5.8 21.5 4 18.3 4 14.8 4 9.9 7.9 6 12.8 6c3.1 0 6 1.4 7.9 3.8C22.6 7.4 25.5 6 28.6 6 33.5 6 37.4 9.9 37.4 14.8c0 3.5-1.8 6.7-5 9.6L24 38Z"/>
    `,
  };

  const EMOJI_BACKGROUND_ZONES = {
    top: {
      xMin: -26,
      xMax: EMOJI_BACKGROUND_VIEWBOX_WIDTH - 10,
      yMin: -14,
      yMax: 92,
    },
    left: {
      xMin: -28,
      xMax: 78,
      yMin: 36,
      yMax: EMOJI_BACKGROUND_VIEWBOX_HEIGHT - 28,
    },
    right: {
      xMin: EMOJI_BACKGROUND_VIEWBOX_WIDTH - 78,
      xMax: EMOJI_BACKGROUND_VIEWBOX_WIDTH + 24,
      yMin: 36,
      yMax: EMOJI_BACKGROUND_VIEWBOX_HEIGHT - 28,
    },
    bottom: {
      xMin: -8,
      xMax: EMOJI_BACKGROUND_VIEWBOX_WIDTH - 20,
      yMin: EMOJI_BACKGROUND_VIEWBOX_HEIGHT - 78,
      yMax: EMOJI_BACKGROUND_VIEWBOX_HEIGHT + 16,
    },
    field: {
      xMin: 20,
      xMax: EMOJI_BACKGROUND_VIEWBOX_WIDTH - 44,
      yMin: 22,
      yMax: EMOJI_BACKGROUND_VIEWBOX_HEIGHT - 24,
    },
  };

  const EMOJI_BACKGROUND_ZONE_WEIGHTS = {
    small: [
      ["top", 0.36],
      ["left", 0.22],
      ["right", 0.22],
      ["bottom", 0.12],
      ["field", 0.08],
    ],
    accent: [
      ["top", 0.28],
      ["left", 0.24],
      ["right", 0.24],
      ["bottom", 0.1],
      ["field", 0.14],
    ],
    large: [
      ["left", 0.34],
      ["right", 0.34],
      ["top", 0.16],
      ["bottom", 0.08],
      ["field", 0.08],
    ],
    blob: [
      ["top", 0.24],
      ["left", 0.28],
      ["right", 0.28],
      ["bottom", 0.12],
      ["field", 0.08],
    ],
  };

  function hashStringSeed(value) {
    const input = String(value || "emoji-pack");
    let hash = 2166136261;
    for (let index = 0; index < input.length; index += 1) {
      hash ^= input.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function createSeededRandom(seedValue) {
    let state = hashStringSeed(seedValue) || 1;
    return () => {
      state += 0x6d2b79f5;
      let result = Math.imul(state ^ (state >>> 15), 1 | state);
      result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomBetween(rng, min, max) {
    return min + (max - min) * rng();
  }

  function roundCoordinate(value) {
    return Number(value.toFixed(1));
  }

  function roundOpacity(value) {
    return Number(value.toFixed(3));
  }

  function pickWeightedZone(rng, weights) {
    const pool = Array.isArray(weights) && weights.length > 0 ? weights : EMOJI_BACKGROUND_ZONE_WEIGHTS.small;
    const total = pool.reduce((sum, [, weight]) => sum + Number(weight || 0), 0) || 1;
    let cursor = rng() * total;
    for (const [zoneKey, weightValue] of pool) {
      cursor -= Number(weightValue || 0);
      if (cursor <= 0) {
        return EMOJI_BACKGROUND_ZONES[zoneKey] || EMOJI_BACKGROUND_ZONES.top;
      }
    }
    const fallbackZone = pool[pool.length - 1]?.[0];
    return EMOJI_BACKGROUND_ZONES[fallbackZone] || EMOJI_BACKGROUND_ZONES.top;
  }

  function intersectsEmojiHole(centerX, centerY, radius = 0) {
    const avatarDx = centerX - EMOJI_BACKGROUND_AVATAR_HOLE.cx;
    const avatarDy = centerY - EMOJI_BACKGROUND_AVATAR_HOLE.cy;
    if (avatarDx * avatarDx + avatarDy * avatarDy < (EMOJI_BACKGROUND_AVATAR_HOLE.r + radius) ** 2) {
      return true;
    }
    const textDx = (centerX - EMOJI_BACKGROUND_TEXT_HOLE.cx) / Math.max(1, EMOJI_BACKGROUND_TEXT_HOLE.rx + radius * 0.82);
    const textDy = (centerY - EMOJI_BACKGROUND_TEXT_HOLE.cy) / Math.max(1, EMOJI_BACKGROUND_TEXT_HOLE.ry + radius * 0.58);
    return textDx * textDx + textDy * textDy < 1;
  }

  function collidesWithPlacedItems(placedItems, centerX, centerY, visualSize, spacingFactor = 0.44) {
    return placedItems.some((item) => {
      const dx = item.cx - centerX;
      const dy = item.cy - centerY;
      const minDistance = item.size * 0.46 + visualSize * spacingFactor;
      return dx * dx + dy * dy < minDistance * minDistance;
    });
  }

  function createProceduralEmojiItems(rng, layout, typeKey, placedItems) {
    const countKey = `${typeKey}Count`;
    const sizeKey = `${typeKey}Size`;
    const count = Math.max(0, Number(layout?.[countKey] || 0));
    const sizeRange = Array.isArray(layout?.[sizeKey]) ? layout[sizeKey] : [12, 18];
    const [minSize, maxSize] = sizeRange;
    const weights = EMOJI_BACKGROUND_ZONE_WEIGHTS[typeKey] || EMOJI_BACKGROUND_ZONE_WEIGHTS.small;
    const items = [];
    const maxAttempts = Math.max(20, count * 28);
    const baseOpacity =
      typeKey === "small" ? [0.08, 0.19] : typeKey === "accent" ? [0.06, 0.13] : [0.035, 0.08];
    const spacingFactor = typeKey === "small" ? 0.4 : typeKey === "accent" ? 0.46 : 0.54;
    const rotationRange = Array.isArray(layout?.rotation) ? layout.rotation : [-10, 10];

    for (let attempt = 0; attempt < maxAttempts && items.length < count; attempt += 1) {
      const zone = pickWeightedZone(rng, weights);
      const size = randomBetween(rng, minSize, maxSize);
      const x = randomBetween(rng, zone.xMin, zone.xMax);
      const y = randomBetween(rng, zone.yMin, zone.yMax);
      const centerX = x + size / 2;
      const centerY = y + size / 2;
      if (intersectsEmojiHole(centerX, centerY, size * 0.64)) {
        continue;
      }
      if (collidesWithPlacedItems(placedItems, centerX, centerY, size, spacingFactor)) {
        continue;
      }
      const rotate =
        typeKey === "large" && rng() > 0.6
          ? 0
          : randomBetween(rng, rotationRange[0], rotationRange[1]);
      const opacity = randomBetween(rng, baseOpacity[0], baseOpacity[1]);
      items.push({
        x: roundCoordinate(x),
        y: roundCoordinate(y),
        size: roundCoordinate(size),
        opacity: roundOpacity(opacity),
        rotate: Math.abs(rotate) < 1 ? 0 : roundCoordinate(rotate),
      });
      placedItems.push({ cx: centerX, cy: centerY, size });
    }

    return items;
  }

  function createProceduralEmojiBlobs(rng, layout, placedItems) {
    const count = Math.max(0, Number(layout?.blobCount || 0));
    if (!count) {
      return [];
    }
    const [minRadius, maxRadius] = Array.isArray(layout?.blobRadius) ? layout.blobRadius : [10, 18];
    const weights = EMOJI_BACKGROUND_ZONE_WEIGHTS.blob;
    const blobs = [];
    const maxAttempts = Math.max(16, count * 24);

    for (let attempt = 0; attempt < maxAttempts && blobs.length < count; attempt += 1) {
      const zone = pickWeightedZone(rng, weights);
      const radius = randomBetween(rng, minRadius, maxRadius);
      const centerX = randomBetween(rng, zone.xMin + radius, zone.xMax + radius * 0.5);
      const centerY = randomBetween(rng, zone.yMin + radius, zone.yMax + radius * 0.5);
      if (intersectsEmojiHole(centerX, centerY, radius * 1.18)) {
        continue;
      }
      if (collidesWithPlacedItems(placedItems, centerX, centerY, radius * 2, 0.7)) {
        continue;
      }
      const opacity = randomBetween(rng, 0.016, 0.038);
      blobs.push({
        cx: roundCoordinate(centerX),
        cy: roundCoordinate(centerY),
        r: roundCoordinate(radius),
        opacity: roundOpacity(opacity),
      });
      placedItems.push({ cx: centerX, cy: centerY, size: radius * 2 });
    }

    return blobs;
  }

  function buildEmojiBackgroundScene(packKey, seedInput) {
    const layout = EMOJI_BACKGROUND_PACK_LAYOUTS[packKey] || EMOJI_BACKGROUND_PACK_LAYOUTS.ghosts;
    const rng = createSeededRandom(`emoji-background:${packKey}:${seedInput || "default"}`);
    const placedItems = [];
    const small = createProceduralEmojiItems(rng, layout, "small", placedItems);
    const accent = createProceduralEmojiItems(rng, layout, "accent", placedItems);
    const large = createProceduralEmojiItems(rng, layout, "large", placedItems);
    const blobs = createProceduralEmojiBlobs(rng, layout, placedItems);
    return { small, accent, large, blobs };
  }

  function renderEmojiBackgroundUses(symbolId, items) {
    return (Array.isArray(items) ? items : [])
      .map((item) => {
        const x = Number(item?.x || 0);
        const y = Number(item?.y || 0);
        const size = Number(item?.size || 24);
        const opacity = Number(item?.opacity || 1);
        const rotate = Number(item?.rotate || 0);
        const centerX = x + size / 2;
        const centerY = y + size / 2;
        const transform = rotate ? ` transform="rotate(${rotate} ${centerX} ${centerY})"` : "";
        return `<use href="#${symbolId}" x="${x}" y="${y}" width="${size}" height="${size}" opacity="${opacity}"${transform}></use>`;
      })
      .join("");
  }

  function renderEmojiBackgroundOverlay(packKey, seedInput = "") {
    const normalizedKey = String(packKey || "").trim().toLowerCase();
    if (!normalizedKey || normalizedKey === "none") {
      return "";
    }
    const symbolMarkup = EMOJI_BACKGROUND_PACK_SYMBOLS[normalizedKey];
    if (!symbolMarkup) {
      return "";
    }
    const scene = buildEmojiBackgroundScene(normalizedKey, seedInput);
    const symbolId = `emoji-pack-${normalizedKey}-glyph`;
    const glowFilterId = `emoji-pack-${normalizedKey}-glow`;
    const blurFilterId = `emoji-pack-${normalizedKey}-blur`;
    return `<span class="unq-ref-profile-emoji-pack unq-ref-profile-emoji-pack--${esc(normalizedKey)}" aria-hidden="true">
      <svg class="unq-ref-profile-emoji-pack-svg" viewBox="0 0 ${EMOJI_BACKGROUND_VIEWBOX_WIDTH} ${EMOJI_BACKGROUND_VIEWBOX_HEIGHT}" preserveAspectRatio="xMidYMin slice">
        <defs>
          <radialGradient id="emoji-pack-${normalizedKey}-fade" cx="50%" cy="34%" r="76%">
            <stop offset="0%" stop-color="white" stop-opacity="1"></stop>
            <stop offset="54%" stop-color="white" stop-opacity="0.95"></stop>
            <stop offset="78%" stop-color="white" stop-opacity="0.68"></stop>
            <stop offset="100%" stop-color="white" stop-opacity="0"></stop>
          </radialGradient>
          <mask id="emoji-pack-${normalizedKey}-mask">
            <rect width="${EMOJI_BACKGROUND_VIEWBOX_WIDTH}" height="${EMOJI_BACKGROUND_VIEWBOX_HEIGHT}" fill="url(#emoji-pack-${normalizedKey}-fade)"></rect>
            <circle cx="${EMOJI_BACKGROUND_AVATAR_HOLE.cx}" cy="${EMOJI_BACKGROUND_AVATAR_HOLE.cy}" r="${EMOJI_BACKGROUND_AVATAR_HOLE.r}" fill="black"></circle>
            <ellipse cx="${EMOJI_BACKGROUND_TEXT_HOLE.cx}" cy="${EMOJI_BACKGROUND_TEXT_HOLE.cy}" rx="${EMOJI_BACKGROUND_TEXT_HOLE.rx}" ry="${EMOJI_BACKGROUND_TEXT_HOLE.ry}" fill="black"></ellipse>
          </mask>
          <filter id="${glowFilterId}">
            <feGaussianBlur stdDeviation="1.3"></feGaussianBlur>
          </filter>
          <filter id="${blurFilterId}">
            <feGaussianBlur stdDeviation="2.7"></feGaussianBlur>
          </filter>
          <symbol id="${symbolId}" viewBox="0 0 48 48">
            ${symbolMarkup}
          </symbol>
        </defs>
        <g mask="url(#emoji-pack-${normalizedKey}-mask)">
          ${(scene.blobs || []).map(
            (blob) =>
              `<circle cx="${blob.cx}" cy="${blob.cy}" r="${blob.r}" fill="var(--theme-accent-color)" opacity="${blob.opacity}" filter="url(#${blurFilterId})"></circle>`,
          ).join("")}
          <g style="color:var(--theme-role-color)">
            ${renderEmojiBackgroundUses(symbolId, scene.small)}
          </g>
          <g style="color:var(--theme-accent-color)" filter="url(#${glowFilterId})">
            ${renderEmojiBackgroundUses(symbolId, scene.accent)}
          </g>
          <g style="color:var(--theme-role-color)" filter="url(#${blurFilterId})">
            ${renderEmojiBackgroundUses(symbolId, scene.large)}
          </g>
        </g>
      </svg>
    </span>`;
  }

  
  function resolveTheme(themeKey) {
    const resolvedKey = themeKey === "royal_ivory" ? "sage_luxe" : themeKey;
    const key = typeof resolvedKey === "string" && THEME_KEYS.includes(resolvedKey) ? resolvedKey : "default_dark";
    return { key, tokens: THEME_CONFIG[key] || THEME_CONFIG.default_dark };
  }

  function resolveCustomTheme(themeKey, customTokens) {
    const base = resolveTheme(themeKey);
    if (!customTokens || typeof customTokens !== "object") {
      return base;
    }
    const safeKey = String(themeKey || customTokens.key || "custom_theme")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 64) || "custom_theme";
    return {
      key: safeKey,
      tokens: {
        ...THEME_CONFIG.default_dark,
        ...base.tokens,
        ...customTokens,
      },
    };
  }

  function renderAtlasFlight() {
    // Both the printed route and the aircraft use the same coordinates as the card scales.
    const route = "M-32 148 Q34 75 104 57 C188 35 266 111 350 83 Q410 63 492 4";
    return `<svg class="atlas-flight" viewBox="0 0 460 144" aria-hidden="true" focusable="false">
      <g fill="none" stroke-linecap="round">
        <path d="${route}" stroke="#fff3d2" stroke-width="4" opacity=".8"/>
        <path d="${route}" stroke="#ae301c" stroke-width="2" stroke-dasharray="5 5"/>
      </g>
      <g fill="#fff3d2" stroke="#a12b17" stroke-width="2.5">
        <circle cx="104" cy="57" r="4"/>
        <circle cx="350" cy="83" r="4"/>
      </g>
      <g class="atlas-plane" style="offset-path:path('${route}')">
        <path d="M23 0Q21-3 15-3.4L6-3.6 -5-22 -10-22 -5-3 -15-2 -20-8 -23-8 -21 0 -23 8 -20 8 -15 2 -5 3 -10 22 -5 22 6 3.6 15 3.4Q21 3 23 0Z"
          fill="#24281c" stroke="#fff3d2" stroke-width="3.6" stroke-linejoin="round" paint-order="stroke"/>
        <path d="M-7-18L-5-18 -3-15 -6-15Z M-7 18L-5 18 -3 15 -6 15Z M-20 0H14" stroke="#cf4328" fill="#cf4328" stroke-width="1.4"/>
        <path d="M14-2L16 0 14 2" fill="none" stroke="#fff3d2" stroke-width="1.5"/>
      </g>
    </svg>`;
  }

  function renderViceBay() {
    return `<div class="vice-bay" aria-hidden="true">
      <svg viewBox="0 0 480 152" focusable="false">
        <g class="vice-flight">
          <g transform="rotate(5 0 0)">
            <path d="M22 9L78 68H32Z" fill="#fff3c3" opacity=".16"/>
            <g fill="#0c071c" stroke="#07040e" stroke-width="2.2" stroke-linejoin="round">
              <path d="M-17 1L-46-4L-51-15H-47L-40-9L-9-6Z"/>
              <path d="M-14-4Q-12-12-4-12H9Q16-12 23-3L28 3Q31 9 21 10H-3Q-15 10-20-2Z"/>
              <path d="M-4-12V-17H2V-12M-6 10L-9 15M13 10L16 15M-18 15H22L25 13" fill="none"/>
              <circle cx="-45" cy="-7" r="5" fill="none"/>
            </g>
            <path d="M10-10Q15-9 23 0L13-1ZM8-10L11-1H2V-10Z" fill="#6be8ff"/>
            <path d="M-8-9H-1V-1H-9Z" fill="#886cc5"/>
            <path d="M-17 0L26 4L24 6L-10 4Z" fill="#ff599e"/>
            <path d="M-13-16H12M-49-10L-41-4M-42-11L-48-3" stroke="#090511" stroke-width="1.6"/>
            <ellipse cx="-1" cy="-18" rx="39" ry="1.6" fill="#080412" opacity=".48"/>
            <path class="vice-rotor" d="M-40-18H38" stroke="#080412" stroke-width="2.3"/>
            <circle cx="22" cy="9" r="1.9" fill="#fffada"/>
            <circle cx="-50" cy="-15" r="1.6" fill="#ff89b5"/>
          </g>
        </g>
      </svg>
    </div>`;
  }

  function renderMedusaPanel() {
    // The inked panel belongs below the bio, outside the avatar and frame layers.
    return `<div class="medusa-panel" aria-hidden="true">
      <svg viewBox="0 0 2172 724" focusable="false">
        <g class="medusa-motion">
          <path fill="#000" d="M909 396H1200L1350 445L1375 449V501L1310 529H908Z"/>
          <g class="medusa-tongue">
            <path fill="#db1024" d="M1381 453C1310 469 1287 526 1181 441Q1101 385 1026 414C965 439 956 426 918 416C960 439 973 447 1027 428Q1086 406 1132 438C1067 417 1046 489 986 485Q938 480 921 512C953 478 985 523 1047 476C1093 440 1121 430 1185 482C1277 553 1335 490 1381 480Z"/>
            <path d="M956 431Q988 446 1035 421T1164 443M1056 466C1163 382 1198 570 1358 478" fill="none" stroke="#630511" stroke-width="5" stroke-dasharray="4 9"/>
          </g>
        </g>
        <g class="medusa-flash" fill="#fffddb">
          <path d="M1554 145Q1559 180 1605 181Q1561 187 1556 219Q1553 186 1510 184Q1552 180 1554 145Z"/>
          <path d="M674 247Q676 269 716 271Q677 272 674 298Q671 272 635 270Q671 269 674 247Z"/>
        </g>
      </svg>
    </div>`;
  }

  function renderJadeCat() {
    // The painting and the moving details share one coordinate system at both sizes.
    const ripple = "M-86-24Q-136-6-92 21Q-119-3-86-24ZM-80 28Q-52 46-4 44Q-55 50-80 28ZM18 44Q95 35 106 7Q98 39 18 44ZM106-5Q101-25 66-31Q102-20 106-5Z";
    return `<div class="pond-scene" aria-hidden="true">
      <svg viewBox="0 0 1536 1024" focusable="false" fill="#fff5bb">
        <g transform="translate(270 582)">
          <path class="pond-ring" d="${ripple}"/>
          <path class="pond-ring" d="${ripple}"/>
        </g>
        <g class="pond-light">
          <path d="M37 453Q53 411 99 391Q51 421 37 453ZM333 662Q405 637 419 612Q408 645 333 662ZM141 821L194 853 168 845Z"/>
          <path d="M382 535Q433 551 420 587Q427 558 382 535ZM23 684Q58 715 99 728Q51 721 23 684Z"/>
        </g>
        <g class="pond-blink" fill="#21322f">
          <path d="M246 427Q254 404 275 417Q285 425 287 437Q275 455 258 444Q249 438 246 427Z"/>
          <path fill="#081714" d="M246 424Q261 439 285 432Q263 447 246 424Z"/>
        </g>
        <g class="pond-blink" fill="#233430">
          <path d="M319 433Q315 410 332 398Q350 395 350 412Q349 439 319 433Z"/>
          <path fill="#081714" d="M318 426Q335 425 350 405Q342 429 318 426Z"/>
        </g>
      </svg>
    </div>`;
  }

  function renderThemeOverlay(themeKey) {
    if (themeKey === "halftone_sky") {
      const flash = "M-106 0C-12-5-10-7-41-61C-4-10 0-10 48-86C13-9 12-6 110-3C11 4 12 8 42 65C3 11-1 13-55 91C-15 8-13 5-106 0Z";
      return `<svg class="halftone-flares" viewBox="0 0 440 260" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <g fill="#050505">
          <path d="M0 183H440V184Z"/>
          <g transform="translate(26 175) scale(1.1)"><path class="halftone-flash" d="${flash}"/></g>
          <g transform="translate(414 125) rotate(-31) scale(1.22)"><path class="halftone-flash" d="${flash}"/></g>
          <g transform="translate(325 135) scale(.31)"><path class="halftone-flash" d="${flash}"/></g>
        </g>
        <g class="halftone-glints" fill="white">
          <g transform="translate(99 56) rotate(-10) scale(.22)"><path class="halftone-flash" d="${flash}"/></g>
          <g transform="translate(71 34) scale(.095)"><path class="halftone-flash" d="${flash}"/></g>
          <g transform="translate(348 215) rotate(8) scale(.23)"><path class="halftone-flash" d="${flash}"/></g>
        </g>
      </svg>`;
    }
    if (themeKey === "beyond_wall") {
      const gull = (x, y, size, pitch, delay) => `
        <g transform="translate(${x} ${y}) rotate(${pitch}) scale(${size})" style="--lag:${delay}s">
          <path class="rampart-wing" d="M-4 1Q-2-9 7-14L17-24 12-14 13-14Q5-7 3 1Z"/>
          <path d="M-16-2l9 1Q-2-3 5-2L10-4Q13-5 14-3L18-2 12-1Q7 4-3 2L-15 3l3-3Z"/>
          <path class="rampart-wing" d="M4 0Q-1-10-10-13L-23-24-18-15-20-16-13-8-15-9Q-9-2-4 1Z"/>
        </g>`;
      return `<svg class="rampart-sky" viewBox="0 0 440 100" aria-hidden="true" focusable="false">
        <g class="rampart-flock">${gull(0, 57, .66, -7, -1.4)}${gull(64, 32, 1.06, -10, -.3)}</g>
        <g class="rampart-flock">${gull(0, 48, .44, 5, -.7)}${gull(41, 22, .65, -3, -1.2)}${gull(98, 49, .84, 9, -1.8)}</g>
      </svg>`;
    }
    if (themeKey === "prism_nova") {
      return `<svg class="nova-stars" viewBox="0 0 440 830" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <g fill="#ffdd9d">
          <path d="M65 62l1.2 7.8 5.8 1-5.8 1.1L65 80l-1.2-8.1-5.8-1.1 5.8-1zM373 290l1 6 5 1-5 1-1 6-1-6-5-1 5-1zM54 698l1 5 4 1-4 1-1 5-1-5-4-1 4-1z"/>
          <circle cx="345" cy="142" r="1.4"/><circle cx="30" cy="390" r="1"/><circle cx="382" cy="729" r="1.5"/>
        </g>
        <g fill="#99dfff">
          <path d="M329 87l1 6 5 1-5 1-1 6-1-6-5-1 5-1zM50 305l1.2 8 6.8 1-6.8 1.2-1.2 8-1.2-8-6.8-1.2 6.8-1zM334 760l1 5 4 1-4 1-1 5-1-5-4-1 4-1z"/>
          <circle cx="401" cy="254" r="1.3"/><circle cx="98" cy="41" r="1.1"/><circle cx="367" cy="662" r="1.2"/>
        </g>
        <g fill="#ff9bcb">
          <path d="M115 109l1 5 4 1-4 1-1 5-1-5-4-1 4-1zM395 364l1 5 5 1-5 1-1 5-1-5-5-1 5-1zM106 738l1 7 6 1-6 1-1 7-1-7-6-1 6-1z"/>
          <circle cx="70" cy="265" r="1.4"/><circle cx="410" cy="112" r="1.2"/><circle cx="56" cy="634" r="1.3"/>
        </g>
      </svg>`;
    }
    if (themeKey === "sky_etching") {
      // Keep the birds in the decorative layer, behind the profile and its controls.
      const swifts = [
        [10, 58, .72, 8], [47, 77, .94, -4], [72, 36, .55, -12],
        [102, 57, 1.12, 4], [138, 39, .68, -8], [151, 76, .48, 10],
      ];
      return `<svg class="etching-flock" viewBox="0 0 420 112" aria-hidden="true" focusable="false">
        <g class="etching-pass">${swifts.map(([x, y, size, angle], i) => `
          <g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
            <path d="M-13 3l7-4-4-4 9 3Q5-3 8-1l4 1-5 1Q3 3-3 1Z"/>
            <path class="etching-wing" style="animation-delay:-${i * .41}s" d="M-3 1Q-6-8-17-17-3-12 2-4 10-12 18-12L9-6 4 1Z"/>
          </g>`).join("")}</g>
      </svg>`;
    }
    if (themeKey === "street_swing") {
      return `<svg class="swing-graffiti" viewBox="0 0 246 102" fill="none" aria-hidden="true" focusable="false">
        <path fill="#151228" d="M0 0h139L87 22l-35-2L0 61z"/>
        <path fill="#ff396a" d="M0 4l40-9 18 11L87-6l30 9-96 53-12 24Q1 83 6 59L0 64z"/>
        <path fill="#2346ba" d="M-4 64 52 20 44 33 108-4h47L77 31l-19 5 7-7z"/>
        <path fill="#ff4323" d="M-5 77 84 22 76 35 173-4h39L51 57l20-16z"/>
        <path fill="#ff396a" d="M100 26 177 2l-19 11-25 5q-4 0-4 14t-3 5V20z"/>
        <path fill="#2346ba" d="M-5 87 85 43 49 66q-4 2-4 19t-3 3V68L-2 94zM190 8l29-10h15z"/>
        <path d="m12 45 22-31M26 46l13-16m-4 19 8-8" stroke="#96e0ff" stroke-width="4" stroke-linecap="round"/>
        <path class="swing-trail" d="M-4 91 Q80 20 246 1" pathLength="1" stroke="#ffca16" stroke-linecap="round" stroke-width="2.6"/>
        <path class="swing-glint" fill="#ffca16" d="m156 2-1 15 16 1-17 4-7 17 2-16-16-1 17-4z"/>
      </svg>`;
    }
    if (themeKey === "doomsday_2026") {
      return `<span class="doomsday-panel" aria-hidden="true">
        <span class="doomsday-light"></span>
        <span class="doomsday-portrait"></span>
        <span class="doomsday-motes"></span>
      </span>`;
    }
    if (themeKey === "default_dark") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="dd-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#b0bbcb"></stop>
            <stop offset="100%" stop-color="#dfe4ec"></stop>
          </linearGradient>
          <radialGradient id="dd-halo" cx="50%" cy="38%" r="68%">
            <stop offset="0%" stop-color="#f8fbff"></stop>
            <stop offset="100%" stop-color="#d7deea"></stop>
          </radialGradient>
        </defs>
        <circle cx="286" cy="130" r="164" fill="url(#dd-halo)" opacity="0.2"></circle>
        <path d="M0 112C78 94 150 98 222 118C282 136 324 136 360 126" stroke="url(#dd-flow)" stroke-width="0.88" fill="none"></path>
        <path d="M0 324C74 306 146 312 216 332C278 350 322 352 360 342" stroke="url(#dd-flow)" stroke-width="0.78" fill="none"></path>
        <path d="M0 522C80 504 152 510 224 530C286 548 326 550 360 540" stroke="url(#dd-flow)" stroke-width="0.68" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "arctic") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="ar-frost-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.86" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <linearGradient id="ar-frost-line" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#9cb8cf"></stop>
            <stop offset="100%" stop-color="#d3e0ec"></stop>
          </linearGradient>
          <radialGradient id="ar-frost-glow" cx="50%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#e8f3fd"></stop>
            <stop offset="100%" stop-color="#cfdcea"></stop>
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#ar-frost-noise)" opacity="0.18"></rect>
        <circle cx="302" cy="104" r="160" fill="url(#ar-frost-glow)" opacity="0.34"></circle>
        <path d="M0 58C74 42 146 52 216 76C278 96 322 98 360 86" stroke="#c6d7e6" stroke-width="0.56" fill="none"></path>
        <path d="M0 188C74 170 146 180 216 202C278 222 322 224 360 212" stroke="#c6d7e6" stroke-width="0.5" fill="none"></path>
        <path d="M0 420C72 402 144 410 214 432C278 450 322 452 360 440" stroke="#c6d7e6" stroke-width="0.48" fill="none"></path>
        <path d="M0 94C64 72 130 78 198 102C262 124 316 124 360 112" stroke="url(#ar-frost-line)" stroke-width="0.84" fill="none"></path>
        <path d="M0 284C62 262 128 268 196 292C262 316 316 318 360 304" stroke="url(#ar-frost-line)" stroke-width="0.74" fill="none"></path>
        <path d="M0 488C64 466 132 472 198 496C262 518 316 522 360 508" stroke="url(#ar-frost-line)" stroke-width="0.68" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "linen") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="ln-stitch" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M0 13H26" stroke="#c5a07a" stroke-width="0.28" stroke-dasharray="3 6"></path>
          </pattern>
          <linearGradient id="ln-wave" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#97704a"></stop>
            <stop offset="100%" stop-color="#c9ab87"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#ln-stitch)"></rect>
        <path d="M0 96C72 70 146 78 214 98C278 116 322 116 360 104" stroke="url(#ln-wave)" stroke-width="0.82" fill="none"></path>
        <path d="M0 288C70 262 140 270 208 290C274 308 322 310 360 296" stroke="url(#ln-wave)" stroke-width="0.72" fill="none"></path>
        <path d="M0 500C72 474 146 484 214 504C278 522 322 526 360 514" stroke="url(#ln-wave)" stroke-width="0.66" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "marble") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="mb-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.92" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
        </defs>
        <rect width="100%" height="100%" filter="url(#mb-noise)" opacity="0.28"></rect>
        <path d="M0 84C88 50 164 64 236 100C286 124 330 126 360 110" stroke="#5f5f5f" stroke-width="1.2" fill="none"></path>
        <path d="M0 222C78 192 150 204 222 236C286 264 328 264 360 252" stroke="#4a4a4a" stroke-width="0.95" fill="none"></path>
        <path d="M0 402C84 374 160 388 234 418C294 444 334 446 360 434" stroke="#616161" stroke-width="0.86" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "forest") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="fr-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.84" numOctaves="3" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <linearGradient id="fr-vein" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#7fa283"></stop>
            <stop offset="100%" stop-color="#cad6b5"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#fr-grain)" opacity="0.34"></rect>
        <path d="M0 118C70 98 140 104 210 126C272 146 318 146 360 132" stroke="url(#fr-vein)" stroke-width="0.94" fill="none"></path>
        <path d="M0 326C72 302 144 308 214 330C276 350 322 350 360 338" stroke="url(#fr-vein)" stroke-width="0.86" fill="none"></path>
        <path d="M0 530C70 506 142 514 212 536C272 554 320 556 360 544" stroke="url(#fr-vein)" stroke-width="0.76" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "sage_luxe") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="sg-silk-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <linearGradient id="sg-flow" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#8b9d8e"></stop>
            <stop offset="100%" stop-color="#c3cdc4"></stop>
          </linearGradient>
          <radialGradient id="sg-glow" cx="50%" cy="38%" r="72%">
            <stop offset="0%" stop-color="#f7fbf7"></stop>
            <stop offset="100%" stop-color="#dfe8e1"></stop>
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#sg-silk-noise)" opacity="0.16"></rect>
        <circle cx="288" cy="124" r="154" fill="url(#sg-glow)" opacity="0.3"></circle>
        <rect x="24" y="70" width="146" height="20" rx="10" fill="#dce6dd" opacity="0.34"></rect>
        <rect x="8" y="312" width="186" height="18" rx="9" fill="#d2ddd3" opacity="0.28"></rect>
        <rect x="122" y="472" width="202" height="16" rx="8" fill="#d7e1d8" opacity="0.26"></rect>
        <path d="M0 46C70 32 142 38 212 56C276 74 320 78 360 68" stroke="#b6c4b8" stroke-width="0.5" fill="none"></path>
        <path d="M0 238C72 224 144 232 214 248C276 266 320 270 360 260" stroke="#b6c4b8" stroke-width="0.48" fill="none"></path>
        <path d="M0 422C74 408 146 416 216 434C278 450 320 454 360 446" stroke="#b6c4b8" stroke-width="0.46" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "midnight_obsidian") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="mo-mist">
            <feTurbulence type="fractalNoise" baseFrequency="0.96" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <radialGradient id="mo-star" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stop-color="#9bc2ff"></stop>
            <stop offset="100%" stop-color="#1a2740"></stop>
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#mo-mist)" opacity="0.16"></rect>
        <path d="M0 72C78 54 150 60 222 82C284 100 324 100 360 90" stroke="#3e5b86" stroke-width="0.46" fill="none"></path>
        <path d="M0 264C76 246 148 254 220 274C284 292 324 294 360 282" stroke="#3e5b86" stroke-width="0.44" fill="none"></path>
        <path d="M0 468C76 450 148 458 220 478C284 496 324 498 360 486" stroke="#3e5b86" stroke-width="0.42" fill="none"></path>
        <circle cx="52" cy="92" r="1.8" fill="url(#mo-star)"></circle>
        <circle cx="128" cy="144" r="1.4" fill="url(#mo-star)"></circle>
        <circle cx="214" cy="110" r="1.6" fill="url(#mo-star)"></circle>
        <circle cx="296" cy="164" r="1.5" fill="url(#mo-star)"></circle>
        <circle cx="62" cy="334" r="1.7" fill="url(#mo-star)"></circle>
        <circle cx="142" cy="300" r="1.4" fill="url(#mo-star)"></circle>
        <circle cx="224" cy="346" r="1.5" fill="url(#mo-star)"></circle>
        <circle cx="308" cy="320" r="1.7" fill="url(#mo-star)"></circle>
      </svg>`;
    }
    if (themeKey === "golden_noir") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="gn-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <linearGradient id="gn-line" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#8e7847"></stop>
            <stop offset="100%" stop-color="#d2b777"></stop>
          </linearGradient>
          <radialGradient id="gn-glow" cx="50%" cy="50%" r="68%">
            <stop offset="0%" stop-color="#d7c086"></stop>
            <stop offset="100%" stop-color="#191e2b"></stop>
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#gn-grain)" opacity="0.18"></rect>
        <circle cx="286" cy="132" r="164" fill="url(#gn-glow)" opacity="0.16"></circle>
        <rect x="18" y="74" width="134" height="14" rx="7" fill="#362f22" opacity="0.34"></rect>
        <rect x="202" y="220" width="140" height="12" rx="6" fill="#342d20" opacity="0.3"></rect>
        <rect x="48" y="438" width="186" height="14" rx="7" fill="#362f22" opacity="0.28"></rect>
        <path d="M0 110C74 88 148 94 220 116C284 136 324 136 360 124" stroke="url(#gn-line)" stroke-width="0.78" fill="none"></path>
        <path d="M0 322C72 300 146 308 216 330C280 350 322 350 360 338" stroke="url(#gn-line)" stroke-width="0.7" fill="none"></path>
        <path d="M0 536C74 514 148 522 218 544C282 562 324 566 360 552" stroke="url(#gn-line)" stroke-width="0.64" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "arcadia_painted") {
      return `<svg class="unq-ref-overlay-svg arcadia-botanical-print" viewBox="0 0 360 900" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke="#997a42" stroke-width=".7" opacity=".6">
          <path d="M18 104V18H112M248 18H342V104M18 796V882H112M248 882H342V796"/>
          <path d="M24 89V24H94M266 24H336V89M24 811V876H94M266 876H336V811" stroke-width=".35"/>
          <path d="M120 20H164L180 12 196 20H240M120 880H164L180 888 196 880H240"/>
          <path d="M25 270C53 238 15 212 40 174M335 305C306 263 348 241 321 209M26 760C50 728 15 705 36 671M334 789C306 752 344 727 323 686" stroke="#5f7044"/>
        </g>
        <g fill="#617147" fill-opacity=".38" stroke="#455d38" stroke-opacity=".45" stroke-width=".4">
          ${Array.from({ length: 22 }, (_, i) => {
            const side = i % 2; const x = side ? 328 : 32; const y = 178 + Math.floor(i / 2) * 62;
            const length = 16 + i % 4 * 2;
            return `<g transform="translate(${x} ${y}) rotate(${(side ? -35 : 145) + (i % 3 - 1) * 12})">
              <path d="M0 0Q-9-${length * .6} 1-${length}Q11-${length * .55} 0 0Z"/>
              <path d="M0 0 1-${length - 2}M1-${length * .3} 5-${length * .55}M1-${length * .6}-4-${length * .76}" fill="none" stroke="#c5b37b" stroke-opacity=".7"/>
              <path d="M0 4Q8-4 13-3Q11 6 0 4Z" fill-opacity=".5"/>
            </g>`;
          }).join("")}
        </g>
        <g fill="none" stroke="#9c6548" stroke-width=".65" opacity=".5">
          <path d="M34 842Q19 829 27 805L32 796V788H44V796L49 805Q57 830 42 842ZM29 801Q11 795 18 816L26 822M47 800Q65 794 58 816L51 822"/>
          <path d="M34 790H42M29 830H48M31 834H46M304 840Q291 817 300 804Q310 791 305 783Q326 796 317 810Q336 820 322 840"/>
        </g>
        <g transform="translate(180 106)" fill="none" stroke="#a78b4e" stroke-width=".65" opacity=".65">
          <path d="M-74 0H-16L0-5 16 0H74M-6 0 0 5 6 0"/>
          <circle r="9"/><circle r="3"/>
        </g>
      </svg>`;
    }
    if (themeKey === "forged_carbon") {
      return `<svg class="unq-ref-overlay-svg forged-carbon-engraving" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke="#707070" stroke-width=".6" opacity=".38">
          <path d="M16 78V16H88M272 16H344V78M16 522V584H88M272 584H344V522"/>
          <path d="m0 125 48-19 24 31 34-12M360 470l-51-26-26 19-46-15" opacity=".4"/>
          <path d="M21 26H65M21 30H46M295 575H339M314 571H339"/>
        </g>
      </svg>`;
    }
    if (themeKey === "comic_fire") {
      return `<svg class="unq-ref-overlay-svg comic-fire-print" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <g fill="#e73823" opacity="0.24">
          ${Array.from({ length: 36 }, (_, i) => `<circle cx="${270 + i % 6 * 17}" cy="${12 + Math.floor(i / 6) * 17}" r="2"/>`).join("")}
        </g>
        <g fill="none" stroke="#9a2917" opacity="0.24" stroke-width=".7">
          ${Array.from({ length: 16 }, (_, i) => `<path d="M${i * 5} 138L0 ${160 + i * 7}M360 ${343 + i * 6}L${355 - i * 4} 414"/>`).join("")}
          <path d="M9 174V366M13 189V298M351 424V554M347 472V542" stroke-width="1.2"/>
        </g>
        <g fill="#d45222" opacity=".08">
          ${Array.from({ length: 70 }, (_, i) => `<circle cx="${8 + i % 7 * 5}" cy="${386 + Math.floor(i / 7) * 6}" r="${.65 + (i % 7) * .1}"/>`).join("")}
        </g>
        <path d="M0 0H170L0 100Z" fill="#ffe04b"/>
        <path d="M0 72 122 0M0 91 155 0" stroke="#25110d" stroke-width="2" fill="none"/>
        <path d="M360 520 264 600H360Z" fill="#ff851b" opacity="0.3"/>
        <g fill="none" stroke="#9a2917" stroke-width="0.6" opacity="0.5">
          <path d="M16 126V16H230M344 472V584H130M18 118H31M23 113V123M329 480H342M336 475V485"/>
          <path d="m0 35 48-35m-48 48 65-48m-65 61 82-61m-82 74 99-74m-99 87 116-87" opacity="0.45"/>
          <path d="m296 600 64-53m-49 53 49-40m-33 40 33-27m-16 27 16-14"/>
          <path d="M18 567H77M18 571H51M18 575H65M283 22H340M311 26H340"/>
        </g>
      </svg>`;
    }
    if (themeKey === "jade_luxe") {
      return `<svg class="unq-ref-overlay-svg jade-brushwork" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <g fill="none" stroke="#80c397" stroke-width="0.8" opacity="0.45">
          <path d="M-90 220C80-50 180 330 340 100S510 0 540-40"/>
          <path d="M-90 230C80-40 190 340 350 110S520 10 550-30"/>
          <path d="M-90 243C80-30 200 350 360 120S530 20 560-20"/>
          <path d="M-90 259C80-20 210 360 370 130S540 30 570-10"/>
          <path d="M-90 279C80-10 220 370 380 140S550 40 580 0"/>
          <path d="M-80 530C90 320 230 660 420 420"/>
          <path d="M-80 542C90 332 240 672 430 432"/>
          <path d="M-80 558C90 348 250 688 440 448"/>
        </g>
        <g fill="#2e8b57" fill-opacity="0.18" stroke="#b0dfc2" stroke-opacity="0.3" stroke-width="0.6">
          <path d="M298 550Q311 485 338 447" fill="none"/>
          <path d="M313 503Q280 502 285 474Q309 476 313 503Z"/>
          <path d="M322 480Q325 449 349 453Q350 477 322 480Z"/>
          <path d="M304 527Q320 499 343 510Q335 533 304 527Z"/>
        </g>
      </svg>`;
    }
    if (themeKey === "black_gold_leaf") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="bgl-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0.22"></feColorMatrix>
          </filter>
          <radialGradient id="bgl-warm-glow" cx="72%" cy="14%" r="62%">
            <stop offset="0%" stop-color="#d4af37"></stop>
            <stop offset="42%" stop-color="#d4af37" stop-opacity="0.3"></stop>
            <stop offset="100%" stop-color="#000000"></stop>
          </radialGradient>
          <linearGradient id="bgl-gold-line" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#d4af37" stop-opacity="0.06"></stop>
            <stop offset="44%" stop-color="#ffe38a" stop-opacity="0.74"></stop>
            <stop offset="100%" stop-color="#d4af37" stop-opacity="0.08"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#bgl-grain)" opacity="0.12"></rect>
        <circle cx="292" cy="86" r="178" fill="url(#bgl-warm-glow)" opacity="0.17"></circle>
        <circle cx="56" cy="490" r="142" fill="#d4af37" opacity="0.035"></circle>
        <path d="M0 96C70 78 148 86 220 108C286 128 326 128 360 116" stroke="url(#bgl-gold-line)" stroke-width="0.72" fill="none"></path>
        <path d="M0 302C74 282 146 290 220 314C286 336 326 334 360 322" stroke="url(#bgl-gold-line)" stroke-width="0.62" fill="none"></path>
        <path d="M0 510C70 492 150 500 222 522C286 542 326 542 360 530" stroke="url(#bgl-gold-line)" stroke-width="0.56" fill="none"></path>
        <path d="M302 18c-18 42-8 78 30 108" stroke="#d4af37" stroke-width="0.48" opacity="0.22" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "ocean_2d") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ocean-2d-sky" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#f4fdff" stop-opacity="0.92"></stop>
            <stop offset="42%" stop-color="#98e4fb" stop-opacity="0.62"></stop>
            <stop offset="100%" stop-color="#0c89b2" stop-opacity="0.18"></stop>
          </linearGradient>
          <linearGradient id="ocean-2d-deep-wave" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#075985" stop-opacity="0.66"></stop>
            <stop offset="52%" stop-color="#0e9ac0" stop-opacity="0.38"></stop>
            <stop offset="100%" stop-color="#083344" stop-opacity="0.52"></stop>
          </linearGradient>
          <linearGradient id="ocean-2d-foam-line" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.08"></stop>
            <stop offset="28%" stop-color="#ffffff" stop-opacity="0.78"></stop>
            <stop offset="52%" stop-color="#ffffff" stop-opacity="0.44"></stop>
            <stop offset="86%" stop-color="#ffffff" stop-opacity="0.86"></stop>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.14"></stop>
          </linearGradient>
          <radialGradient id="ocean-2d-bubble" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"></stop>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.12"></stop>
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#ocean-2d-sky)" opacity="0.94"></rect>
        <path d="M-30 58C10 24 48 26 82 58C104 34 134 36 154 64C190 34 238 42 266 76C292 54 332 60 390 92V0H-30Z" fill="#ffffff" opacity="0.42"></path>
        <path d="M-22 104C30 72 72 78 114 106C146 82 188 92 218 122C254 94 310 100 382 128" stroke="#ffffff" stroke-width="18" stroke-linecap="round" opacity="0.48" fill="none"></path>
        <path d="M24 146C54 130 86 130 116 148C96 154 70 154 24 146Z" fill="#ffffff" opacity="0.64"></path>
        <path d="M236 124C258 110 286 112 310 128C292 132 264 132 236 124Z" fill="#ffffff" opacity="0.46"></path>
        <path d="M-32 198C26 160 86 164 150 202C210 238 272 238 392 174V600H-32Z" fill="url(#ocean-2d-deep-wave)" opacity="0.28"></path>
        <path d="M-28 236C34 198 102 206 166 238C232 270 292 270 390 218" stroke="url(#ocean-2d-foam-line)" stroke-width="12" stroke-linecap="round" opacity="0.72" fill="none"></path>
        <path d="M-26 282C38 248 104 254 166 286C232 320 292 314 388 260" stroke="#083344" stroke-width="34" stroke-linecap="round" opacity="0.14" fill="none"></path>
        <path d="M-18 324C40 294 98 300 152 328C212 360 278 358 382 308" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.34" fill="none"></path>
        <path d="M-28 382C38 340 112 354 180 390C246 424 306 414 390 368" stroke="#075985" stroke-width="44" stroke-linecap="round" opacity="0.2" fill="none"></path>
        <path d="M-20 422C36 392 92 402 148 430C210 462 284 458 382 410" stroke="url(#ocean-2d-foam-line)" stroke-width="12" stroke-linecap="round" opacity="0.52" fill="none"></path>
        <path d="M-28 502C36 454 116 470 190 506C254 538 312 534 388 492" stroke="#052f42" stroke-width="58" stroke-linecap="round" opacity="0.2" fill="none"></path>
        <path d="M-18 536C40 500 104 512 164 544C228 578 300 572 382 526" stroke="#ffffff" stroke-width="13" stroke-linecap="round" opacity="0.34" fill="none"></path>
        <circle cx="56" cy="86" r="8" fill="url(#ocean-2d-bubble)" opacity="0.44"></circle>
        <circle cx="292" cy="142" r="15" fill="url(#ocean-2d-bubble)" opacity="0.36"></circle>
        <circle cx="80" cy="336" r="13" fill="url(#ocean-2d-bubble)" opacity="0.34"></circle>
        <circle cx="282" cy="486" r="9" fill="url(#ocean-2d-bubble)" opacity="0.4"></circle>
        <path d="M36 190l18-26 20 24 18-12 18 18" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.28" fill="none"></path>
        <path d="M252 214l18-28 26 30 20-16 26 26" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.22" fill="none"></path>
        <g opacity="0.34" fill="#ffffff">
          <path d="M58 312c16-12 34-12 50 0-16 12-34 12-50 0Z"></path>
          <path d="M108 312l18-11v22Z"></path>
          <circle cx="74" cy="309" r="2" fill="#075985" opacity="0.46"></circle>
          <path d="M246 348c12-9 27-9 40 0-13 10-28 10-40 0Z"></path>
          <path d="M286 348l14-9v18Z"></path>
          <circle cx="258" cy="346" r="1.6" fill="#075985" opacity="0.46"></circle>
        </g>
        <g opacity="0.24" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
          <path d="M66 470c10-18 23-18 32 0-10 10-22 10-32 0Z"></path>
          <path d="M82 456v22"></path>
          <path d="M286 444l7 13 15 2-11 10 3 15-14-8-13 8 3-15-11-10 15-2Z"></path>
        </g>
        ${[
          [24, 248, 2.2], [42, 266, 1.7], [62, 244, 2.4], [96, 274, 1.9], [128, 254, 2.3], [152, 282, 1.8], [202, 250, 2.2], [236, 276, 1.7], [266, 246, 2.6], [312, 270, 1.9],
          [18, 376, 2.4], [46, 394, 1.8], [74, 366, 2.1], [118, 388, 1.7], [166, 370, 2.5], [218, 398, 1.8], [258, 366, 2.2], [306, 388, 1.7], [334, 410, 2.4],
          [30, 474, 1.8], [74, 504, 2.6], [122, 482, 1.9], [180, 520, 2.3], [236, 492, 1.8], [318, 514, 2.4],
        ].map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff" opacity="0.66"></circle>`).join("")}
      </svg>`;
    }
    if (themeKey === "aurora_codex") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="ac-paper-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <linearGradient id="ac-red-line" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#a93225"></stop>
            <stop offset="100%" stop-color="#8f2820"></stop>
          </linearGradient>
          <linearGradient id="ac-ink-line" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#6d533d"></stop>
            <stop offset="100%" stop-color="#b09066"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#ac-paper-noise)" opacity="0.14"></rect>
        <rect x="0" y="0" width="360" height="3" fill="url(#ac-red-line)" opacity="0.88"></rect>
        <path d="M24 62h22v10M24 62v22" stroke="#9f7b54" stroke-width="1.1" fill="none"></path>
        <path d="M336 62h-22v10M336 62v22" stroke="#9f7b54" stroke-width="1.1" fill="none"></path>
        <path d="M24 538h22v-10M24 538v-22" stroke="#9f7b54" stroke-width="1.1" fill="none"></path>
        <path d="M336 538h-22v-10M336 538v-22" stroke="#9f7b54" stroke-width="1.1" fill="none"></path>
        <path d="M0 106C78 90 154 96 226 118C286 136 326 136 360 126" stroke="url(#ac-ink-line)" stroke-width="0.76" fill="none"></path>
        <path d="M0 320C80 304 154 312 226 334C288 352 326 352 360 342" stroke="url(#ac-ink-line)" stroke-width="0.68" fill="none"></path>
        <path d="M0 526C80 510 154 518 226 540C288 558 326 560 360 550" stroke="url(#ac-ink-line)" stroke-width="0.62" fill="none"></path>
      </svg>`;
    }
    if (themeKey === "nebula_glass" || themeKey === "galaxy") {
      return "";
    }
    if (themeKey === "graffiti_neon") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="gr-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.84" numOctaves="2" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0"></feColorMatrix>
          </filter>
          <linearGradient id="gr-cyan" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#5ef7ff" stop-opacity="0"></stop>
            <stop offset="50%" stop-color="#5ef7ff" stop-opacity="0.88"></stop>
            <stop offset="100%" stop-color="#5ef7ff" stop-opacity="0"></stop>
          </linearGradient>
          <linearGradient id="gr-lime" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#b5ff5e"></stop>
            <stop offset="100%" stop-color="#5ef7ff"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" filter="url(#gr-noise)" opacity="0.14"></rect>
        <path d="M26 84c52-42 122-46 176-10" stroke="#f284ff" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.34"></path>
        <path d="M22 96c56-30 126-34 190 2" stroke="url(#gr-cyan)" stroke-width="2.2" stroke-linecap="round" fill="none"></path>
        <path d="M248 126c18 7 34 18 44 30" stroke="#b5ff5e" stroke-width="3.6" stroke-linecap="round" fill="none" opacity="0.38"></path>
        <path d="M40 262c72-22 150-12 226 26" stroke="#5ef7ff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.28"></path>
        <path d="M74 468c72-28 146-30 212-4" stroke="#f284ff" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.24"></path>
        <path d="M294 84c-12 26-14 48-4 70" stroke="#f54fff" stroke-width="3.4" stroke-linecap="round" fill="none" opacity="0.34"></path>
        <path d="M300 136v34M312 140v22M324 144v30" stroke="url(#gr-lime)" stroke-width="2.5" stroke-linecap="round" opacity="0.55"></path>
        <path d="M58 168l22-14 14 14 20-20" stroke="#b5ff5e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.3"></path>
        <circle cx="54" cy="142" r="5" fill="#5ef7ff" opacity="0.42"></circle>
        <circle cx="74" cy="138" r="3" fill="#f284ff" opacity="0.5"></circle>
        <circle cx="90" cy="144" r="2.4" fill="#b5ff5e" opacity="0.52"></circle>
        <circle cx="286" cy="402" r="3.2" fill="#5ef7ff" opacity="0.44"></circle>
        <circle cx="304" cy="414" r="2.6" fill="#f284ff" opacity="0.48"></circle>
        <circle cx="322" cy="398" r="2.4" fill="#b5ff5e" opacity="0.5"></circle>
        <text x="206" y="96" fill="#f8a7ff" opacity="0.28" font-size="28" font-family="Trebuchet MS, Arial, sans-serif" transform="rotate(-10 206 96)">UNQX</text>
      </svg>`;
    }
    if (themeKey === "heritage_crest") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="sr-soft-glow" cx="50%" cy="28%" r="76%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"></stop>
            <stop offset="100%" stop-color="#ffc6dd" stop-opacity="0"></stop>
          </radialGradient>
          <pattern id="sr-dots" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="5" r="2.1" fill="#ff6fae" opacity="0.16"></circle>
            <circle cx="21" cy="18" r="1.7" fill="#ffffff" opacity="0.36"></circle>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#sr-dots)"></rect>
        <circle cx="292" cy="112" r="170" fill="url(#sr-soft-glow)"></circle>
        <path d="M36 88c22-22 48-18 64 8 18-26 44-30 66-8-10 28-36 38-66 14-30 24-56 14-64-14Z" fill="#ff6fae" opacity="0.24"></path>
        <path d="M96 96h8v8h-8z" fill="#ffffff" opacity="0.48"></path>
        <path d="M272 378c18-18 38-14 50 6 14-20 34-24 52-6-8 23-28 31-52 12-24 19-44 11-50-12Z" fill="#ff9fca" opacity="0.2"></path>
        <path d="M62 218l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3 9-18Z" fill="#ffffff" opacity="0.22"></path>
        <path d="M292 124c8-14 28-14 36 0 8 14-2 32-36 50-34-18-44-36-36-50 8-14 28-14 36 0Z" fill="#ff6fae" opacity="0.18"></path>
      </svg>`;
    }
    if (themeKey === "ivory_tennis") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="gs-signal" cx="72%" cy="16%" r="44%">
            <stop offset="0%" stop-color="#f0c84b" stop-opacity="0.32"></stop>
            <stop offset="100%" stop-color="#f0c84b" stop-opacity="0"></stop>
          </radialGradient>
          <linearGradient id="gs-steel" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#5f6672" stop-opacity="0.26"></stop>
            <stop offset="100%" stop-color="#0b0c10" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#gs-steel)"></rect>
        <circle cx="272" cy="96" r="120" fill="url(#gs-signal)"></circle>
        <path d="M0 428h360v172H0z" fill="#050608" opacity="0.24"></path>
        <path d="M28 428h32v-74h34v74h28v-112h42v112h32v-92h36v92h30v-132h46v132h24" fill="#050608" opacity="0.34"></path>
        <path d="M112 118c28-30 54-30 80 0 26-30 52-30 80 0-32-8-54 4-80 34-26-30-48-42-80-34Z" fill="#f0c84b" opacity="0.18"></path>
        <path d="M34 104C96 80 156 82 214 110M18 222c72-30 142-28 210 6M94 520c78-20 154-18 228 4" stroke="#f0c84b" stroke-width="0.9" fill="none" opacity="0.22"></path>
      </svg>`;
    }
    if (themeKey === "grand_slam_clay") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="ws-red" cx="22%" cy="16%" r="50%">
            <stop offset="0%" stop-color="#ff4052" stop-opacity="0.28"></stop>
            <stop offset="100%" stop-color="#cf1f2d" stop-opacity="0"></stop>
          </radialGradient>
          <radialGradient id="ws-blue" cx="82%" cy="78%" r="56%">
            <stop offset="0%" stop-color="#6bb7ff" stop-opacity="0.24"></stop>
            <stop offset="100%" stop-color="#123b86" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <circle cx="72" cy="92" r="162" fill="url(#ws-red)"></circle>
        <circle cx="294" cy="470" r="184" fill="url(#ws-blue)"></circle>
        <g stroke="#ffffff" stroke-width="0.8" fill="none" opacity="0.18">
          <path d="M180 0v600M0 150h360M0 300h360M0 450h360"></path>
          <path d="M180 0C80 130 72 312 180 600M180 0c100 130 108 312 0 600"></path>
          <path d="M0 72c118 84 238 84 360 0M0 528c118-84 238-84 360 0"></path>
        </g>
        <path d="M0 122C84 98 166 112 246 146C292 166 330 168 360 158" stroke="#6bb7ff" stroke-width="1.3" fill="none" opacity="0.28"></path>
        <path d="M30 492C112 462 194 472 278 506" stroke="#ffffff" stroke-width="1" fill="none" opacity="0.18"></path>
      </svg>`;
    }
    if (themeKey === "racing_green") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="sd-blush" cx="50%" cy="22%" r="72%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.6"></stop>
            <stop offset="100%" stop-color="#ffc8df" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <circle cx="188" cy="110" r="190" fill="url(#sd-blush)"></circle>
        <path d="M0 118C70 96 140 104 214 130C280 154 324 154 360 142" stroke="#8ab7ff" stroke-width="0.86" fill="none" opacity="0.32"></path>
        <path d="M0 370C72 344 146 354 218 382C284 406 326 410 360 398" stroke="#ff8fbd" stroke-width="0.82" fill="none" opacity="0.26"></path>
        <g fill="#ff8fbd" opacity="0.24">
          <path d="M70 92c10 2 18 10 20 20-10-2-18-10-20-20Z"></path>
          <path d="M92 96c-2 10-10 18-20 20 2-10 10-18 20-20Z"></path>
          <path d="M282 254c12 2 21 11 23 23-12-2-21-11-23-23Z"></path>
          <path d="M308 258c-2 12-11 21-23 23 2-12 11-21 23-23Z"></path>
          <path d="M122 472c9 2 16 9 18 18-9-2-16-9-18-18Z"></path>
          <path d="M142 476c-2 9-9 16-18 18 2-9 9-16 18-18Z"></path>
        </g>
      </svg>`;
    }
    if (themeKey === "polo_navy") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="nm-circuit" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#4df7ff" stop-opacity="0.06"></stop>
            <stop offset="52%" stop-color="#4df7ff" stop-opacity="0.34"></stop>
            <stop offset="100%" stop-color="#4df7ff" stop-opacity="0.04"></stop>
          </linearGradient>
        </defs>
        <path d="M32 86h104v40h72v36h86M52 252h82v-34h72v54h116M28 454h128v-42h64v32h112" stroke="url(#nm-circuit)" stroke-width="2" fill="none"></path>
        <g fill="#4df7ff" opacity="0.24">
          <rect x="118" y="78" width="22" height="22" rx="4"></rect>
          <rect x="196" y="152" width="18" height="18" rx="4"></rect>
          <rect x="126" y="208" width="18" height="18" rx="4"></rect>
          <rect x="214" y="404" width="20" height="20" rx="4"></rect>
        </g>
        <path d="M70 122l34 18 34-18v54l-34 18-34-18V122ZM236 318l42 22 42-22v66l-42 22-42-22v-66Z" stroke="#91f8ff" stroke-width="1.2" fill="none" opacity="0.2"></path>
      </svg>`;
    }
    if (themeKey === "alpine_ski") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="mp-glow" cx="52%" cy="24%" r="70%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"></stop>
            <stop offset="100%" stop-color="#d8c7ff" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <circle cx="184" cy="128" r="184" fill="url(#mp-glow)"></circle>
        <path d="M180 58l10 30 31 1-25 18 9 30-25-18-25 18 9-30-25-18 31-1 10-30Z" fill="#74d9ff" opacity="0.18"></path>
        <path d="M62 328l7 21 22 1-18 13 7 21-18-13-18 13 7-21-18-13 22-1 7-21ZM298 218l6 18 19 1-15 11 6 18-16-11-15 11 6-18-15-11 19-1 5-18Z" fill="#b99cff" opacity="0.2"></path>
        <path d="M0 160C78 130 154 138 226 166C288 190 328 192 360 180M0 438C82 408 158 416 232 444" stroke="#74d9ff" stroke-width="0.92" fill="none" opacity="0.26"></path>
        <circle cx="268" cy="94" r="34" fill="none" stroke="#d8c7ff" stroke-width="4" opacity="0.18"></circle>
      </svg>`;
    }
    if (themeKey === "boxing_legend") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="sf-fire" cx="50%" cy="88%" r="74%">
            <stop offset="0%" stop-color="#ffd15a" stop-opacity="0.28"></stop>
            <stop offset="100%" stop-color="#d94818" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <circle cx="180" cy="526" r="220" fill="url(#sf-fire)"></circle>
        <path d="M58 540c34-84-16-110 42-176-8 54 54 60 28 132 40-42 24-90 82-138-18 78 80 112 18 196" fill="#ffd15a" opacity="0.12"></path>
        <path d="M0 102C70 84 138 92 204 118C274 146 322 148 360 136" stroke="#ffd15a" stroke-width="1.1" fill="none" opacity="0.3"></path>
        <path d="M24 284c70-32 142-22 216 30M114 420c72-22 144-14 216 24" stroke="#fff5e8" stroke-width="0.8" fill="none" opacity="0.18"></path>
        <path d="M290 84l14 28 31 5-22 22 5 31-28-15-28 15 5-31-22-22 31-5 14-28Z" fill="#ffd15a" opacity="0.16"></path>
      </svg>`;
    }
    if (themeKey === "basketball_court") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="ci-neon" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#61f7ff" stop-opacity="0.08"></stop>
            <stop offset="50%" stop-color="#ff7ddb" stop-opacity="0.32"></stop>
            <stop offset="100%" stop-color="#61f7ff" stop-opacity="0.08"></stop>
          </linearGradient>
        </defs>
        <path d="M0 92h360M0 186h360M0 280h360M0 374h360M0 468h360" stroke="#61f7ff" stroke-width="0.7" opacity="0.12"></path>
        <path d="M42 78l74 74-74 74M318 78l-74 74 74 74M80 432l58-58 58 58 58-58 58 58" stroke="url(#ci-neon)" stroke-width="2.3" fill="none"></path>
        <circle cx="286" cy="138" r="44" fill="none" stroke="#61f7ff" stroke-width="2" opacity="0.2"></circle>
        <circle cx="76" cy="344" r="36" fill="none" stroke="#ff9be5" stroke-width="2" opacity="0.18"></circle>
        <path d="M180 104l8 22 24 1-19 14 7 23-20-13-20 13 7-23-19-14 24-1 8-22Z" fill="#61f7ff" opacity="0.16"></path>
      </svg>`;
    }
    if (themeKey === "volt_sport") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="vs-grid" width="42" height="42" patternUnits="userSpaceOnUse">
            <path d="M42 0H0v42" fill="none" stroke="#000000" stroke-width="0.8" opacity="0.08"></path>
          </pattern>
          <linearGradient id="vs-stripe" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#000000" stop-opacity="0"></stop>
            <stop offset="50%" stop-color="#000000" stop-opacity="0.24"></stop>
            <stop offset="100%" stop-color="#000000" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        <rect width="360" height="600" fill="url(#vs-grid)"></rect>
        <path d="M-36 122h432M-52 160h432M-68 198h432" stroke="#000000" stroke-width="16" opacity="0.08" transform="rotate(-18 180 160)"></path>
        <path d="M34 520C98 474 164 468 236 502C280 524 320 526 360 510" stroke="#000000" stroke-width="2" fill="none" opacity="0.18"></path>
        <path d="M0 116C74 84 152 92 234 142C286 174 328 176 360 158" stroke="#000000" stroke-width="2" fill="none" opacity="0.16"></path>
        <g opacity="0.14" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M252 72c30 9 53 31 62 60 11 38-9 78-45 92-34 13-72-2-91-34-18-31-12-70 15-95 16-15 37-24 59-23Z"></path>
          <path d="M202 96c26 42 66 74 110 90M184 148c48-14 88-38 116-74M226 70c-8 50-1 96 20 138"></path>
        </g>
        <g opacity="0.16" fill="#000000">
          <path d="M58 392c34 6 76 4 126-8 18-4 28 18 13 29-46 34-96 48-150 42-16-2-24-20-14-33l25-30Z"></path>
          <path d="M82 360l36 7 38 42-50 12-42-16 18-45Z"></path>
          <path d="M108 372l16 18M132 368l16 18M156 363l15 18" stroke="#B6FF00" stroke-width="4" fill="none" stroke-linecap="round"></path>
        </g>
        <g opacity="0.13" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M72 98h54l22 22-22 22H72z"></path>
          <path d="M148 120h34"></path>
          <circle cx="82" cy="120" r="10"></circle>
        </g>
        <path d="M292 420l20 26 32 5-23 22 6 32-28-15-29 15 6-32-23-22 32-5 7-26Z" fill="#000000" opacity="0.12"></path>
        <path d="M34 266h116" stroke="url(#vs-stripe)" stroke-width="8" stroke-linecap="round" opacity="0.65"></path>
      </svg>`;
    }
    if (themeKey === "minion_yellow") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="my-dots" width="34" height="34" patternUnits="userSpaceOnUse">
            <circle cx="7" cy="8" r="2.2" fill="#000000" opacity="0.08"></circle>
            <circle cx="25" cy="24" r="1.8" fill="#ffffff" opacity="0.28"></circle>
          </pattern>
          <radialGradient id="my-glow" cx="50%" cy="22%" r="72%">
            <stop offset="0%" stop-color="#fffbd1" stop-opacity="0.72"></stop>
            <stop offset="100%" stop-color="#ffd42a" stop-opacity="0"></stop>
          </radialGradient>
          <linearGradient id="my-denim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#2f6bd2" stop-opacity="0.34"></stop>
            <stop offset="100%" stop-color="#0e347c" stop-opacity="0.18"></stop>
          </linearGradient>
        </defs>
        <rect width="360" height="600" fill="url(#my-dots)"></rect>
        <circle cx="268" cy="116" r="168" fill="url(#my-glow)"></circle>
        <path d="M0 420h360v180H0z" fill="url(#my-denim)"></path>
        <path d="M70 420v86c0 34 28 62 62 62h96c34 0 62-28 62-62v-86" fill="#1f4ea8" opacity="0.2"></path>
        <path d="M98 420l-42 148M262 420l42 148" stroke="#000000" stroke-width="18" opacity="0.08" stroke-linecap="round"></path>
        <path d="M74 456h212M94 506h172" stroke="#ffffff" stroke-width="1.4" opacity="0.22" stroke-dasharray="7 8" stroke-linecap="round"></path>
        <g opacity="0.16" fill="none" stroke="#000000" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M86 128h188"></path>
          <circle cx="136" cy="128" r="34"></circle>
          <circle cx="224" cy="128" r="34"></circle>
        </g>
        <g opacity="0.18">
          <circle cx="136" cy="128" r="22" fill="#ffffff"></circle>
          <circle cx="224" cy="128" r="22" fill="#ffffff"></circle>
          <circle cx="144" cy="132" r="8" fill="#2a2a2a"></circle>
          <circle cx="216" cy="132" r="8" fill="#2a2a2a"></circle>
        </g>
        <g opacity="0.16" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="round">
          <path d="M58 270c34 20 74 11 92-22"></path>
          <path d="M210 286c36 12 70-2 86-34"></path>
          <path d="M78 246c14 14 40 18 58 2"></path>
          <path d="M226 260c18 12 42 8 56-8"></path>
        </g>
        <g opacity="0.15" fill="#000000">
          <path d="M54 198c28-24 72-21 96 6-40-10-72-8-96-6Z"></path>
          <path d="M214 198c26-24 68-22 92 4-38-8-68-7-92-4Z"></path>
          <path d="M126 342l13 26 29 4-21 20 5 29-26-14-26 14 5-29-21-20 29-4 13-26Z"></path>
        </g>
        <path d="M0 84C72 58 144 66 216 92C280 116 324 118 360 106" stroke="#000000" stroke-width="2" fill="none" opacity="0.12"></path>
        <path d="M0 336C72 310 144 318 216 344C280 368 324 370 360 358" stroke="#000000" stroke-width="2" fill="none" opacity="0.12"></path>
      </svg>`;
    }
    if (themeKey === "casino_royale") {
      return `<svg class="unq-ref-overlay-svg casino-roulette-bg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="cr-felt-glow" cx="50%" cy="18%" r="76%">
            <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.18"></stop>
            <stop offset="45%" stop-color="#073B2E" stop-opacity="0.16"></stop>
            <stop offset="100%" stop-color="#111111" stop-opacity="0"></stop>
          </radialGradient>
          <pattern id="cr-suits" width="68" height="68" patternUnits="userSpaceOnUse">
            <text x="10" y="28" fill="#D4AF37" opacity="0.18" font-size="18" font-family="serif">♠</text>
            <text x="40" y="28" fill="#C8102E" opacity="0.16" font-size="18" font-family="serif">♥</text>
            <text x="10" y="58" fill="#C8102E" opacity="0.14" font-size="18" font-family="serif">♦</text>
            <text x="40" y="58" fill="#D4AF37" opacity="0.16" font-size="18" font-family="serif">♣</text>
          </pattern>
          <filter id="cr-soft-glow">
            <feGaussianBlur stdDeviation="3" result="blur"></feGaussianBlur>
            <feMerge>
              <feMergeNode in="blur"></feMergeNode>
              <feMergeNode in="SourceGraphic"></feMergeNode>
            </feMerge>
          </filter>
        </defs>
        <rect width="360" height="600" fill="url(#cr-felt-glow)"></rect>
        <rect width="360" height="600" fill="url(#cr-suits)" opacity="0.55"></rect>
        <g class="casino-wheel-svg" transform="translate(180 164)" filter="url(#cr-soft-glow)" opacity="0.62">
          <circle r="128" fill="#D4AF37" opacity="0.34"></circle>
          <circle r="116" fill="#5C2C16" opacity="0.72"></circle>
          <path d="M0 0L0 -106A106 106 0 0 1 52 -92Z" fill="#111111"></path>
          <path d="M0 0L52 -92A106 106 0 0 1 92 -52Z" fill="#C8102E"></path>
          <path d="M0 0L92 -52A106 106 0 0 1 106 0Z" fill="#111111"></path>
          <path d="M0 0L106 0A106 106 0 0 1 92 52Z" fill="#C8102E"></path>
          <path d="M0 0L92 52A106 106 0 0 1 52 92Z" fill="#111111"></path>
          <path d="M0 0L52 92A106 106 0 0 1 0 106Z" fill="#008751"></path>
          <path d="M0 0L0 106A106 106 0 0 1 -52 92Z" fill="#111111"></path>
          <path d="M0 0L-52 92A106 106 0 0 1 -92 52Z" fill="#C8102E"></path>
          <path d="M0 0L-92 52A106 106 0 0 1 -106 0Z" fill="#111111"></path>
          <path d="M0 0L-106 0A106 106 0 0 1 -92 -52Z" fill="#C8102E"></path>
          <path d="M0 0L-92 -52A106 106 0 0 1 -52 -92Z" fill="#111111"></path>
          <path d="M0 0L-52 -92A106 106 0 0 1 0 -106Z" fill="#008751"></path>
          <circle r="66" fill="#073B2E" stroke="#D4AF37" stroke-width="4"></circle>
          <circle r="32" fill="#111111" stroke="#F8E8A4" stroke-width="2"></circle>
          <circle r="9" fill="#D4AF37"></circle>
          <circle r="126" fill="none" stroke="#F8E8A4" stroke-width="3" opacity="0.75"></circle>
          <circle r="92" fill="none" stroke="#F8E8A4" stroke-width="1.5" opacity="0.38" stroke-dasharray="3 7"></circle>
        </g>
        <path d="M12 506C80 468 150 474 222 512C278 542 322 540 360 516" stroke="#D4AF37" stroke-width="1.2" fill="none" opacity="0.24"></path>
        <path d="M36 400l16 34 37 4-27 25 7 37-33-18-33 18 7-37-27-25 37-4 16-34Z" fill="#D4AF37" opacity="0.11"></path>
        <path d="M290 398c18-30 52-26 60 1-30 1-50 15-60 41-10-26-30-40-60-41 8-27 42-31 60-1Z" fill="#C8102E" opacity="0.12"></path>
      </svg>`;
    }
    if (themeKey === "looney_tunes") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="lt-halftone" width="36" height="36" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="8" r="3" fill="#CC0000" opacity="0.18"></circle>
            <circle cx="26" cy="24" r="2.4" fill="#FF6600" opacity="0.18"></circle>
          </pattern>
        </defs>
        <rect width="360" height="600" fill="url(#lt-halftone)"></rect>
        <path d="M56 104c30-24 78-24 108 0-48-7-84-7-108 0Z" fill="#FCD116" opacity="0.2"></path>
        <path d="M246 420c28-28 70-26 92 2-38-8-66-7-92-2Z" fill="#98D4E7" opacity="0.26"></path>
        <g fill="none" stroke="#111111" stroke-width="2" opacity="0.12">
          <path d="M38 170h84M72 136v72M264 94h62M295 64v62"></path>
          <path d="M62 430c46-20 92-18 138 6 48 26 92 26 132 0"></path>
        </g>
        <g fill="#FCD116" stroke="#111111" stroke-width="2" opacity="0.16">
          <path d="M94 286l12 24 27 4-20 19 5 27-24-13-24 13 5-27-20-19 27-4 12-24Z"></path>
          <path d="M270 188l9 18 20 3-14 14 3 20-18-10-18 10 3-20-14-14 20-3 9-18Z"></path>
        </g>
      </svg>`;
    }
    if (themeKey === "codex_da_vinci") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="cdv-manuscript" width="120" height="120" patternUnits="userSpaceOnUse">
            <text x="5" y="25" fill="#C5A880" font-size="10" font-family="serif" font-style="italic" opacity="0.13">Leonardo da Vinci Codex</text>
            <path d="M10 50Q50 20 110 50M14 80C42 64 84 66 112 86" fill="none" stroke="#C5A880" stroke-width="0.5" opacity="0.12"></path>
          </pattern>
        </defs>
        <rect width="360" height="600" fill="url(#cdv-manuscript)"></rect>
        <g fill="none" stroke="#C5A880" opacity="0.16">
          <circle cx="180" cy="164" r="102" stroke-width="0.9"></circle>
          <circle cx="180" cy="164" r="74" stroke-width="0.5" stroke-dasharray="4 5"></circle>
          <circle cx="180" cy="164" r="38" stroke-width="0.8"></circle>
          <path d="M78 164h204M180 62v204M108 92l144 144M252 92L108 236" stroke-width="0.45"></path>
          <path d="M42 440C96 394 160 396 218 434C266 466 312 462 348 424" stroke-width="0.65"></path>
        </g>
        <g fill="#C5A880" opacity="0.11">
          <path d="M48 46h44v8H56v36h-8V46Z"></path>
          <path d="M312 46h-44v8h36v36h8V46Z"></path>
          <path d="M48 554h44v-8H56v-36h-8v44Z"></path>
          <path d="M312 554h-44v-8h36v-36h8v44Z"></path>
        </g>
      </svg>`;
    }
    if (themeKey === "football_pitch") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="fs-mist" cx="50%" cy="22%" r="72%">
            <stop offset="0%" stop-color="#a8ffd6" stop-opacity="0.24"></stop>
            <stop offset="100%" stop-color="#07251d" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <circle cx="178" cy="130" r="190" fill="url(#fs-mist)"></circle>
        <path d="M0 126C72 96 142 104 212 132C276 156 322 160 360 148" stroke="#a8ffd6" stroke-width="0.9" fill="none" opacity="0.28"></path>
        <path d="M30 492C106 462 184 468 264 496" stroke="#c9ffe7" stroke-width="0.8" fill="none" opacity="0.18"></path>
        <g fill="#a8ffd6" opacity="0.16">
          <path d="M76 92c26 18 30 44 12 76-24-22-28-48-12-76Z"></path>
          <path d="M278 254c30 12 42 38 34 72-30-14-42-40-34-72Z"></path>
          <path d="M120 418c22 10 31 30 24 56-23-11-32-31-24-56Z"></path>
        </g>
        <circle cx="262" cy="118" r="8" fill="#a8ffd6" opacity="0.18"></circle>
        <circle cx="286" cy="130" r="4" fill="#ffffff" opacity="0.2"></circle>
      </svg>`;
    }
    if (themeKey === "olympic_gold") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="da-aura" cx="54%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#ffd36e" stop-opacity="0.22"></stop>
            <stop offset="100%" stop-color="#6732bd" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <circle cx="190" cy="162" r="210" fill="url(#da-aura)"></circle>
        <path d="M44 172c52-78 132-86 196-24 26 25 36 54 30 88 28-20 48-18 64 6-44 2-74 24-90 66-12-74-66-112-152-114 40-12 80-10 118 8-38-56-96-64-166-30Z" fill="#ffd36e" opacity="0.12"></path>
        <path d="M0 118C80 90 158 98 232 130C292 156 330 158 360 148" stroke="#ffd36e" stroke-width="1" fill="none" opacity="0.28"></path>
        <path d="M38 412c82-34 164-26 246 22" stroke="#e7d4ff" stroke-width="0.86" fill="none" opacity="0.2"></path>
        <path d="M282 82l10 30 31 1-25 18 9 30-25-18-25 18 9-30-25-18 31-1 10-30Z" fill="#ffd36e" opacity="0.16"></path>
      </svg>`;
    }
    if (themeKey === "anime_blush") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="ab-glow" cx="50%" cy="20%" r="74%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.76"></stop>
            <stop offset="100%" stop-color="#ff9ed1" stop-opacity="0"></stop>
          </radialGradient>
          <linearGradient id="ab-hair" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#a874ff" stop-opacity="0.36"></stop>
            <stop offset="100%" stop-color="#ff62ac" stop-opacity="0.22"></stop>
          </linearGradient>
        </defs>
        <circle cx="182" cy="112" r="190" fill="url(#ab-glow)"></circle>
        <g transform="translate(246 86)" opacity="0.3">
          <path d="M30 0c28 0 50 20 50 48 0 26-20 48-50 48S-20 74-20 48C-20 20 2 0 30 0Z" fill="#fff8fc"></path>
          <path d="M-6 46c8-34 30-50 62-40 22 8 32 24 28 48-24-22-50-28-90-8Z" fill="url(#ab-hair)"></path>
          <circle cx="15" cy="48" r="4" fill="#69264d"></circle>
          <circle cx="47" cy="48" r="4" fill="#69264d"></circle>
          <path d="M22 66c8 6 16 6 24 0" stroke="#ff62ac" stroke-width="3" stroke-linecap="round" fill="none"></path>
          <path d="M4 30l-18-18M56 24l18-20" stroke="#a874ff" stroke-width="4" stroke-linecap="round"></path>
        </g>
        <path d="M54 132c12-18 34-18 46 0 12-18 34-18 46 0-18 34-54 46-92 0Z" fill="#ff62ac" opacity="0.18"></path>
        <path d="M0 306C78 278 154 288 226 316C288 340 328 342 360 330" stroke="#a874ff" stroke-width="0.9" fill="none" opacity="0.28"></path>
        <path d="M74 454l8 22 24 1-19 14 7 23-20-13-20 13 7-23-19-14 24-1 8-22Z" fill="#ffffff" opacity="0.28"></path>
        <circle cx="52" cy="226" r="5" fill="#ff62ac" opacity="0.26"></circle>
        <circle cx="82" cy="248" r="3" fill="#a874ff" opacity="0.28"></circle>
      </svg>`;
    }
    if (themeKey === "cheetah_spots") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <filter id="cs-fur">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"></feTurbulence>
            <feColorMatrix type="saturate" values="0.55"></feColorMatrix>
          </filter>
        </defs>
        <rect width="100%" height="100%" filter="url(#cs-fur)" opacity="0.2"></rect>
        <g fill="#2b1608" opacity="0.36">
          <path d="M38 62c18-16 42-6 40 16-2 22-34 28-48 12-9-10-4-20 8-28Z"></path>
          <path d="M132 116c24-12 50 3 42 24-8 22-44 20-56 0-7-12 0-20 14-24Z"></path>
          <path d="M274 84c20-14 46-2 42 20-4 24-40 26-52 8-8-12-2-20 10-28Z"></path>
          <path d="M62 286c24-18 58-4 52 22-6 26-48 30-64 8-10-14-2-22 12-30Z"></path>
          <path d="M238 258c22-16 52-3 48 22-4 24-42 28-58 8-10-12-4-22 10-30Z"></path>
          <path d="M128 430c20-14 48-2 44 22-4 22-40 24-54 6-8-12-2-20 10-28Z"></path>
          <path d="M282 482c22-14 50 0 44 24-6 22-42 24-54 4-8-12-2-20 10-28Z"></path>
        </g>
        <g stroke="#fff0cf" stroke-width="0.8" fill="none" opacity="0.16">
          <path d="M0 170c70-24 140-18 210 18 62 30 112 34 150 18"></path>
          <path d="M0 382c74-28 148-20 222 20 58 30 106 32 138 18"></path>
        </g>
      </svg>`;
    }
    if (themeKey === "serpent_scale") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="ss-scales" width="42" height="36" patternUnits="userSpaceOnUse">
            <path d="M0 18C10 2 32 2 42 18C32 34 10 34 0 18Z" fill="none" stroke="#8ee6a8" stroke-width="1" opacity="0.3"></path>
            <path d="M21 0C31 16 31 20 21 36C11 20 11 16 21 0Z" fill="#8ee6a8" opacity="0.055"></path>
          </pattern>
          <linearGradient id="ss-shine" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#8ee6a8" stop-opacity="0"></stop>
            <stop offset="45%" stop-color="#8ee6a8" stop-opacity="0.24"></stop>
            <stop offset="100%" stop-color="#8ee6a8" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#ss-scales)" opacity="0.72"></rect>
        <path d="M-20 126C68 78 146 96 220 142C282 180 326 180 382 132" stroke="url(#ss-shine)" stroke-width="18" fill="none" opacity="0.4"></path>
        <path d="M-18 418C74 364 150 382 226 430C288 468 330 468 382 422" stroke="url(#ss-shine)" stroke-width="14" fill="none" opacity="0.34"></path>
        <path d="M284 92c22 0 38 16 38 38 0 20-16 36-38 36-20 0-36-16-36-36 0-22 16-38 36-38Z" fill="#07190f" opacity="0.32"></path>
        <path d="M270 126l24-10 24 10-24 12-24-12Z" fill="#8ee6a8" opacity="0.22"></path>
      </svg>`;
    }
    if (COLOR_THEME_KEYS.includes(themeKey)) {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="mc-line" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="var(--theme-accent-color)" stop-opacity="0.14"></stop>
            <stop offset="100%" stop-color="var(--theme-name-color)" stop-opacity="0.36"></stop>
          </linearGradient>
        </defs>
        <circle cx="286" cy="128" r="166" fill="var(--theme-accent-color)" opacity="0.08"></circle>
        <circle cx="66" cy="498" r="112" fill="var(--theme-name-color)" opacity="0.05"></circle>
        <path d="M0 100C74 84 150 92 220 116C282 136 322 138 360 126" stroke="url(#mc-line)" stroke-width="0.88" fill="none"></path>
        <path d="M0 300C72 284 146 292 214 316C278 338 320 340 360 328" stroke="url(#mc-line)" stroke-width="0.78" fill="none"></path>
        <path d="M0 514C72 498 148 506 216 530C280 552 322 556 360 544" stroke="url(#mc-line)" stroke-width="0.7" fill="none"></path>
        <rect x="28" y="76" width="138" height="16" rx="8" fill="var(--theme-accent-color)" opacity="0.08"></rect>
        <rect x="194" y="432" width="134" height="14" rx="7" fill="var(--theme-name-color)" opacity="0.06"></rect>
      </svg>`;
    }
    if (themeKey === "velours") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="vl-fiber-light" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#ffffff" stroke-opacity="0.08" stroke-width="0.42"></line>
          </pattern>
          <pattern id="vl-fiber-dark" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
            <line x1="0" y1="0" x2="0" y2="10" stroke="#000000" stroke-opacity="0.11" stroke-width="0.46"></line>
          </pattern>
          <linearGradient id="vl-sheen-a" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0"></stop>
            <stop offset="52%" stop-color="#ffffff" stop-opacity="0.06"></stop>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0"></stop>
          </linearGradient>
          <linearGradient id="vl-sheen-b" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#4a1220" stop-opacity="0"></stop>
            <stop offset="50%" stop-color="#4a1220" stop-opacity="0.08"></stop>
            <stop offset="100%" stop-color="#4a1220" stop-opacity="0"></stop>
          </linearGradient>
          <radialGradient id="vl-crush-a" cx="0%" cy="0%" r="70%">
            <stop offset="0%" stop-color="#c4354a" stop-opacity="0.12"></stop>
            <stop offset="100%" stop-color="#c4354a" stop-opacity="0"></stop>
          </radialGradient>
          <radialGradient id="vl-crush-b" cx="100%" cy="100%" r="72%">
            <stop offset="0%" stop-color="#8b1a2a" stop-opacity="0.1"></stop>
            <stop offset="100%" stop-color="#8b1a2a" stop-opacity="0"></stop>
          </radialGradient>
          <pattern id="vl-avatar-fiber-light" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
            <line x1="0" y1="0" x2="0" y2="5" stroke="#ffffff" stroke-opacity="0.06" stroke-width="0.34"></line>
          </pattern>
          <pattern id="vl-avatar-fiber-dark" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-36)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#000000" stroke-opacity="0.08" stroke-width="0.36"></line>
          </pattern>
          <clipPath id="vl-avatar-clip">
            <circle cx="180" cy="206" r="52"></circle>
          </clipPath>
        </defs>
        <rect width="100%" height="100%" fill="url(#vl-fiber-light)" opacity="0.34"></rect>
        <rect width="100%" height="100%" fill="url(#vl-fiber-dark)" opacity="0.28"></rect>
        <rect width="100%" height="100%" fill="url(#vl-sheen-a)"></rect>
        <rect width="100%" height="100%" fill="url(#vl-sheen-b)"></rect>
        <circle cx="76" cy="84" r="178" fill="url(#vl-crush-a)"></circle>
        <circle cx="292" cy="518" r="184" fill="url(#vl-crush-b)"></circle>
        <g clip-path="url(#vl-avatar-clip)">
          <rect x="128" y="154" width="104" height="104" fill="url(#vl-avatar-fiber-light)" opacity="0.26"></rect>
          <rect x="128" y="154" width="104" height="104" fill="url(#vl-avatar-fiber-dark)" opacity="0.22"></rect>
        </g>
      </svg>`;
    }
    if (themeKey === "soviet_carpet") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="sc-rosettes" width="92" height="92" patternUnits="userSpaceOnUse">
            <rect width="92" height="92" fill="#800000" opacity="0.12"></rect>
            <path d="M46 10l11 24 25 12-25 12-11 24-12-24-24-12 24-12 12-24Z" fill="none" stroke="#D4AF37" stroke-width="1.2" opacity="0.42"></path>
            <path d="M46 24c12 10 12 34 0 44-12-10-12-34 0-44ZM24 46c10-12 34-12 44 0-10 12-34 12-44 0Z" fill="none" stroke="#FDF5E6" stroke-width="0.8" opacity="0.22"></path>
            <circle cx="46" cy="46" r="10" fill="none" stroke="#FF3333" stroke-width="1.1" opacity="0.36"></circle>
          </pattern>
          <linearGradient id="sc-gold-line" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#D4AF37" stop-opacity="0"></stop>
            <stop offset="50%" stop-color="#D4AF37" stop-opacity="0.55"></stop>
            <stop offset="100%" stop-color="#D4AF37" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        <rect width="360" height="600" fill="url(#sc-rosettes)" opacity="0.82"></rect>
        <path d="M18 72h324M18 528h324" stroke="url(#sc-gold-line)" stroke-width="2.2" fill="none"></path>
        <path d="M30 104C88 78 148 86 206 118c60 34 108 36 146 12M8 338c80-34 154-26 224 18 46 28 84 32 120 18" stroke="#D4AF37" stroke-width="1" fill="none" opacity="0.26"></path>
        <path d="M72 166l26 18 31-6-12 29 16 27-32-2-21 24-8-31-29-13 27-17 2-29ZM268 364l22 16 27-5-10 25 14 24-28-2-18 21-7-27-25-12 23-14 2-26Z" fill="none" stroke="#FDF5E6" stroke-width="1.1" opacity="0.22"></path>
      </svg>`;
    }
    if (themeKey === "rick_morty_portal") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="none"></rect>
        <g opacity="0.16" stroke="#39FF14" stroke-width="0.7">
          <path d="M0 80H360M0 136H360M0 192H360M0 248H360M0 304H360M0 360H360M0 416H360M0 472H360M0 528H360"></path>
          <path d="M32 0V600M88 0V600M144 0V600M200 0V600M256 0V600M312 0V600"></path>
        </g>
        <g opacity="0.22" fill="#39FF14">
          <circle cx="34" cy="54" r="2"></circle>
          <circle cx="118" cy="114" r="1.6"></circle>
          <circle cx="306" cy="94" r="2.4"></circle>
          <circle cx="68" cy="248" r="1.8"></circle>
          <circle cx="286" cy="278" r="1.5"></circle>
          <circle cx="126" cy="438" r="2.2"></circle>
          <circle cx="322" cy="512" r="1.9"></circle>
        </g>
        <g opacity="0.28" fill="none" stroke-linecap="round">
          <path d="M-18 122C60 82 134 92 208 132C270 166 320 168 378 128" stroke="#39FF14" stroke-width="1.3"></path>
          <path d="M-20 404C72 358 152 370 232 416C294 452 334 452 382 414" stroke="#A6FF96" stroke-width="1"></path>
          <path d="M54 170c22-58 78-92 142-80 68 13 112 72 104 138" stroke="#FFE400" stroke-width="1.2" opacity="0.46"></path>
        </g>
        <g opacity="0.2">
          <circle cx="282" cy="132" r="74" fill="none" stroke="#39FF14" stroke-width="8"></circle>
          <circle cx="282" cy="132" r="48" fill="none" stroke="#A6FF96" stroke-width="3"></circle>
          <circle cx="282" cy="132" r="23" fill="#39FF14" opacity="0.22"></circle>
        </g>
      </svg>`;
    }
    if (themeKey === "gravity_falls") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#2B1F19" opacity="0.1"></rect>
        <g opacity="0.12" stroke="#F2E3C6" stroke-width="0.55">
          <path d="M0 76H360M0 132H360M0 188H360M0 244H360M0 300H360M0 356H360M0 412H360M0 468H360M0 524H360"></path>
          <path d="M38 0V600M96 0V600M154 0V600M212 0V600M270 0V600M328 0V600"></path>
        </g>
        <g opacity="0.22" fill="none" stroke="#E5A93C" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 22h58v8H30v50h-8zM338 22h-58v8h50v50h8zM22 578h58v-8H30v-50h-8zM338 578h-58v-8h50v-50h8z" fill="#E5A93C" stroke="none" opacity="0.46"></path>
          <path d="M0 118C72 92 146 100 220 132C282 158 322 160 360 146" stroke-width="1.05"></path>
          <path d="M0 398C78 368 154 378 228 414C288 444 326 446 360 432" stroke-width="0.92"></path>
          <circle cx="180" cy="184" r="52" stroke-width="1"></circle>
          <path d="M180 132l45 78h-90l45-78Z" stroke-width="1.5"></path>
          <path d="M162 184c9-11 27-11 36 0-9 11-27 11-36 0Z" stroke-width="1.1"></path>
          <circle cx="180" cy="184" r="5" fill="#E5A93C" stroke="none"></circle>
        </g>
        <g opacity="0.18" fill="#FF6B8B">
          <path d="M72 302l8 22 22 8-22 8-8 22-8-22-22-8 22-8 8-22Z"></path>
          <path d="M292 112l6 17 17 6-17 6-6 17-6-17-17-6 17-6 6-17Z"></path>
        </g>
        <g opacity="0.18" fill="#E5A93C" font-family="Courier New, monospace" font-size="24" font-weight="700">
          <text x="48" y="472" transform="rotate(-10 48 472)">?</text>
          <text x="284" y="342" transform="rotate(12 284 342)">△</text>
          <text x="112" y="86" transform="rotate(8 112 86)">✦</text>
        </g>
      </svg>`;
    }
    if (themeKey === "venom_symbiote") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#08080C" opacity="0.12"></rect>
        <g opacity="0.18" fill="none" stroke="#00F0FF" stroke-linecap="round" stroke-linejoin="round">
          <path d="M-10 96C48 70 92 82 128 126c38 48 86 58 146 22 42-25 72-24 96 4" stroke-width="1.4"></path>
          <path d="M18 322c56-34 108-26 154 24 43 48 94 54 154 16" stroke-width="1.1"></path>
          <path d="M70 122l28 18-34 12 40 18-52 20" stroke-width="1"></path>
          <path d="M270 382l-34 22 42 12-48 28 62 10" stroke-width="1"></path>
        </g>
        <g opacity="0.2" fill="#E53E6D">
          <path d="M36 64c34 20 56 54 54 102-32-10-52-34-60-72-5-22-4-28 6-30Z"></path>
          <path d="M312 128c-38 18-60 50-62 96 34-8 58-30 70-68 7-22 5-30-8-28Z"></path>
          <path d="M24 462c42-14 74-2 100 38-36 10-70 4-98-18-18-14-20-18-2-20Z"></path>
        </g>
        <g opacity="0.16" fill="#00F0FF">
          <circle cx="64" cy="228" r="4"></circle>
          <circle cx="282" cy="262" r="3"></circle>
          <circle cx="118" cy="506" r="3.6"></circle>
          <circle cx="316" cy="506" r="2.8"></circle>
        </g>
        <path d="M0 118C82 90 154 98 222 132C282 162 326 164 360 146M0 452c76-30 148-22 218 16 58 32 104 34 142 16" stroke="#E53E6D" stroke-width="1.2" fill="none" opacity="0.18"></path>
      </svg>`;
    }
    if (themeKey === "shinobi_path") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#1D2637" opacity="0.1"></rect>
        <g opacity="0.14" fill="none" stroke="#00F0FF" stroke-width="1">
          <path d="M-20 118c52-52 106-52 158 0 52-52 106-52 158 0 52-52 106-52 158 0"></path>
          <path d="M-20 168c52-52 106-52 158 0 52-52 106-52 158 0 52-52 106-52 158 0"></path>
          <path d="M-20 430c52-52 106-52 158 0 52-52 106-52 158 0 52-52 106-52 158 0"></path>
          <path d="M-20 480c52-52 106-52 158 0 52-52 106-52 158 0 52-52 106-52 158 0"></path>
        </g>
        <g opacity="0.24" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M0 96C76 70 146 82 210 118c58 32 106 34 150 12" stroke="#FF8c00" stroke-width="1.2"></path>
          <path d="M34 326c74-52 146-44 216 26 38 38 76 42 110 12" stroke="#00F0FF" stroke-width="1"></path>
          <circle cx="180" cy="192" r="58" stroke="#00F0FF" stroke-width="1.2"></circle>
          <path d="M126 192h108M180 138v108M144 156l72 72M216 156l-72 72" stroke="#FF8c00" stroke-width="0.8"></path>
        </g>
        <g opacity="0.2" fill="#FF8c00">
          <path d="M72 80l10 24 24 10-24 10-10 24-10-24-24-10 24-10 10-24Z"></path>
          <path d="M292 388l8 20 20 8-20 8-8 20-8-20-20-8 20-8 8-20Z"></path>
        </g>
        <g opacity="0.2" fill="#00F0FF" font-family="Sora, Arial, sans-serif" font-size="22" font-weight="900">
          <text x="268" y="112" transform="rotate(10 268 112)">忍</text>
          <text x="52" y="512" transform="rotate(-12 52 512)">風</text>
        </g>
      </svg>`;
    }
    if (themeKey === "shinobi_way") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#2C364D" opacity="0.12"></rect>
        <g opacity="0.14" fill="none" stroke="#FFC355" stroke-width="1">
          <path d="M-20 112c52-46 104-46 156 0 52-46 104-46 156 0 52-46 104-46 156 0"></path>
          <path d="M-20 156c52-46 104-46 156 0 52-46 104-46 156 0 52-46 104-46 156 0"></path>
          <path d="M-20 444c52-46 104-46 156 0 52-46 104-46 156 0 52-46 104-46 156 0"></path>
          <path d="M-20 488c52-46 104-46 156 0 52-46 104-46 156 0 52-46 104-46 156 0"></path>
        </g>
        <g opacity="0.22" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M0 82C72 54 142 66 208 106c58 34 106 36 152 12" stroke="#EE893B" stroke-width="1.2"></path>
          <path d="M28 322c76-50 150-42 222 24 38 34 74 38 110 10" stroke="#009793" stroke-width="1.1"></path>
          <circle cx="180" cy="198" r="58" stroke="#009793" stroke-width="1.2"></circle>
          <circle cx="180" cy="198" r="34" stroke="#FFC355" stroke-width="0.8"></circle>
          <path d="M126 198h108M180 144v108M144 162l72 72M216 162l-72 72" stroke="#EE893B" stroke-width="0.8"></path>
        </g>
        <g opacity="0.24" fill="#EE893B">
          <path d="M74 76c18 16 20 36 4 58-18-16-20-36-4-58Z"></path>
          <path d="M292 396c16 14 18 32 4 52-16-14-18-32-4-52Z"></path>
        </g>
        <g opacity="0.2" fill="#FFC355" font-family="Sora, Arial, sans-serif" font-size="22" font-weight="900">
          <text x="268" y="112" transform="rotate(10 268 112)">忍</text>
          <text x="52" y="512" transform="rotate(-12 52 512)">道</text>
        </g>
      </svg>`;
    }
    if (themeKey === "samarkand_heritage") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#1E4D9C" opacity="0.1"></rect>
        <defs>
          <pattern id="samarkandGirih" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M30 0 60 30 30 60 0 30Z" fill="none" stroke="#208A85" stroke-width="1.5" opacity="0.42"></path>
            <path d="M30 10 50 30 30 50 10 30Z" fill="none" stroke="#A87E43" stroke-width="1" opacity="0.5"></path>
            <circle cx="30" cy="30" r="5" fill="#319064" opacity="0.3"></circle>
          </pattern>
        </defs>
        <rect width="360" height="600" fill="url(#samarkandGirih)" opacity="0.58"></rect>
        <g opacity="0.24" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M0 92C72 58 142 68 210 112c58 38 106 42 150 14" stroke="#E6C17A" stroke-width="1.2"></path>
          <path d="M22 328c72-46 144-42 216 18 44 36 84 38 122 8" stroke="#208A85" stroke-width="1"></path>
          <circle cx="180" cy="204" r="62" stroke="#A87E43" stroke-width="1.1"></circle>
          <path d="M180 142 236 204 180 266 124 204Z" stroke="#208A85" stroke-width="1.1"></path>
          <path d="M148 204h64M180 172v64" stroke="#E6C17A" stroke-width="0.9"></path>
        </g>
        <g opacity="0.22" fill="#A87E43">
          <path d="M74 74l11 26 26 11-26 11-11 26-11-26-26-11 26-11 11-26Z"></path>
          <path d="M288 390l9 22 22 9-22 9-9 22-9-22-22-9 22-9 9-22Z"></path>
        </g>
        <g opacity="0.18" fill="#E6C17A" font-family="Georgia, serif" font-size="24" font-weight="700">
          <text x="268" y="116" transform="rotate(10 268 116)">✦</text>
          <text x="54" y="514" transform="rotate(-12 54 514)">✧</text>
        </g>
      </svg>`;
    }
    if (themeKey === "uzbekistan_35") {
      return `<svg class="unq-ref-overlay-svg uzbekistan35-overlay" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="uz35Gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#D4AF37"></stop>
            <stop offset="52%" stop-color="#FFF3A8"></stop>
            <stop offset="100%" stop-color="#D4AF37"></stop>
          </linearGradient>
          <radialGradient id="uz35Glow" cx="50%" cy="42%" r="58%">
            <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.38"></stop>
            <stop offset="62%" stop-color="#D4AF37" stop-opacity="0.08"></stop>
            <stop offset="100%" stop-color="#D4AF37" stop-opacity="0"></stop>
          </radialGradient>
        </defs>
        <rect width="360" height="600" fill="url(#uz35Glow)"></rect>
        <path d="M0 112C78 84 151 92 226 124c52 22 94 24 134 4" fill="none" stroke="#0092B3" stroke-width="26" opacity="0.24"></path>
        <path d="M0 150C82 126 148 132 226 162c54 20 92 22 134 2" fill="none" stroke="#FFFFFF" stroke-width="22" opacity="0.18"></path>
        <path d="M0 184C82 158 150 166 226 194c54 20 92 22 134 2" fill="none" stroke="#1EB53A" stroke-width="24" opacity="0.22"></path>
        <path d="M0 139C88 112 150 121 226 150c54 21 92 22 134 3" fill="none" stroke="#CE1126" stroke-width="4" opacity="0.35"></path>
        <path d="M0 171C88 144 150 153 226 182c54 21 92 22 134 3" fill="none" stroke="#CE1126" stroke-width="4" opacity="0.35"></path>
        <circle cx="180" cy="288" r="142" fill="none" stroke="url(#uz35Gold)" stroke-width="1.4" opacity="0.28"></circle>
        <circle cx="180" cy="288" r="118" fill="none" stroke="#D4AF37" stroke-width="1" stroke-dasharray="4 8" opacity="0.24"></circle>
        <path d="M180 86v404M44 288h272" fill="none" stroke="#D4AF37" stroke-width="0.8" opacity="0.16"></path>
        <path d="M152 240A42 42 0 1 0 208 336A34 34 0 1 1 152 240" fill="url(#uz35Gold)" opacity="0.24"></path>
        <g fill="#D4AF37" opacity="0.26">
          <path d="M88 82l8 18 18 8-18 8-8 18-8-18-18-8 18-8 8-18Z"></path>
          <path d="M282 408l7 16 16 7-16 7-7 16-7-16-16-7 16-7 7-16Z"></path>
        </g>
        <text x="180" y="392" text-anchor="middle" fill="url(#uz35Gold)" opacity="0.34" font-family="Montserrat, Inter, Arial, sans-serif" font-size="24" font-weight="900" letter-spacing="3">35 YEARS</text>
      </svg>`;
    }
    if (themeKey === "uzbekistan_2d") {
      return `<svg class="unq-ref-overlay-svg uzbekistan2d-overlay" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="uzDiplomaticGlow" cx="50%" cy="42%" r="62%">
            <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.16"></stop>
            <stop offset="62%" stop-color="#D4AF37" stop-opacity="0.05"></stop>
            <stop offset="100%" stop-color="#D4AF37" stop-opacity="0"></stop>
          </radialGradient>
          <linearGradient id="uzDiplomaticGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#8C6D2E"></stop>
            <stop offset="48%" stop-color="#D4AF37"></stop>
            <stop offset="100%" stop-color="#F3D98A"></stop>
          </linearGradient>
        </defs>
        <rect width="360" height="600" fill="url(#uzDiplomaticGlow)"></rect>
        <g opacity="0.22" fill="none" stroke="url(#uzDiplomaticGold)" stroke-linecap="round">
          <circle cx="180" cy="280" r="138" stroke-width="1.1"></circle>
          <circle cx="180" cy="280" r="112" stroke-width="0.8" stroke-dasharray="2 10"></circle>
          <path d="M180 118v324M70 280h220" stroke-width="0.6" opacity="0.46"></path>
          <path d="M94 164c54 48 118 48 172 0M94 396c54-48 118-48 172 0" stroke-width="0.8" opacity="0.36"></path>
        </g>
        <g class="uzbekistan-diplomatic-emblem" fill="url(#uzDiplomaticGold)" opacity="0.2">
          <path d="M144 184A36 36 0 1 0 194 226A30 30 0 1 1 144 184Z"></path>
          <g>
            <circle cx="214" cy="184" r="2.6"></circle><circle cx="230" cy="188" r="2.6"></circle><circle cx="246" cy="192" r="2.6"></circle>
            <circle cx="206" cy="202" r="2.6"></circle><circle cx="222" cy="206" r="2.6"></circle><circle cx="238" cy="210" r="2.6"></circle>
            <circle cx="198" cy="220" r="2.6"></circle><circle cx="214" cy="224" r="2.6"></circle><circle cx="230" cy="228" r="2.6"></circle>
            <circle cx="206" cy="242" r="2.6"></circle><circle cx="222" cy="246" r="2.6"></circle><circle cx="238" cy="250" r="2.6"></circle>
          </g>
          <path d="M104 376c44-26 108-26 152 0l-14 12c-36-18-88-18-124 0l-14-12Z" opacity="0.36"></path>
          <path d="M126 398c32-18 76-18 108 0l-12 10c-26-10-58-10-84 0l-12-10Z" opacity="0.32"></path>
        </g>
      </svg>`;
    }
    if (themeKey === "turtle_power") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#95AFBA" opacity="0.1"></rect>
        <defs>
          <pattern id="turtleShellPattern" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M40 0 L80 20 L80 60 L40 80 L0 60 L0 20 Z" fill="none" stroke="#4A7836" stroke-width="2" opacity="0.25"></path>
            <path d="M40 10 L70 25 L70 55 L40 70 L10 55 L10 25 Z" fill="none" stroke="#AC7038" stroke-width="1.5" opacity="0.2"></path>
          </pattern>
        </defs>
        <rect width="360" height="600" fill="url(#turtleShellPattern)" opacity="0.72"></rect>
        <g opacity="0.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M0 96C70 62 142 70 216 118c52 34 100 36 144 12" stroke="#C81D25" stroke-width="1.4"></path>
          <path d="M22 332c70-44 146-38 228 22 42 31 78 33 110 8" stroke="#4A7836" stroke-width="1.2"></path>
          <circle cx="180" cy="210" r="60" stroke="#1E293B" stroke-width="1.4"></circle>
          <path d="M180 150 232 180 232 240 180 270 128 240 128 180Z" stroke="#AC7038" stroke-width="1.2"></path>
        </g>
        <g opacity="0.18" fill="#C81D25">
          <path d="M70 82l12 26 28 8-24 16 2 30-22-20-28 10 12-28-18-24 30 2 8-20Z"></path>
          <path d="M286 392l10 22 24 6-20 14 2 26-19-18-25 8 11-24-15-20 24 2 8-16Z"></path>
        </g>
      </svg>`;
    }
    if (themeKey === "sakura_blossom") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#FDF6F4" opacity="0.08"></rect>
        <g opacity="0.18" fill="none" stroke="#A0A894" stroke-linecap="round" stroke-linejoin="round">
          <path d="M-12 174c64-50 106-74 154-24 34-42 76-50 126-10 34 28 62 36 104 20" stroke-width="1.1"></path>
          <path d="M-8 220c62-32 116-36 164-8 44-28 94-30 150-6 28 12 48 14 66 8" stroke-width="0.82"></path>
          <path d="M0 468c72-34 140-34 204 0 48 25 96 26 156 2" stroke-width="0.74"></path>
        </g>
        <g opacity="0.28" fill="none" stroke="#2C1E1A" stroke-linecap="round">
          <path d="M34 92c58 20 96 4 134-44" stroke-width="2.4"></path>
          <path d="M72 82c-2 34-24 58-58 76M112 70c14 30 44 48 90 54" stroke-width="1.2"></path>
        </g>
        <g opacity="0.34" fill="#FF8E9E">
          <path d="M78 90c12-6 24 5 18 18-12 5-24-6-18-18Z"></path>
          <path d="M118 66c10-5 20 4 15 15-10 5-20-4-15-15Z"></path>
          <path d="M166 52c11-5 22 5 16 16-11 5-22-5-16-16Z"></path>
          <path d="M42 150c10-5 20 4 15 15-10 5-20-4-15-15Z"></path>
          <path d="M286 392c12-6 24 5 18 18-12 5-24-6-18-18Z"></path>
        </g>
        <g opacity="0.1" fill="#2C1E1A" font-family="serif" font-size="28" font-weight="700">
          <text x="304" y="90">春</text>
          <text x="304" y="126">花</text>
          <text x="304" y="162">風</text>
          <text x="304" y="198">月</text>
        </g>
        <path d="M0 328C78 304 154 312 226 340C286 362 326 364 360 352" stroke="#D3A297" stroke-width="0.9" fill="none" opacity="0.22"></path>
      </svg>`;
    }
    if (themeKey === "starry_night") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <rect width="360" height="600" fill="#0B192C" opacity="0.12"></rect>
        <g opacity="0.24" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M-18 106C58 66 132 76 206 118C270 154 316 156 378 118" stroke="#3B527A" stroke-width="3.2"></path>
          <path d="M-12 148C70 102 146 116 218 158C278 192 324 194 372 166" stroke="#F5C71A" stroke-width="1.2"></path>
          <path d="M12 390c62-38 122-30 180 22 46 42 98 46 156 10" stroke="#3B527A" stroke-width="2.4"></path>
          <path d="M28 426c72-30 132-18 182 28 42 38 86 42 136 14" stroke="#FFF5D1" stroke-width="0.86"></path>
        </g>
        <g opacity="0.34">
          <circle cx="72" cy="86" r="18" fill="#F5C71A"></circle>
          <circle cx="72" cy="86" r="7" fill="#FFF5D1"></circle>
          <circle cx="286" cy="144" r="24" fill="#FFD700"></circle>
          <circle cx="286" cy="144" r="9" fill="#FFF5D1"></circle>
          <circle cx="112" cy="470" r="13" fill="#F5C71A"></circle>
          <circle cx="112" cy="470" r="5" fill="#FFF5D1"></circle>
        </g>
        <g opacity="0.22" fill="none" stroke="#FFF5D1" stroke-width="1.2">
          <path d="M170 214c34-36 96-22 108 24 13 52-48 92-94 62-34-22-32-72 4-88 28-12 62 8 58 36-3 22-30 34-48 20"></path>
          <path d="M48 246c24-26 68-18 78 14 10 36-34 64-64 42-22-16-20-50 6-60 20-8 42 6 38 26"></path>
        </g>
        <path d="M0 522C82 488 158 498 230 534C286 562 326 564 360 546" stroke="#F5C71A" stroke-width="1" fill="none" opacity="0.22"></path>
      </svg>`;
    }
    if (themeKey === "vintage_mickey") {
      return `<svg class="unq-ref-overlay-svg" viewBox="0 0 360 600" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="vm-dots" width="46" height="46" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="8" r="3" fill="#D35252" opacity="0.14"></circle>
            <circle cx="31" cy="29" r="2.4" fill="#4A9F89" opacity="0.14"></circle>
          </pattern>
          <linearGradient id="vm-stripe" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#8ECAA5" stop-opacity="0.18"></stop>
            <stop offset="52%" stop-color="#F4D068" stop-opacity="0.2"></stop>
            <stop offset="100%" stop-color="#D35252" stop-opacity="0.16"></stop>
          </linearGradient>
        </defs>
        <rect width="360" height="600" fill="url(#vm-dots)"></rect>
        <path d="M-70 104h500M-80 158h500M-88 500h500" stroke="url(#vm-stripe)" stroke-width="28" opacity="0.55" transform="rotate(-28 180 300)"></path>
        <g fill="#D35252" opacity="0.22">
          <path d="M82 100l8 22 22 8-22 8-8 22-8-22-22-8 22-8 8-22Z"></path>
          <path d="M286 396l7 18 18 7-18 7-7 18-7-18-18-7 18-7 7-18Z"></path>
        </g>
        <g fill="#FFFFFF" opacity="0.46">
          <path d="M306 188l6 16 16 6-16 6-6 16-6-16-16-6 16-6 6-16Z"></path>
          <path d="M52 298l5 14 14 5-14 5-5 14-5-14-14-5 14-5 5-14Z"></path>
        </g>
      </svg>`;
    }
    return "";
  }

  function renderAvatarFrame(frameKey, themeKey) {
    const key = AVATAR_FRAME_KEYS.includes(frameKey) ? frameKey : "none";
    if (themeKey === "scarlet_portrait" && (key === "none" || key === "laurel_wreath")) {
      return `<span class="unq-ref-avatar-frame scarlet-portrait-wreath" aria-hidden="true">
        <span class="scarlet-wreath-extra"></span><span class="scarlet-wreath-extra scarlet-wreath-extra--right"></span>
        <span class="scarlet-wreath-extra scarlet-wreath-extra--outer"></span><span class="scarlet-wreath-extra scarlet-wreath-extra--outer scarlet-wreath-extra--right"></span>
        <span class="scarlet-wreath-leaf"></span><span class="scarlet-wreath-leaf scarlet-wreath-leaf--right"></span>
      </span>`;
    }
    if (key === "none") {
      return "";
    }
    const themeLabel = String(themeKey || "default_dark").replace(/_/g, "-");
    const frameLabel = key.replace(/_/g, "-");
    const start = `<span class="unq-ref-avatar-frame unq-ref-avatar-frame--${frameLabel}" data-avatar-frame="${esc(
      key,
    )}" data-avatar-frame-theme="${esc(themeLabel)}" aria-hidden="true">`;
    const end = "</span>";

    if (key === "golden_viper") return start + end;
    if (key === "chrome_ring") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="61" class="frame-fill-subtle"></circle>
          <circle cx="70" cy="70" r="58" class="frame-stroke-thick frame-stroke-metal"></circle>
          <circle cx="70" cy="70" r="48" class="frame-stroke-thin frame-stroke-glow"></circle>
          <path d="M28 42c16-12 34-18 54-18" class="frame-stroke-thin frame-stroke-white"></path>
        </svg>
      ${end}`;
    }
    if (key === "neon_spray") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="58" class="frame-stroke-thick frame-stroke-glow"></circle>
          <circle cx="20" cy="66" r="4" class="frame-fill-accent"></circle>
          <circle cx="28" cy="52" r="3.2" class="frame-fill-secondary"></circle>
          <circle cx="32" cy="76" r="2.8" class="frame-fill-primary"></circle>
          <circle cx="110" cy="26" r="3.6" class="frame-fill-primary"></circle>
          <circle cx="122" cy="38" r="2.4" class="frame-fill-secondary"></circle>
          <circle cx="116" cy="52" r="2" class="frame-fill-accent"></circle>
          <circle cx="104" cy="114" r="4.2" class="frame-fill-secondary"></circle>
          <circle cx="118" cy="104" r="2.4" class="frame-fill-primary"></circle>
          <path d="M20 82c9 7 18 11 28 12" class="frame-stroke-thin frame-stroke-primary"></path>
        </svg>
      ${end}`;
    }
    if (key === "sticker_bubble") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <path class="frame-fill-white" fill-rule="evenodd" d="M70 12c28 0 50 8 58 28 7 18 6 42-2 58-10 18-32 32-58 32-26 0-48-10-58-28-11-20-8-47 6-64C28 22 47 12 70 12Z M70 20c14 0 27 4 36 11 10 8 17 22 17 39 0 16-6 29-16 38-10 9-23 14-37 14-15 0-28-5-38-14-10-9-16-22-16-38 0-18 7-32 18-40 10-7 22-10 36-10Z"></path>
          <path class="frame-stroke-thin frame-stroke-primary" d="M70 14c27 0 47 8 55 26 8 17 7 40-1 56-10 18-31 30-54 30-24 0-46-9-56-27C3 80 6 53 20 37 32 22 49 14 70 14Z"></path>
          <circle cx="70" cy="70" r="52.5" class="frame-stroke-thin frame-stroke-white"></circle>
          <path class="frame-stroke-thin frame-stroke-secondary" d="M24 104c8 8 18 14 30 18"></path>
        </svg>
      ${end}`;
    }
    if (key === "chain_link") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="54" class="frame-stroke-thin frame-stroke-primary frame-dash-chain"></circle>
          <g class="frame-chain-links">
            <ellipse cx="70" cy="14" rx="10" ry="6" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
            <ellipse cx="118" cy="42" rx="10" ry="6" transform="rotate(48 118 42)" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
            <ellipse cx="126" cy="96" rx="10" ry="6" transform="rotate(90 126 96)" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
            <ellipse cx="70" cy="126" rx="10" ry="6" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
            <ellipse cx="18" cy="98" rx="10" ry="6" transform="rotate(130 18 98)" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
            <ellipse cx="18" cy="42" rx="10" ry="6" transform="rotate(45 18 42)" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
          </g>
        </svg>
      ${end}`;
    }
    if (key === "pixel_glow") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <path class="frame-stroke-thick frame-stroke-primary" d="M38 20h64v10h10v18h10v44h-10v18h-10v10H38v-10H28V92H18V48h10V30h10Z"></path>
          <path class="frame-stroke-thin frame-stroke-glow" d="M44 26h52v8h10v16h8v40h-8v16H96v8H44v-8H34V90h-8V50h8V34h10Z"></path>
        </svg>
      ${end}`;
    }
    if (key === "starburst") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <path class="frame-stroke-thick frame-stroke-secondary" d="M70 6L84 29L111 20L104 47L132 54L113 72L132 90L104 97L111 124L84 115L70 138L56 115L29 124L36 97L8 90L27 72L8 54L36 47L29 20L56 29Z"></path>
          <path class="frame-stroke-thin frame-stroke-primary" d="M70 6L84 29L111 20L104 47L132 54L113 72L132 90L104 97L111 124L84 115L70 138L56 115L29 124L36 97L8 90L27 72L8 54L36 47L29 20L56 29Z"></path>
          <circle cx="70" cy="70" r="51.5" class="frame-stroke-thin frame-stroke-white"></circle>
        </svg>
      ${end}`;
    }
    if (key === "drip_outline") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <path class="frame-stroke-thick frame-stroke-secondary" d="M70 14c28 0 50 21 54 47 2 15-2 29-11 40-8 10-10 18-10 26 0 9-7 15-14 15s-12-6-12-13v-14c0-5-3-8-7-8s-7 3-7 8v19c0 6-5 10-11 10s-11-5-11-11c0-13-4-23-11-31C12 92 8 79 10 66c4-30 29-52 60-52Z"></path>
          <path class="frame-stroke-thin frame-stroke-primary" d="M28 40c12-14 26-20 42-20"></path>
        </svg>
      ${end}`;
    }
    if (key === "tape_collage") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <rect x="18" y="18" width="38" height="12" rx="3" transform="rotate(-18 18 18)" class="frame-fill-white frame-tape-shadow"></rect>
          <rect x="92" y="22" width="30" height="12" rx="3" transform="rotate(18 92 22)" class="frame-fill-secondary frame-tape-shadow"></rect>
          <rect x="18" y="106" width="34" height="12" rx="3" transform="rotate(14 18 106)" class="frame-fill-secondary frame-tape-shadow"></rect>
          <rect x="92" y="106" width="34" height="12" rx="3" transform="rotate(-12 92 106)" class="frame-fill-white frame-tape-shadow"></rect>
          <circle cx="70" cy="70" r="54" class="frame-stroke-thin frame-stroke-primary"></circle>
        </svg>
      ${end}`;
    }
    if (key === "orbit_dots") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <ellipse cx="70" cy="70" rx="58" ry="44" class="frame-stroke-thin frame-stroke-primary"></ellipse>
          <ellipse cx="70" cy="70" rx="44" ry="58" class="frame-stroke-thin frame-stroke-secondary"></ellipse>
          <circle cx="22" cy="70" r="5" class="frame-fill-primary"></circle>
          <circle cx="118" cy="70" r="4.4" class="frame-fill-secondary"></circle>
          <circle cx="70" cy="18" r="4.6" class="frame-fill-accent"></circle>
          <circle cx="70" cy="122" r="4" class="frame-fill-white"></circle>
        </svg>
      ${end}`;
    }
    if (key === "laurel_wreath") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="54" class="frame-stroke-thin frame-stroke-secondary"></circle>
          <path d="M42 118c-18-24-18-58 0-86" class="frame-stroke-thin frame-stroke-primary"></path>
          <path d="M98 118c18-24 18-58 0-86" class="frame-stroke-thin frame-stroke-primary"></path>
          <g class="frame-fill-primary"><ellipse cx="36" cy="100" rx="4" ry="8" transform="rotate(-32 36 100)"></ellipse><ellipse cx="31" cy="84" rx="4" ry="8" transform="rotate(-58 31 84)"></ellipse><ellipse cx="31" cy="66" rx="4" ry="8" transform="rotate(-76 31 66)"></ellipse><ellipse cx="36" cy="48" rx="4" ry="8" transform="rotate(-106 36 48)"></ellipse><ellipse cx="104" cy="100" rx="4" ry="8" transform="rotate(32 104 100)"></ellipse><ellipse cx="109" cy="84" rx="4" ry="8" transform="rotate(58 109 84)"></ellipse><ellipse cx="109" cy="66" rx="4" ry="8" transform="rotate(76 109 66)"></ellipse><ellipse cx="104" cy="48" rx="4" ry="8" transform="rotate(106 104 48)"></ellipse></g>
        </svg>
      ${end}`;
    }
    if (key === "trophy_gold") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="56" class="frame-stroke-thick frame-stroke-secondary"></circle>
          <path d="M55 17h30v12c0 13-6 22-15 22S55 42 55 29V17Z" class="frame-stroke-thin frame-stroke-primary"></path>
          <path d="M55 24H42c0 12 6 18 15 18M85 24h13c0 12-6 18-15 18M70 51v14M58 65h24M54 72h32" class="frame-stroke-thin frame-stroke-primary"></path>
        </svg>
      ${end}`;
    }
    if (key === "tennis_lines") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="58" class="frame-stroke-thick frame-stroke-primary"></circle>
          <path d="M30 38h80v64H30zM70 38v64M30 70h80M48 38v64M92 38v64" class="frame-stroke-thin frame-stroke-white"></path>
        </svg>
      ${end}`;
    }
    if (key === "racing_stripes") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="55" class="frame-stroke-thin frame-stroke-secondary"></circle>
          <path d="M18 52h104M18 70h104M18 88h104" class="frame-stroke-thick frame-stroke-primary"></path>
          <path d="M28 43h84M28 97h84" class="frame-stroke-thin frame-stroke-white"></path>
        </svg>
      ${end}`;
    }
    if (key === "varsity_patch") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <path d="M70 10l52 22v42c0 27-20 45-52 58-32-13-52-31-52-58V32l52-22Z" class="frame-stroke-thick frame-stroke-primary"></path>
          <path d="M70 21l41 17v35c0 21-15 35-41 46-26-11-41-25-41-46V38l41-17Z" class="frame-stroke-thin frame-stroke-white"></path>
        </svg>
      ${end}`;
    }
    if (key === "boxing_rope") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <rect x="20" y="20" width="100" height="100" rx="14" class="frame-stroke-thick frame-stroke-primary"></rect>
          <path d="M20 44h100M20 70h100M20 96h100M44 20v100M96 20v100" class="frame-stroke-thin frame-stroke-secondary"></path>
        </svg>
      ${end}`;
    }
    if (key === "basketball_arc") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="70" r="58" class="frame-stroke-thick frame-stroke-primary"></circle>
          <path d="M70 12v116M18 70h104M34 28c24 18 24 66 0 84M106 28c-24 18-24 66 0 84" class="frame-stroke-thin frame-stroke-secondary"></path>
        </svg>
      ${end}`;
    }
    if (key === "football_stitch") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <ellipse cx="70" cy="70" rx="58" ry="44" class="frame-stroke-thick frame-stroke-primary"></ellipse>
          <path d="M48 70h44M56 60v20M64 58v24M72 58v24M80 58v24M88 60v20" class="frame-stroke-thin frame-stroke-white"></path>
        </svg>
      ${end}`;
    }
    if (key === "stopwatch_ring") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <circle cx="70" cy="76" r="52" class="frame-stroke-thick frame-stroke-primary"></circle>
          <path d="M58 14h24M70 14v12M98 30l10-10M70 76V46M70 76l20 14" class="frame-stroke-thin frame-stroke-secondary"></path>
        </svg>
      ${end}`;
    }
    if (key === "medal_ribbon") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <path d="M48 8h44l-12 42H60L48 8Z" class="frame-fill-secondary"></path>
          <circle cx="70" cy="76" r="54" class="frame-stroke-thick frame-stroke-primary"></circle>
          <circle cx="70" cy="76" r="45" class="frame-stroke-thin frame-stroke-white"></circle>
        </svg>
      ${end}`;
    }
    if (key === "dragon_orbit") {
      return `${start}
        <svg class="unq-ref-avatar-frame-svg unq-ref-dragon-frame-svg" viewBox="0 0 140 140" preserveAspectRatio="none">
          <defs>
            <linearGradient id="dragon-orbit-gold" x1="18" y1="18" x2="122" y2="122" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#FFF4D0"></stop>
              <stop offset="0.42" stop-color="#FFD500"></stop>
              <stop offset="1" stop-color="#E53E6D"></stop>
            </linearGradient>
          </defs>
          <g class="unq-ref-dragon-frame-spin">
            <circle cx="70" cy="70" r="57" fill="none" stroke="url(#dragon-orbit-gold)" stroke-width="2.2" stroke-dasharray="5 7" opacity="0.72"></circle>
            <path d="M105 31c-18-13-44-13-62 1-19 15-25 42-13 63 11 20 35 31 58 23 18-6 31-22 34-40" fill="none" stroke="url(#dragon-orbit-gold)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"></path>
            <path d="M105 31l13-10-4 17 15 7-18 4-5 17-7-15-18 1 13-12-6-16 17 7Z" fill="#FFD500" stroke="#111111" stroke-width="1.8" stroke-linejoin="round"></path>
            <path d="M58 22l8 10-13 1M36 47l14 4-10 10M31 82l14-4-2 14M69 121l6-13 8 11M101 103l-13-2 8-10" fill="none" stroke="#FFF4D0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"></path>
            <circle cx="113" cy="34" r="2" fill="#111111"></circle>
          </g>
        </svg>
      ${end}`;
    }

    return "";
  }

  function normalizeHexColor(value) {
    const raw = String(value || "").trim().toLowerCase();
    return /^#[0-9a-f]{6}$/.test(raw) ? raw : "";
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isSupportedButtonHref(value) {
    return /^(https?:\/\/|mailto:|tel:|card:)/i.test(String(value || "").trim());
  }

  function parseCardDigits(rawValue) {
    const digits = String(rawValue || "").replace(/\D/g, "");
    if (digits.length < 12 || digits.length > 19) {
      return "";
    }
    return digits;
  }

  function detectCardBrand(digits) {
    const value = String(digits || "");
    if (!value) return "Карта";
    if (/^(?:8600|5614)\d{12}$/.test(value)) return "Uzcard";
    if (/^9860\d{12}$/.test(value)) return "Humo";
    if (/^220[0-4]\d{12}$/.test(value)) return "Mir";
    if (/^4\d{12}(\d{3})?(\d{3})?$/.test(value)) return "Visa";
    if (/^(5[1-5]\d{14}|2(?:2[2-9]\d{12}|[3-6]\d{13}|7[01]\d{12}|720\d{12}))$/.test(value)) return "Mastercard";
    if (/^3[47]\d{13}$/.test(value)) return "American Express";
    if (/^62\d{14,17}$/.test(value)) return "UnionPay";
    if (/^(?:2131|1800|35\d{3})\d{11,14}$/.test(value)) return "JCB";
    if (/^(?:50|5[6-9]|6\d)\d{10,17}$/.test(value)) return "Maestro";
    return "Карта";
  }

  function normalizeButtonUrl(rawUrl, type, label) {
    const input = String(rawUrl || "").trim();
    const kind = String(type || "other")
      .trim()
      .toLowerCase();
    const labelRaw = String(label || "").trim().toLowerCase();
    const cardLikeLabel = /(карта|card)/i.test(labelRaw);
    const mapLikeLabel = /(map|maps|geo|location|локац)/i.test(labelRaw);
    if (!input) return "";

    if (isSupportedButtonHref(input)) {
      return input;
    }

    if (kind === "card" || cardLikeLabel) {
      const digits = parseCardDigits(input);
      return digits ? `card:${digits}` : "";
    }

    if (kind === "map" || mapLikeLabel) {
      return `https://maps.google.com/?q=${encodeURIComponent(input)}`;
    }

    if (kind === "phone") {
      const compact = input.replace(/\s+/g, "");
      return compact ? `tel:${compact}` : "";
    }

    if (kind === "email") {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)) {
        return `mailto:${input}`;
      }
      return "";
    }

    if (kind === "website" || kind === "other") {
      if (/^[^\s]+\.[^\s]+$/.test(input) && !input.startsWith("@")) {
        return `https://${input}`;
      }
    }

    if (kind === "telegram") {
      const normalized = input
        .replace(/^@+/, "")
        .replace(/^(?:https?:\/\/)?(?:www\.)?(?:t(?:elegram)?\.me)\//i, "")
        .trim();
      return normalized ? `https://t.me/${normalized}` : "";
    }

    if (kind === "instagram") {
      const normalized = input
        .replace(/^@+/, "")
        .replace(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\//i, "")
        .replace(/\/+$/, "")
        .trim();
      return normalized ? `https://instagram.com/${normalized}` : "";
    }

    if (kind === "tiktok") {
      const normalized = input
        .replace(/^https?:\/\/(www\.)?tiktok\.com\//i, "")
        .replace(/^@+/, "")
        .replace(/\/+$/, "")
        .trim();
      if (!normalized) return "";
      return normalized.startsWith("@") ? `https://tiktok.com/${normalized}` : `https://tiktok.com/@${normalized}`;
    }

    if (kind === "youtube") {
      if (/^(?:@[\w.-]+)$/i.test(input)) {
        return `https://youtube.com/${input}`;
      }
      if (/^[\w.-]+$/i.test(input)) {
        return `https://youtube.com/@${input}`;
      }
    }

    if (kind === "whatsapp") {
      const digits = input.replace(/[^\d]/g, "");
      return digits ? `https://wa.me/${digits}` : "";
    }

    return input;
  }

  function normalizeOnlineStatus(value) {
    const status = value && typeof value === "object" ? value : null;
    if (!status) {
      return null;
    }
    const label = String(status.label || status.text || "").trim();
    if (!label) {
      return null;
    }
    return {
      label,
      isOnline: Boolean(status.isOnline || status.is_online),
      lastSeenAt: String(status.lastSeenAt || status.last_seen_at || "").trim(),
    };
  }

  function normalizeCard(input) {
    const card = input && typeof input === "object" ? input : {};
    const plan = card.tariff === "premium" ? "premium" : "none";
    const buttonLimit = 9;
    const tags = Array.isArray(card.tags)
      ? card.tags
        .map((tag) => String((tag && typeof tag === "object" ? tag.label : tag) || "").trim())
        .filter(Boolean)
      : [];
    const buttons = Array.isArray(card.buttons)
      ? card.buttons
        .map((button) => {
          const rawType = String(button?.type || "other")
            .trim()
            .toLowerCase();
          const normalizedType = rawType === "карта" ? "card" : rawType;
          const label = String(button?.label || "").trim();
          const url = normalizeButtonUrl(button?.href || button?.value || button?.url || "", normalizedType, label);
          const type = url.startsWith("card:") ? "card" : normalizedType;
          return { type, label, url };
        })
        .filter((button) => button.label && isSupportedButtonHref(button.url))
        .slice(0, buttonLimit)
      : [];
    const name = String(card.name || "").trim() || "UNQX User";
    const avatarUrl = String(card.avatarUrl || "").trim();
    const pets = Array.isArray(card.pets)
      ? card.pets
        .map((pet) => {
          const petType = String(pet?.petType || "").trim().toLowerCase();
          if (!PET_TYPE_KEYS.includes(petType)) {
            return null;
          }
          const displayName = String(pet?.displayName || "").trim();
          if (!displayName) {
            return null;
          }
          return {
            id: String(pet?.id || "").trim(),
            petType,
            label: String(pet?.label || PET_TYPE_LABELS[petType] || petType).trim(),
            assetUrl: String(pet?.assetUrl || PET_ASSET_URLS[petType] || "").trim(),
            displayName,
            priceSnapshot: Number.isFinite(Number(pet?.priceSnapshot)) ? Number(pet.priceSnapshot) : 0,
            isVisible: pet?.isVisible !== false,
            createdAt: pet?.createdAt || null,
          };
        })
        .filter(Boolean)
      : [];
    const slugSaleListingsRaw = card.slugSaleListings && typeof card.slugSaleListings === "object"
      ? card.slugSaleListings
      : {};
    const slugSaleListings = Object.fromEntries(
      Object.entries(slugSaleListingsRaw)
        .map(([key, value]) => {
          const slugKey = String(key || "").trim().toUpperCase();
          const salePrice = Number(value && typeof value === "object" ? value.salePrice : value);
          return slugKey && Number.isFinite(salePrice) && salePrice > 0 ? [slugKey, { salePrice }] : null;
        })
        .filter(Boolean),
    );
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => (part[0] ? part[0].toUpperCase() : ""))
      .join("");
    return {
      slug: String(card.slug || "").toUpperCase(),
      slugs: Array.isArray(card.slugs)
        ? card.slugs
          .map((value) => String(value || "").trim().toUpperCase())
          .filter(Boolean)
        : [],
      slugSaleListings,
      tariff: plan,
      theme: (() => {
        const rawTheme = typeof card.theme === "string" ? card.theme : "";
        const normalizedTheme = rawTheme === "royal_ivory" ? "sage_luxe" : rawTheme;
        if (SEASONAL_THEME_KEYS.includes(normalizedTheme) && card.seasonalTheme !== normalizedTheme) return "default_dark";
        return THEME_KEYS.includes(normalizedTheme) ? normalizedTheme : "default_dark";
      })(),
      avatarFrame: (() => {
        const rawFrame = String(card.avatarFrame || "").trim().toLowerCase();
        return AVATAR_FRAME_KEYS.includes(rawFrame) ? rawFrame : "none";
      })(),
      emojiBackgroundPack: (() => {
        const rawPack = String(card.emojiBackgroundPack || "").trim().toLowerCase();
        return EMOJI_BACKGROUND_PACK_KEYS.includes(rawPack) ? rawPack : "none";
      })(),
      customColor: normalizeHexColor(card.customColor),
      name,
      wallAuthorLabel: String(card.wallAuthorLabel || name).trim() || name,
      role: String(card.role || "").trim(),
      onlineStatus: normalizeOnlineStatus(card.onlineStatus || card.online_status),
      bio: String(card.bio || "").trim(),
      phone: String(card.phone || "").trim(),
      avatarUrl: avatarUrl || null,
      initials: initials || "UN",
      tags,
      buttons,
      verified: Boolean(card.verified),
      verifiedCompany: String(card.verifiedCompany || "").trim(),
      hashtag: String(card.hashtag || "").trim(),
      address: String(card.address || "").trim(),
      postcode: String(card.postcode || "").trim(),
      email: String(card.email || "").trim(),
      extraPhone: String(card.extraPhone || "").trim(),
      showBranding: card.showBranding !== false,
      selectedTrack: (() => {
        const track = card.selectedTrack && typeof card.selectedTrack === "object" ? card.selectedTrack : null;
        if (!track) return null;
        const title = String(track.title || "").trim();
        const audioUrl = String(track.audioUrl || track.audio_url || "").trim();
        return title && audioUrl ? { title, audioUrl } : null;
      })(),
      selectedPet: (() => {
        const pet = card.selectedPet && typeof card.selectedPet === "object" ? card.selectedPet : null;
        if (!pet) return null;
        const id = String(pet.id || "").trim();
        const name = String(pet.name || pet.title || "").trim();
        const imageUrl = String(pet.imageUrl || pet.image_url || pet.url || "").trim();
        const eventName = String(pet.eventName || pet.event_name || "").trim();
        const price = Math.max(0, Math.trunc(Number(pet.price || 0)));
        return imageUrl ? { id, name, imageUrl, eventName, price } : null;
      })(),
      selectedPets: (() => {
        const source = Array.isArray(card.selectedPets)
          ? card.selectedPets
          : (card.selectedPet ? [card.selectedPet] : []);
        return source
          .map((pet) => {
            const id = String(pet?.id || "").trim();
            const name = String(pet?.name || pet?.displayName || pet?.title || "").trim();
            const imageUrl = String(pet?.imageUrl || pet?.image_url || pet?.url || "").trim();
            const eventName = String(pet?.eventName || pet?.event_name || "").trim();
            const price = Math.max(0, Math.trunc(Number(pet?.price || 0)));
            return imageUrl ? { id, name, imageUrl, eventName, price } : null;
          })
          .filter(Boolean)
          .slice(0, 3);
      })(),
      viewsLabel: String(card.viewsLabel || "").trim(),
      pets,
    };
  }

  function getVisibleCardPets(card) {
    const items = Array.isArray(card?.pets) ? card.pets.filter((item) => item && item.isVisible !== false) : [];
    items.sort((left, right) => {
      const slotA = Number.isFinite(PET_RENDER_PRIORITY[left?.petType]) ? PET_RENDER_PRIORITY[left.petType] : 99;
      const slotB = Number.isFinite(PET_RENDER_PRIORITY[right?.petType]) ? PET_RENDER_PRIORITY[right.petType] : 99;
      if (slotA !== slotB) {
        return slotA - slotB;
      }
      const timeA = new Date(left?.createdAt || 0).getTime();
      const timeB = new Date(right?.createdAt || 0).getTime();
      if (timeA !== timeB) return timeA - timeB;
      return String(left?.id || "").localeCompare(String(right?.id || ""));
    });
    return items.slice(0, 3);
  }

  function getPetSlotNames(count) {
    if (count >= 3) return ["left", "top-right", "bottom-right"];
    if (count === 2) return ["left", "top-right"];
    if (count === 1) return ["top-right"];
    return [];
  }

  function renderPetDecorations(card) {
    const pets = getVisibleCardPets(card);
    if (!pets.length) return "";
    const slotNames = getPetSlotNames(pets.length);
    return `<div class="unq-ref-pets" data-pet-count="${esc(String(pets.length))}" aria-label="Питомцы визитки">
      ${pets
        .map((pet, index) => {
          const slot = slotNames[index] || "right";
          return `<figure class="unq-ref-pet unq-ref-pet--${esc(slot)}" data-pet-type="${esc(pet.petType)}">
            <div class="unq-ref-pet-visual">
              <img src="${esc(pet.assetUrl)}" alt="${esc(pet.displayName)}" class="unq-ref-pet-image" loading="lazy" />
            </div>
            <figcaption class="unq-ref-pet-meta">
              <span class="unq-ref-pet-name">${esc(pet.displayName)}</span>
            </figcaption>
          </figure>`;
        })
        .join("")}
    </div>`;
  }

  function iconSvg(name) {
    const map = {
      share:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.25"></circle><circle cx="6" cy="12" r="2.25"></circle><circle cx="18" cy="19" r="2.25"></circle><path d="m8 11 7.5-4.3M8 13l7.5 4.3"></path></svg>',
      verified:
        '<svg class="h-4 w-4 text-neutral-500" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2.5l2.2 1.8 2.8-.3 1.2 2.5 2.5 1.2-.3 2.8L21.5 12l-1.8 2.2.3 2.8-2.5 1.2-1.2 2.5-2.8-.3L12 21.5l-2.2-1.8-2.8.3-1.2-2.5-2.5-1.2.3-2.8L2.5 12l1.8-2.2-.3-2.8 2.5-1.2 1.2-2.5 2.8.3L12 2.5Zm-1.1 13.1 5-5-1.1-1.1-3.9 3.9-1.8-1.8-1.1 1.1 2.9 2.9Z"></path></svg>',
      phone: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3 5.2 2 2 0 0 1 5 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .8 2.9a2 2 0 0 1-.5 2.1L9 11a16 16 0 0 0 4 4l1.3-1.3a2 2 0 0 1 2.1-.5c.9.4 1.9.7 2.9.8a2 2 0 0 1 1.7 1.9Z"></path></svg>',
      telegram:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 3 2.7 10.4a1 1 0 0 0 .1 1.9l4.6 1.4 1.7 5.3a1 1 0 0 0 1.7.4l2.6-3 4.8 3.6a1 1 0 0 0 1.6-.6L22 4a1 1 0 0 0-1.4-1Z"></path><path d="m7.5 13.5 10.1-7.3"></path></svg>',
      message: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8.5 8.5 0 0 1-8.5 8.5A8.7 8.7 0 0 1 8 19.2L3 21l1.8-5A8.7 8.7 0 0 1 3.5 12 8.5 8.5 0 1 1 21 12Z"></path></svg>',
      instagram:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"></rect><circle cx="12" cy="12" r="4"></circle><circle cx="17.5" cy="6.5" r="0.8"></circle></svg>',
      discord:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="6"></rect><circle cx="10" cy="12" r="1"></circle><circle cx="14" cy="12" r="1"></circle><path d="M9 15c1 1 2 1 3 0"></path></svg>',
      github:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9 4 12l4 3M16 9l4 3-4 3M10 19l4-14"></path></svg>',
      facebook:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 9h4M14 9v11M14 9h-3a3 3 0 0 1 3-3h3"></path></svg>',
      x: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4l14 16M19 4L5 20"></path></svg>',
      steam:
        '<svg class="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="16.6" cy="7.4" r="2.7"></circle><circle cx="7.6" cy="16.4" r="2.9"></circle><path d="M9.1 14.9 15 9a3.9 3.9 0 0 0 0 5.6l-3.3 3.3a3.9 3.9 0 0 1-5.6 0l3-3z" opacity="0.35"></path></svg>',
      click:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M7 17 17 7M12 2v4M12 18v4M2 12h4M18 12h4"></path></svg>',
      globe: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path></svg>',
      arrow: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"></path></svg>',
      location:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"></path><circle cx="12" cy="10" r="2.8"></circle></svg>',
      email: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z"></path><path d="m4 7 8 6 8-6"></path></svg>',
      hashtag: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 3-2 18M16 3l-2 18M4 9h16M3 15h16"></path></svg>',
      heart:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.75 4.9 13.86a5.56 5.56 0 0 1 0-7.94 5.39 5.39 0 0 1 7.67 0L12 6.49l-.57-.57a5.39 5.39 0 0 1 7.67 0 5.56 5.56 0 0 1 0 7.94L12 20.75Z"></path></svg>',
      heartFilled:
        '<svg class="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M11.457 20.78a.75.75 0 0 0 1.086 0l6.558-6.36a5.56 5.56 0 0 0 0-7.94 5.39 5.39 0 0 0-7.67 0L12 7.05l-.57-.57a5.39 5.39 0 0 0-7.67 0 5.56 5.56 0 0 0 0 7.94l6.558 6.36Z"></path></svg>',
      comment:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"></path></svg>',
      image:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"></rect><circle cx="8.2" cy="9" r="1.6"></circle><path d="m6 17 4.6-4.8 3.1 3.1 2.8-2.8L18 14"></path></svg>',
      expand:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h5v5M20 4l-7 7M9 20H4v-5M4 20l7-7"></path></svg>',
      send:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2 11 13"></path><path d="M22 2 15 22l-4-9-9-4 20-7Z"></path></svg>',
      linkedin:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"></rect><path d="M8 10v6M8 8.2v.1M12 16v-3.2c0-1.2.9-2.1 2-2.1 1.2 0 2 .9 2 2.1V16"></path></svg>',
      tiktok:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4v8.8a4 4 0 1 1-2.8-3.8"></path><path d="M14.5 4c.8 1.7 2.2 2.8 4 3.1"></path></svg>',
      youtube:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5.5" width="19" height="13" rx="3.4"></rect><path d="m10 9.2 5.8 2.8-5.8 2.8z"></path></svg>',
      save: '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 11l4 4 4-4M4 20h16"></path></svg>',
      card:
        '<svg class="icon-stroke h-4 w-4" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"></rect><path d="M3 10h18"></path></svg>',
    };

    return map[name] || map.arrow;
  }

  function classifyButton(button) {
    switch (button.type) {
      case "phone":
        return "phone";
      case "telegram":
        return "telegram";
      case "instagram":
        return "instagram";
      case "tiktok":
        return "tiktok";
      case "youtube":
        return "youtube";
      case "website":
        return "globe";
      case "map":
        return "location";
      case "card":
        return "card";
      case "email":
        return "email";
      case "whatsapp":
        return "message";
      default:
        break;
    }

    const signature = `${button.label} ${button.url}`.toLowerCase();
    if (/(steam|steamcommunity|steampowered)/.test(signature)) {
      return "steam";
    }
    if (/(discord|discord\.gg)/.test(signature)) {
      return "discord";
    }
    if (/(github|gitlab|bitbucket)/.test(signature)) {
      return "github";
    }
    if (/(facebook|fb\.com)/.test(signature)) {
      return "facebook";
    }
    if (/(twitter|x\.com)/.test(signature)) {
      return "x";
    }
    if (/(whatsapp|wa\.me)/.test(signature)) {
      return "message";
    }
    if (/(linkedin)/.test(signature)) {
      return "linkedin";
    }
    if (/(telegram|t\.me|message|chat)/.test(signature)) {
      return "telegram";
    }
    if (/(instagram|insta)/.test(signature)) {
      return "instagram";
    }
    if (/(youtube|youtu\.be)/.test(signature)) {
      return "youtube";
    }
    if (/(tiktok|tik tok)/.test(signature)) {
      return "tiktok";
    }
    if (/(phone|call|tel)/.test(signature)) {
      return "phone";
    }
    if (/(mail|email)/.test(signature)) {
      return "email";
    }
    if (/(site|web|link|globe|www)/.test(signature)) {
      return "globe";
    }
    if (/(карта|map|maps|geo|location|loc)/.test(signature)) {
      return "location";
    }
    if (/(click|pay|payment|card|merchant)/.test(signature)) {
      return "click";
    }
    if (/(steam|trade|shop|store|market)/.test(signature)) {
      return "arrow";
    }
    return "arrow";
  }

  function findSocialUrl(buttons, patterns) {
    const found = buttons.find((button) => patterns.some((pattern) => pattern.test(`${button.label} ${button.url}`)));
    return found ? found.url : "";
  }

  function renderSocialLink(link) {
    const active = /^https?:\/\//i.test(link.url);
    if (!active) return "";

    return `<a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer" class="unq-ref-social-link" aria-label="${esc(link.label)}">${iconSvg(link.icon)}</a>`;
  }

  function formatWallDateTime(value) {
    const date = new Date(value || "");
    if (Number.isNaN(date.getTime())) {
      return "—";
    }
    const formatter = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Asia/Tashkent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    const parts = Object.create(null);
    for (const part of formatter.formatToParts(date)) {
      if (part.type !== "literal") {
        parts[part.type] = part.value;
      }
    }
    return `${parts.hour || "00"}:${parts.minute || "00"} ${parts.day || "00"}.${parts.month || "00"}.${parts.year || "0000"}`;
  }

  function renderWallPostContent(value) {
    return esc(String(value || "")).replace(/\n/g, "<br>");
  }

  function renderWallAuthorIdentity({ label, verified = false, href = "", nameClass = "", verifiedClass = "", dataAttr = "" } = {}) {
    const normalizedLabel = String(label || "").trim() || "UNQX User";
    const nameHtml = `<span class="${esc(nameClass)}">${esc(normalizedLabel)}</span>`;
    const verifiedHtml = verified ? `<span class="${esc(verifiedClass)}">${iconSvg("verified")}</span>` : "";
    const contentHtml = `${nameHtml}${verifiedHtml}`;
    const normalizedHref = String(href || "").trim();
    if (!normalizedHref) {
      return contentHtml;
    }
    const attributeSuffix = dataAttr ? ` ${dataAttr}` : "";
    return `<a href="${esc(normalizedHref)}" class="unq-wall-author-link"${attributeSuffix}>${contentHtml}</a>`;
  }

  const WALL_SCROLLABLE_COMMENT_COUNT = 5;
  const WALL_COMMENT_CONTENT_MAX = 1000;

  function normalizeWallForRender(rawWall) {
    if (!rawWall || typeof rawWall !== "object" || rawWall.enabled === false) {
      return null;
    }
    const items = Array.isArray(rawWall.items)
      ? rawWall.items
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const comments = Array.isArray(item.comments)
            ? item.comments
              .map((comment) => {
                if (!comment || typeof comment !== "object") return null;
                const author = comment.author && typeof comment.author === "object" ? comment.author : {};
                return {
                  id: String(comment.id || "").trim(),
                  postId: String(comment.postId || "").trim(),
                  userId: String(comment.userId || "").trim(),
                  content: String(comment.content || ""),
                  createdAt: comment.createdAt || null,
                  updatedAt: comment.updatedAt || null,
                  viewerCanDelete: Boolean(comment.viewerCanDelete),
                  isBusyDelete: Boolean(comment.isBusyDelete),
                  author: {
                    id: String(author.id || comment.userId || "").trim(),
                    name: String(author.name || "UNQX User").trim() || "UNQX User",
                    wallAuthorLabel: String(author.wallAuthorLabel || author.name || "UNQX User").trim() || "UNQX User",
                    verified: Boolean(author.verified),
                    profileHref: String(author.profileHref || "").trim() || null,
                    avatarUrl: String(author.avatarUrl || "").trim() || null,
                    initials: String(author.initials || "").trim() || "UN",
                  },
                };
              })
              .filter((comment) => comment && comment.id)
            : [];
          return {
            id: String(item.id || "").trim(),
            content: String(item.content || ""),
            commentsEnabled: item.commentsEnabled !== false,
            createdAt: item.createdAt || null,
            updatedAt: item.updatedAt || null,
            likesCount: Number(item.likesCount || 0),
            commentsCount: Math.max(0, Number(item.commentsCount || comments.length)),
            comments,
            viewerHasLiked: Boolean(item.viewerHasLiked),
            viewerCanLike: Boolean(item.viewerCanLike),
            isEdited: Boolean(item.isEdited),
            isBusy: Boolean(item.isBusy),
            commentDraft: String(item.commentDraft || ""),
            isCommentBusy: Boolean(item.isCommentBusy),
            isCommentsExpanded: Boolean(item.isCommentsExpanded),
          };
        })
        .filter((item) => item && item.id)
      : [];
    const pagination = rawWall.pagination && typeof rawWall.pagination === "object" ? rawWall.pagination : {};
    return {
      activeTab: ["posts", "wishlist"].includes(rawWall.activeTab) ? rawWall.activeTab : "card",
      hasUnreadPosts: Boolean(rawWall.hasUnreadPosts),
      items,
      pagination: {
        page: Math.max(1, Number(pagination.page || 1)),
        pageSize: Math.max(1, Number(pagination.pageSize || 10)),
        total: Math.max(0, Number(pagination.total || items.length)),
        hasMore: Boolean(pagination.hasMore),
        isLoadingMore: Boolean(pagination.isLoadingMore),
      },
    };
  }

  function getFollowInitials(name) {
    const initials = String(name || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => (part[0] ? part[0].toUpperCase() : ""))
      .join("");
    return initials || "UN";
  }

  function normalizeFollowItemForRender(item) {
    if (!item || typeof item !== "object") {
      return null;
    }
    const name = String(item.name || "UNQX User").trim() || "UNQX User";
    const primarySlug = String(item.primarySlug || "").trim().toUpperCase() || null;
    const profileHref =
      String(item.profileHref || "").trim() || (primarySlug ? `/${encodeURIComponent(primarySlug)}` : null);
    return {
      userId: String(item.userId || "").trim(),
      name,
      initials: String(item.initials || "").trim() || getFollowInitials(name),
      avatarUrl: String(item.avatarUrl || "").trim() || null,
      primarySlug,
      role: String(item.role || "").trim(),
      verified: Boolean(item.verified),
      followedAt: item.followedAt || null,
      isFollowing: Boolean(item.isFollowing),
      canFollow: item.canFollow !== false && Boolean(primarySlug),
      requiresAuth: Boolean(item.requiresAuth),
      isPubliclyReachable: item.isPubliclyReachable !== false && Boolean(profileHref),
      profileHref,
    };
  }

  function normalizeFollowSummaryForRender(rawSummary) {
    const summary = rawSummary && typeof rawSummary === "object" ? rawSummary : {};
    const counts = summary.counts && typeof summary.counts === "object" ? summary.counts : {};
    const viewer = summary.viewer && typeof summary.viewer === "object" ? summary.viewer : {};
    const previews = summary.previews && typeof summary.previews === "object" ? summary.previews : {};
    return {
      counts: {
        followers: Math.max(0, Number(counts.followers || 0)),
        following: Math.max(0, Number(counts.following || 0)),
      },
      viewer: {
        isFollowing: Boolean(viewer.isFollowing),
        canFollow: Boolean(viewer.canFollow),
        requiresAuth: Boolean(viewer.requiresAuth),
      },
      unreadFollowersCount: Math.max(0, Number(summary.unreadFollowersCount || 0)),
      previews: {
        following: Array.isArray(previews.following)
          ? previews.following.map(normalizeFollowItemForRender).filter(Boolean)
          : [],
      },
    };
  }

  function normalizeFollowDialogForRender(rawDialog) {
    const dialog = rawDialog && typeof rawDialog === "object" ? rawDialog : {};
    const type = dialog.type === "followers" ? "followers" : "following";
    const pagination = dialog.pagination && typeof dialog.pagination === "object" ? dialog.pagination : {};
    return {
      open: Boolean(dialog.open),
      type,
      title: type === "followers" ? "Подписчики" : "Подписки",
      loading: Boolean(dialog.loading),
      error: String(dialog.error || "").trim(),
      items: Array.isArray(dialog.items)
        ? dialog.items.map(normalizeFollowItemForRender).filter(Boolean)
        : [],
      pagination: {
        page: Math.max(1, Number(pagination.page || 1)),
        pageSize: Math.max(1, Number(pagination.pageSize || 20)),
        total: Math.max(0, Number(pagination.total || 0)),
        hasMore: Boolean(pagination.hasMore),
      },
    };
  }

  function renderCardView(input, options = {}) {
    const card = normalizeCard(input);
    const theme = resolveCustomTheme(card.theme, options.customThemeTokens);
    const shareUrl = String(options.shareUrl || "").trim() || window.location.href;
    const showPausedBanner = Boolean(options.showPausedBanner);
    const pausedText = String(options.pausedText || "Визитка на паузе - посетители видят заглушку");
    const viewsLabel = String(options.viewsLabel || card.viewsLabel || "0 просмотров");
    const viewerCommentComposerRaw =
      options.viewerCommentComposer && typeof options.viewerCommentComposer === "object"
        ? options.viewerCommentComposer
        : null;
    const viewerCommentComposer = {
      avatarUrl: String(viewerCommentComposerRaw?.avatarUrl || "").trim() || "/brand/default-avatar.svg",
      initials: String(viewerCommentComposerRaw?.initials || "").trim() || "UN",
      placeholder: String(viewerCommentComposerRaw?.placeholder || "").trim() || "Добавьте ответ...",
    };
    const slugItems = card.slugs.length > 0 ? card.slugs : [card.slug];
    const slugSaleListings = card.slugSaleListings && typeof card.slugSaleListings === "object"
      ? card.slugSaleListings
      : {};
    const activeSlugKey = String(card.slug || "").trim().toUpperCase();
    const activeSaleListing = slugSaleListings[activeSlugKey];
    const activeSalePrice = Number(activeSaleListing?.salePrice || 0);
    const slugSaleBubbleText = Number.isFinite(activeSalePrice) && activeSalePrice > 0
      ? `Владелец выставил на продажу за ${activeSalePrice.toLocaleString("ru-RU")} сум`
      : "";
    const slugSaleBubbleHtml = `<div class="unq-ref-sale-bubble" data-slug-sale-bubble${slugSaleBubbleText ? "" : " hidden"}>${esc(slugSaleBubbleText)}</div>`;
    const score = options.score && typeof options.score === "object" ? options.score : null;
    const topBadge = options.topBadge && typeof options.topBadge === "object" ? options.topBadge : null;
    const officialUnqBadge = options.officialUnqBadge && typeof options.officialUnqBadge === "object" ? options.officialUnqBadge : null;
    const staffBadge = options.staffBadge && typeof options.staffBadge === "object" ? options.staffBadge : null;
    const limitedCardBadge = options.limitedCardBadge && typeof options.limitedCardBadge === "object" ? options.limitedCardBadge : null;
    const wall = normalizeWallForRender(options.wall);
    const wishlistItems = Array.isArray(options.wishlist) ? options.wishlist.filter((item) => item && item.isVisible !== false) : [];
    const followSummary = normalizeFollowSummaryForRender(options.followSummary);
    const followDialog = normalizeFollowDialogForRender(options.followDialog);
    const busyFollowSlugs = new Set(
      Array.isArray(options.followBusySlugs)
        ? options.followBusySlugs.map((value) => String(value || "").trim().toUpperCase()).filter(Boolean)
        : [],
    );
    const ownerProfileHrefRaw = card.slug ? `/${encodeURIComponent(card.slug)}` : "";
    const ownerProfileHref = ownerProfileHrefRaw;
    const isOwnerFollowBusy = busyFollowSlugs.has(String(card.slug || "").trim().toUpperCase());
    const followToggleLabel = followSummary.viewer.isFollowing ? "Отписаться" : "Подписаться";
    const followButtonHtml = followSummary.viewer.canFollow
      ? `
          <button
            type="button"
            class="unq-ref-follow-toggle unq-ref-follow-toggle--hero${followSummary.viewer.isFollowing ? " is-active" : ""}"
            data-follow-toggle
            data-follow-slug="${esc(card.slug)}"
            data-following="${followSummary.viewer.isFollowing ? "true" : "false"}"
            data-login-next="${esc(ownerProfileHref || "/")}"
            aria-pressed="${followSummary.viewer.isFollowing ? "true" : "false"}"
            ${isOwnerFollowBusy ? "disabled" : ""}
          >
            ${esc(isOwnerFollowBusy ? "..." : followToggleLabel)}
          </button>
        `
      : "";
    const followStatsHtml = `
      <div class="unq-ref-social-stats" aria-label="Подписки и подписчики">
        <button type="button" class="unq-ref-social-stat" data-follow-open="followers">
          <span class="unq-ref-social-value">${Number(followSummary.counts.followers || 0).toLocaleString("ru-RU")}</span>
          <span class="unq-ref-social-label">Подписчики</span>
        </button>
        <button type="button" class="unq-ref-social-stat" data-follow-open="following">
          <span class="unq-ref-social-value">${Number(followSummary.counts.following || 0).toLocaleString("ru-RU")}</span>
          <span class="unq-ref-social-label">Подписки</span>
        </button>
      </div>
    `;

    const tagsHtml =
      card.tags.length > 0
        ? `<div class="unq-ref-tags">${card.tags.map((tag) => `<span class="unq-ref-tag">${esc(tag)}</span>`).join("")}</div>`
        : "";

    const buttonsHtml =
      card.buttons.length > 0
        ? card.buttons
          .map((button, index) => {
            const buttonKind = classifyButton(button);
            const toneClass = "is-secondary";
            if (button.type === "card") {
              const cardDigits = parseCardDigits(String(button.url || "").replace(/^card:/i, ""));
              if (!cardDigits) {
                return "";
              }
              const brand = detectCardBrand(cardDigits);
              const rawLabel = String(button.label || "").trim();
              const labelLower = rawLabel.toLowerCase();
              const useDefaultLabel = !rawLabel || labelLower === "карта" || labelLower === "card";
              const brandUpper = brand ? String(brand).toUpperCase() : "";
              const buttonLabel = useDefaultLabel
                ? brand && brand !== "Карта"
                  ? `Карта (${brandUpper})`
                  : "Карта"
                : rawLabel;
              return `<button type="button" data-track-action data-button-type="card" data-copy-card="${esc(cardDigits)}" class="public-card-button unq-ref-action-btn ${toneClass}">${iconSvg("card")}<span>${esc(buttonLabel)}</span></button>`;
            }
            return `<a href="${esc(button.url)}" target="_blank" rel="noopener noreferrer" data-track-action data-button-type="${esc(button.type || "other")}" class="public-card-button unq-ref-action-btn ${toneClass}">${iconSvg(buttonKind)}<span>${esc(button.label)}</span></a>`;
          })
          .filter(Boolean)
          .join("")
        : '<p class="unq-ref-empty-buttons">Владелец пока не добавил контактные кнопки.</p>';
    const scoreBlock = score
      ? `<div class="unq-score-block">
          <div class="unq-score-head">
            <span class="unq-score-label">UNQ SCORE</span>
            ${score.rarityLabel ? `<span class="unq-rarity-badge">${esc(score.rarityLabel)}</span>` : ""}
          </div>
          <div class="unq-score-row">
            <span class="unq-score-value">${Number(score.score || 0)}</span>
            <span class="unq-score-top">Топ ${Number(score.topPercent || 100)}%</span>
          </div>
          ${score.isForming
        ? '<p class="unq-score-note">UNQ Score формируется · обновляется каждые 24ч</p>'
        : `<div class="unq-score-progress"><span style="width:${Math.max(0, Math.min(100, (Number(score.score || 0) / 999) * 100)).toFixed(2)}%"></span></div>`
      }
        </div>`
      : "";

    const socialLinks = [
      { label: "Telegram", url: findSocialUrl(card.buttons, [/telegram/i, /t\.me/i]), icon: "telegram" },
      { label: "WhatsApp", url: findSocialUrl(card.buttons, [/whatsapp/i, /wa\.me/i]), icon: "message" },
      { label: "Instagram", url: findSocialUrl(card.buttons, [/instagram/i, /insta/i]), icon: "instagram" },
      { label: "LinkedIn", url: findSocialUrl(card.buttons, [/linkedin/i]), icon: "linkedin" },
      { label: "TikTok", url: findSocialUrl(card.buttons, [/tiktok/i, /tik tok/i]), icon: "tiktok" },
      { label: "YouTube", url: findSocialUrl(card.buttons, [/youtube/i, /youtu\.be/i]), icon: "youtube" },
    ];
    const activeSocialLinks = socialLinks.filter((link) => /^https?:\/\//i.test(link.url));

    const mainHashtag = card.hashtag ? (card.hashtag.startsWith("#") ? card.hashtag : `#${card.hashtag}`) : "#UnqPower2026";
    const aboutAddress = card.address;
    const aboutEmail = card.email;
    const aboutPhone = card.extraPhone;
    const aboutPostcode = card.postcode;
    const aboutItems = [
      aboutAddress ? `<p>${iconSvg("location")}<span>${esc(aboutAddress)}</span></p>` : "",
      aboutEmail ? `<p>${iconSvg("email")}<span>${esc(aboutEmail)}</span></p>` : "",
      aboutPhone ? `<p>${iconSvg("phone")}<span>${esc(aboutPhone)}</span></p>` : "",
      aboutPostcode ? `<p>${iconSvg("hashtag")}<span>Postcode: ${esc(aboutPostcode)}</span></p>` : "",
    ].filter(Boolean);
    const aboutHtml =
      aboutItems.length > 0
        ? `<div class="unq-ref-about">
            <p class="unq-ref-about-title">КОНТАКТЫ</p>
            ${aboutItems.join("")}
          </div>`
        : "";
    const topBadgeHtml =
      topBadge && Number.isFinite(Number(topBadge.rank)) && Number(topBadge.rank) > 0
        ? `<div class="unq-ref-top-badge">Топ #${Math.round(Number(topBadge.rank))} этой недели</div>`
        : "";
    const shellMetaHtml =
      topBadgeHtml || followButtonHtml
        ? `
            <div class="unq-ref-shell-meta${topBadgeHtml ? "" : " is-follow-only"}">
              ${topBadgeHtml || '<span class="unq-ref-shell-meta-spacer" aria-hidden="true"></span>'}
              ${followButtonHtml}
            </div>
          `
        : "";
    const officialUnqLine = officialUnqBadge ? String(officialUnqBadge.line || "").trim() : "";
    const officialUnqTitle = officialUnqBadge ? String(officialUnqBadge.title || "").trim() : "";
    const officialUnqHtml =
      officialUnqLine || officialUnqTitle
        ? `<div class="unq-ref-official-unq" role="status">
            ${officialUnqTitle ? `<p class="unq-ref-official-unq-kicker">${esc(officialUnqTitle)}</p>` : ""}
            ${officialUnqLine ? `<p class="unq-ref-official-unq-line">${esc(officialUnqLine)}</p>` : ""}
          </div>`
        : "";
    const staffBadgeLine = staffBadge ? String(staffBadge.line || "").trim() : "";
    const staffBadgeTitle = staffBadge ? String(staffBadge.title || "").trim() : "";
    const staffBadgeHtml =
      staffBadgeLine || staffBadgeTitle
        ? `<div class="unq-ref-staff-badge" role="status">
            ${staffBadgeTitle ? `<p class="unq-ref-staff-badge-kicker">${esc(staffBadgeTitle)}</p>` : ""}
            ${staffBadgeLine ? `<p class="unq-ref-staff-badge-line">${esc(staffBadgeLine)}</p>` : ""}
          </div>`
        : "";
    const limitedCardTitle = limitedCardBadge ? String(limitedCardBadge.title || "Обладатель лимитированной карты").trim() : "";
    const limitedCardEvent = limitedCardBadge ? String(limitedCardBadge.eventName || "").trim() : "";
    const limitedCardName = limitedCardBadge ? String(limitedCardBadge.cardName || "").trim() : "";
    const limitedCardEdition = limitedCardBadge ? String(limitedCardBadge.editionLabel || "").trim() : "";
    const limitedCardBadgeHtml =
      limitedCardBadge && (limitedCardEvent || limitedCardName || limitedCardEdition)
        ? `<div class="unq-ref-limited-card-badge" role="status">
            <p class="unq-ref-limited-card-badge-kicker">${esc(limitedCardTitle || "Обладатель лимитированной карты")}</p>
            <p class="unq-ref-limited-card-badge-line">
              ${limitedCardEvent ? `<span>${esc(limitedCardEvent)}</span>` : ""}
              ${limitedCardEvent && limitedCardName ? `<span class="unq-ref-limited-card-badge-dot">·</span>` : ""}
              ${limitedCardName ? `<span class="unq-ref-limited-card-badge-card-name">${esc(limitedCardName)}</span>` : ""}
            </p>
            ${limitedCardEdition ? `<p class="unq-ref-limited-card-badge-edition"><span>${esc(limitedCardEdition)}</span></p>` : ""}
          </div>`
        : "";
    const useCustomColor = Boolean(card.customColor);
    const topLineValue =
      theme.tokens.topLineGradient === "none"
        ? theme.tokens.topLineSolid || theme.tokens.accentColor
        : theme.tokens.topLineGradient;
    const reading = window.UNQBrowserTheme?.readingPalette?.(theme.tokens);
    const styleTokens = [
      ...Object.entries(reading || {}).map(([key, value]) => `--reading-${key}:${esc(value)}`),
      `--theme-card-bg:${esc(theme.tokens.cardBg)}`,
      `--theme-surface-bg:${esc(theme.tokens.surfaceBg)}`,
      `--theme-card-border:${esc(theme.tokens.cardBorder)}`,
      `--theme-border:${esc(theme.tokens.borderColor || theme.tokens.accentColor)}`,
      `--theme-text-primary:${esc(theme.tokens.nameColor)}`,
      `--theme-text-secondary:${esc(theme.tokens.roleColor || theme.tokens.mutedColor)}`,
      `--theme-surface-border:${esc(theme.tokens.surfaceBorder)}`,
      `--theme-divider-color:${esc(theme.tokens.dividerColor)}`,
      `--theme-name-color:${esc(theme.tokens.nameColor)}`,
      `--theme-role-color:${esc(theme.tokens.roleColor)}`,
      `--theme-muted-color:${esc(theme.tokens.mutedColor)}`,
      `--theme-accent-color:${esc(theme.tokens.accentColor)}`,
      `--theme-email-color:${esc(theme.tokens.emailColor)}`,
      `--theme-button-primary-bg:${esc(useCustomColor ? card.customColor : theme.tokens.buttonPrimaryBg)}`,
      `--theme-button-primary-text:${esc(theme.tokens.buttonPrimaryText)}`,
      `--theme-button-primary-border:${esc(theme.tokens.buttonPrimaryBorder)}`,
      `--theme-button-secondary-bg:${esc(theme.tokens.buttonSecondaryBg)}`,
      `--theme-button-secondary-text:${esc(theme.tokens.buttonSecondaryText)}`,
      `--theme-button-secondary-border:${esc(theme.tokens.buttonSecondaryBorder)}`,
      `--theme-badge-text:${esc(theme.tokens.badgeText)}`,
      `--theme-badge-bg:${esc(theme.tokens.badgeBg)}`,
      `--theme-badge-border:${esc(theme.tokens.badgeBorder)}`,
      `--theme-top-line:${esc(topLineValue)}`,
      `--theme-avatar-bg:${esc(theme.tokens.avatarBg)}`,
      `--theme-avatar-text:${esc(theme.tokens.avatarText)}`,
      `--theme-avatar-border:${esc(theme.tokens.avatarBorder)}`,
      `--theme-card-radius:${esc(theme.tokens.cardBorderRadius)}`,
      `--theme-card-overlay-opacity:${esc(Number(theme.tokens.cardBgOverlayOpacity || 14) / 100 || 0.14)}`,
      `--theme-surface-radius:${esc(theme.tokens.surfaceBorderRadius || "16px")}`,
      `--theme-button-radius:${esc(theme.tokens.buttonBorderRadius || "9999px")}`,
      `--theme-avatar-radius:${esc(theme.tokens.avatarBorderRadius || "9999px")}`,
      `--theme-badge-radius:${esc(theme.tokens.badgeBorderRadius || "9999px")}`,
      `--theme-font-family:${esc(theme.tokens.fontFamily)}`,
      `--theme-name-font-size:${esc(theme.tokens.nameFontSize || "35px")}`,
      `--theme-name-font-style:${esc(theme.tokens.nameFontStyle)}`,
      `--theme-name-font-weight:${esc(theme.tokens.nameFontWeight)}`,
      `--theme-name-letter-spacing:${esc(theme.tokens.nameLetterSpacing || "-0.03em")}`,
      `--theme-name-text-transform:${esc(theme.tokens.nameTextTransform || "none")}`,
      `--theme-role-font-size:${esc(theme.tokens.roleFontSize || "11px")}`,
      `--theme-role-font-weight:${esc(theme.tokens.roleFontWeight || "500")}`,
      `--theme-role-letter-spacing:${esc(theme.tokens.roleLetterSpacing)}`,
      `--theme-role-text-transform:${esc(theme.tokens.roleTextTransform || "none")}`,
      `--theme-bio-font-size:${esc(theme.tokens.bioFontSize || "13px")}`,
      `--theme-bio-font-weight:${esc(theme.tokens.bioFontWeight || "500")}`,
      `--theme-bio-letter-spacing:${esc(theme.tokens.bioLetterSpacing || "0")}`,
      `--theme-bio-text-transform:${esc(theme.tokens.bioTextTransform || "none")}`,
      `--theme-email-font-size:${esc(theme.tokens.emailFontSize || "20px")}`,
      `--theme-score-label:${esc(theme.tokens.scoreLabelColor)}`,
      `--theme-score-value:${esc(theme.tokens.scoreValueColor)}`,
      `--theme-score-fill:${esc(theme.tokens.scoreBarFill)}`,
      `--theme-score-track:${esc(theme.tokens.scoreBarTrack)}`,
      `--theme-score-percentile:${esc(theme.tokens.scorePercentileColor)}`,
      `--theme-card-shadow:${esc(theme.tokens.cardShadow)}`,
      `--theme-button-shine:${esc(theme.tokens.buttonShineGradient)}`,
    ];
    const rootStyle = ` style="${styleTokens.join(";")};"`;
    const companyHtml =
      card.verifiedCompany || card.verified
        ? `<p class="unq-ref-verified-company"><span class="unq-ref-verified-text">${esc(card.verifiedCompany)}</span>${card.verified ? `<span class="unq-ref-verified-icon">${iconSvg("verified")}</span>` : ""}</p>`
        : "";
    const onlineStatusHtml = card.onlineStatus?.label
      ? `<p class="unq-ref-online-status${card.onlineStatus.isOnline ? " is-online" : ""}">${esc(card.onlineStatus.label)}</p>`
      : "";
    const roleHtml = onlineStatusHtml || (card.role ? `<p class="unq-ref-role">${esc(card.role)}</p>` : "");
    const footBrandingLabel = card.showBranding ? (theme.key === "velours" ? "◆ UNQX" : "• UNQX") : "";
    const detailSections = [
      tagsHtml,
      scoreBlock,
      `<div class="unq-ref-actions">${buttonsHtml}</div>`,
      `<p class="unq-ref-hashtag">${esc(mainHashtag)}</p>`,
      aboutHtml,
      activeSocialLinks.length ? `<div class="unq-ref-social">${activeSocialLinks.map(renderSocialLink).join("")}</div>` : "",
      `<button type="button" class="unq-ref-save interactive-btn" data-save-contact>${iconSvg("save")}<span>Сохранить контакт (.vcf)</span></button>`,
    ].filter((section) => String(section || "").trim());
    const cardDetailsHtml = detailSections.join('<div class="unq-ref-divider"></div>')
      + (theme.key === "vice_city" ? renderViceBay() : "");
    const wallPostsHtml = wall
      ? wall.items.length > 0
        ? wall.items
          .map((item) => {
            const likeIcon = item.viewerHasLiked ? iconSvg("heartFilled") : iconSvg("heart");
            const likeLabel = item.viewerHasLiked ? "Убрать лайк" : "Поставить лайк";
            const comments = Array.isArray(item.comments) ? item.comments : [];
            const commentsEnabled = item.commentsEnabled !== false;
            const postAuthorHtml = renderWallAuthorIdentity({
              label: card.wallAuthorLabel || card.name,
              verified: card.verified,
              href: ownerProfileHref,
              nameClass: "unq-wall-post-name",
              verifiedClass: "unq-wall-post-verified",
              dataAttr: "data-wall-post-author-link",
            });
            const commentsHtml = comments.length
              ? comments
                .map((comment) => {
                  const commentAuthorHtml = renderWallAuthorIdentity({
                    label: comment.author?.wallAuthorLabel || comment.author?.name || "UNQX User",
                    verified: comment.author?.verified,
                    href: comment.author?.profileHref || "",
                    nameClass: "unq-wall-comment-name",
                    verifiedClass: "unq-wall-comment-verified",
                    dataAttr: "data-wall-comment-author-link",
                  });
                  return `
                  <article class="unq-wall-comment" data-wall-comment="${esc(comment.id)}">
                    <span class="unq-wall-comment-thread" aria-hidden="true"></span>
                    <div class="unq-wall-comment-avatar">
                      ${comment.author?.avatarUrl
                    ? `<img src="${esc(comment.author.avatarUrl)}" alt="${esc(comment.author?.wallAuthorLabel || comment.author?.name || "UNQX User")}" class="unq-wall-comment-avatar-img" />`
                    : `<span>${esc(comment.author?.initials || "UN")}</span>`}
                    </div>
                    <div class="unq-wall-comment-body">
                      <div class="unq-wall-comment-line">
                        ${commentAuthorHtml}
                        <span class="unq-wall-comment-date">${esc(formatWallDateTime(comment.createdAt))}</span>
                      </div>
                      <div class="unq-wall-comment-content">${renderWallPostContent(comment.content)}</div>
                    </div>
                    ${comment.viewerCanDelete
                  ? `<button type="button" class="unq-wall-comment-delete" data-wall-comment-delete data-wall-post-id="${esc(item.id)}" data-wall-comment-id="${esc(comment.id)}" ${comment.isBusyDelete ? "disabled" : ""}>${comment.isBusyDelete ? "..." : "Удалить"}</button>`
                  : ""}
                  </article>
                `;
                })
                .join("")
              : `<div class="unq-wall-comment-empty">${commentsEnabled ? "Комментариев пока нет." : "Комментарии отключены автором."}</div>`;
            const commentCount = Number(item.commentsCount || comments.length).toLocaleString("ru-RU");
            const commentsComposeHtml = commentsEnabled
              ? `
                  <div class="unq-wall-comments-compose">
                    <span class="unq-wall-compose-avatar" aria-hidden="true">
                      <img src="${esc(viewerCommentComposer.avatarUrl)}" alt="" class="unq-wall-compose-avatar-img" />
                    </span>
                    <label class="sr-only" for="wall-comment-inline-${esc(item.id)}">Комментарий</label>
                    <textarea
                      id="wall-comment-inline-${esc(item.id)}"
                      class="unq-wall-compose-input"
                      data-wall-comment-inline-input
                      data-wall-post-id="${esc(item.id)}"
                      rows="1"
                      maxlength="${esc(String(WALL_COMMENT_CONTENT_MAX))}"
                      placeholder="${esc(viewerCommentComposer.placeholder)}"
                      ${item.isCommentBusy ? "disabled" : ""}
                    >${esc(item.commentDraft || "")}</textarea>
                    <button
                      type="button"
                      class="interactive-btn unq-wall-compose-submit"
                      data-wall-comment-compose
                      data-wall-post-id="${esc(item.id)}"
                      aria-label="Отправить комментарий"
                      title="Отправить комментарий"
                      ${item.isCommentBusy ? "disabled" : ""}
                    >
                      ${iconSvg("send")}
                    </button>
                  </div>
                `
              : "";
            const commentsPanelHtml = item.isCommentsExpanded
              ? `
                <div class="unq-wall-comments">
                  ${commentsComposeHtml}
                  <div class="unq-wall-comments-list${comments.length > WALL_SCROLLABLE_COMMENT_COUNT ? " is-scrollable" : ""}">${commentsHtml}</div>
                </div>
              `
              : "";
            const likeCountLabel = Number(item.likesCount || 0).toLocaleString("ru-RU");
            const hasLikeCount = Number(item.likesCount || 0) > 0;
            const hasCommentCount = Number(item.commentsCount || comments.length) > 0;
            const postAnchorId = `wall-post-${encodeURIComponent(String(item.id || "").trim())}`;
            return `
              <article class="unq-wall-post" id="${esc(postAnchorId)}" data-wall-post="${esc(item.id)}">
                <div class="unq-wall-post-head">
                  <div class="unq-wall-post-avatar">${card.avatarUrl ? `<img src="${esc(card.avatarUrl)}" alt="${esc(card.name)}" class="unq-wall-post-avatar-img" />` : `<span>${esc(card.initials)}</span>`}</div>
                  <div class="unq-wall-post-meta">
                    <div class="unq-wall-post-top">
                      <div class="unq-wall-post-author">
                        ${postAuthorHtml}
                      </div>
                      <span class="unq-wall-post-date">${esc(formatWallDateTime(item.createdAt))}</span>
                    </div>
                    ${item.isEdited ? '<p class="unq-wall-post-edited">изменено</p>' : ""}
                    <div class="unq-wall-post-content">${renderWallPostContent(item.content)}</div>
                    <div class="unq-wall-post-actions">
                      <span class="unq-wall-action-group">
                        <button type="button" class="unq-wall-action-btn unq-wall-like-btn${item.viewerHasLiked ? " is-liked" : ""}" data-wall-like data-post-id="${esc(item.id)}" aria-pressed="${item.viewerHasLiked ? "true" : "false"}" aria-label="${likeLabel}" ${item.isBusy ? "disabled" : ""}>
                          ${likeIcon}
                        </button>
                        ${hasLikeCount ? `<span class="unq-wall-action-count unq-wall-like-count">${likeCountLabel}</span>` : ""}
                      </span>
                      <span class="unq-wall-action-group">
                        <button type="button" class="unq-wall-action-btn unq-wall-comment-pill" data-wall-comment-open data-wall-post-id="${esc(item.id)}" aria-expanded="${item.isCommentsExpanded ? "true" : "false"}" aria-label="${item.isCommentsExpanded ? "Скрыть комментарии" : "Показать комментарии"}">
                          ${iconSvg("comment")}
                        </button>
                        ${hasCommentCount ? `<span class="unq-wall-action-count unq-wall-comment-count">${commentCount}</span>` : ""}
                      </span>
                      <span class="unq-wall-action-group">
                        <button type="button" class="unq-wall-action-btn unq-wall-share-btn" data-wall-share data-wall-post-id="${esc(item.id)}" aria-label="Поделиться постом">
                          ${iconSvg("share")}
                        </button>
                      </span>
                    </div>
                  </div>
                </div>
                ${commentsPanelHtml}
              </article>
            `;
          })
          .join("")
        : '<div class="unq-wall-empty">Пока здесь нет постов. Первый пост появится сразу после публикации.</div>'
      : "";
    const wishlistHtml = wishlistItems.length ? `
      <div class="unq-wishlist-grid">
        ${wishlistItems.map((item) => `
          <article class="unq-wishlist-item">
            <div class="unq-wishlist-copy">
              <p class="unq-wishlist-title">${esc(item.title)}</p>
              ${item.description ? `<p class="unq-wishlist-description">${esc(item.description)}</p>` : ""}
              <button type="button" class="unq-wishlist-like${item.viewerHasLiked ? " is-liked" : ""}"
                data-wishlist-like data-wishlist-id="${esc(item.id)}"
                aria-label="${item.viewerHasLiked ? "Убрать лайк" : "Поставить лайк"}" aria-pressed="${Boolean(item.viewerHasLiked)}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.6c0 4.1-8.8 10-8.8 10s-8.8-5.9-8.8-10a4.4 4.4 0 0 1 8.8-.9 4.4 4.4 0 0 1 8.8.9Z"></path></svg>
                <span>${Number(item.likesCount || 0).toLocaleString("ru-RU")}</span>
              </button>
            </div>
            <div class="unq-wishlist-details">
              <strong class="unq-wishlist-price">$${Number(item.priceUsd || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}</strong>
              ${item.isFulfilled
                ? `<span class="unq-wishlist-fulfilled">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4 10-10"></path></svg>
                    ${esc(item.fulfilledBy ? `Подарил(а): ${item.fulfilledBy}` : "Подарено")}
                  </span>`
                : `<a class="unq-wishlist-action" href="${esc(item.contactUrl)}" target="_blank" rel="noopener noreferrer">${esc(item.actionLabel || "Подарить")}</a>`}
            </div>
          </article>`).join("")}
      </div>` : '<div class="unq-wall-empty">Здесь пока нет хотелок.</div>';
    const requestedTab = options.activeTab ?? wall?.activeTab;
    const activePublicTab = requestedTab === "posts" || requestedTab === "wishlist" ? requestedTab : "card";
    const wallTabsHtml = (wall || wishlistItems.length)
      ? `
          <div class="unq-wall-tabs" role="tablist" aria-label="Вкладки визитки">
            <button type="button" class="unq-wall-tab${activePublicTab === "card" ? " is-active" : ""}" data-card-tab="card" role="tab" aria-selected="${activePublicTab === "card" ? "true" : "false"}">Визитка</button>
            ${wall ? `<button type="button" class="unq-wall-tab${activePublicTab === "posts" ? " is-active" : ""}" data-card-tab="posts" role="tab" aria-selected="${activePublicTab === "posts" ? "true" : "false"}">
              <span class="unq-wall-tab-label">Посты</span>
              ${wall.hasUnreadPosts && activePublicTab !== "posts" ? '<span class="unq-wall-tab-dot" data-wall-posts-unread-dot aria-hidden="true"></span>' : ""}
            </button>` : ""}
            <button type="button" class="unq-wall-tab${activePublicTab === "wishlist" ? " is-active" : ""}" data-card-tab="wishlist" role="tab" aria-selected="${activePublicTab === "wishlist" ? "true" : "false"}">Хотелки</button>
          </div>
          <section class="unq-wall-panel${activePublicTab === "card" ? " is-active" : ""}" data-card-tab-panel="card" ${activePublicTab === "card" ? "" : "hidden"}>
            ${cardDetailsHtml}
          </section>
          ${wall ? `<section class="unq-wall-panel${activePublicTab === "posts" ? " is-active" : ""}" data-card-tab-panel="posts" ${activePublicTab === "posts" ? "" : "hidden"}>
            <div class="unq-wall-posts">${wallPostsHtml}</div>
            ${wall.pagination.hasMore
              ? `<button type="button" class="interactive-btn unq-wall-more-btn" data-wall-load-more ${wall.pagination.isLoadingMore ? "disabled" : ""}>${wall.pagination.isLoadingMore ? "Загрузка..." : "Показать ещё"}</button>`
              : ""
            }
          </section>` : ""}
          <section class="unq-wall-panel${activePublicTab === "wishlist" ? " is-active" : ""}" data-card-tab-panel="wishlist" ${activePublicTab === "wishlist" ? "" : "hidden"}>${wishlistHtml}</section>
        `
      : cardDetailsHtml;

    const customOverlaySvg = String(options.customThemeOverlaySvg || "").trim();
    const normalizedCustomOverlaySvg = customOverlaySvg
      ? customOverlaySvg.replace(/<svg\b(?![^>]*\bclass=)/i, '<svg class="unq-ref-overlay-svg"')
      : "";
    const overlayHtml = normalizedCustomOverlaySvg || renderThemeOverlay(theme.key);
    const cardOverlay = `<div class="unq-ref-card-overlay">${overlayHtml}</div>`;
    const coverClass = {
      street_lens: "street-lens-cover",
      intaglio: "intaglio-cover",
      cumulus: "cumulus-cover",
      pony_magic: "pony-magic-cover",
    }[theme.key];
    const overlayBelowBadges = Boolean(coverClass) || ["serpent_noir", "vice_city"].includes(theme.key);
    const brandHtml = card.showBranding
      ? `<div class="unq-ref-brand">
          <h2>UNQX</h2>
          <p>POWERED BY SCXR</p>
        </div>`
      : "";
    // A portrait is a separate row below the controls and optional wordmark.
    const coverHtml = coverClass
      ? `${brandHtml}<div class="unq-portrait-cover ${coverClass}">${cardOverlay}</div>`
      : (overlayBelowBadges ? cardOverlay : "") + brandHtml;
    const visiblePetCount = getVisibleCardPets(card).length;
    const selectedProfilePets = Array.isArray(card.selectedPets) && card.selectedPets.length
      ? card.selectedPets
      : (card.selectedPet ? [card.selectedPet] : []);
    const musicPlayerHtml = card.selectedTrack
      ? `<button type="button" class="unq-profile-music-player" data-profile-music-player data-audio-url="${esc(card.selectedTrack.audioUrl)}" data-track-title="${esc(card.selectedTrack.title)}" aria-label="Включить музыку: ${esc(card.selectedTrack.title)}" title="${esc(card.selectedTrack.title)}"><span class="unq-profile-music-icon" aria-hidden="true">♪</span><span class="sr-only" data-profile-music-label>Включить музыку</span></button>`
      : "";
    const selectedPetsHtml = selectedProfilePets.length
      ? `<span class="unq-profile-pet-chain" aria-label="Питомцы профиля">
          ${selectedProfilePets.slice(0, 3).map((pet) => `
            <button type="button" class="unq-profile-name-pet" aria-label="${esc(pet.name || "Питомец профиля")}">
              <img src="${esc(pet.imageUrl)}" alt="${esc(pet.name || "Питомец")}" class="unq-profile-name-pet-img" loading="lazy" />
              <span class="unq-selected-profile-pet-tooltip" role="tooltip">
                <strong>${esc(pet.name || "Питомец")}</strong>
                ${pet.eventName ? `<span>Ивент: ${esc(pet.eventName)}</span>` : ""}
              </span>
            </button>
          `).join("")}
        </span>`
      : "";
    const vintageSparklesHtml = theme.key === "vintage_mickey"
      ? `<div class="vintage-mickey-sparkles" aria-hidden="true">
          ${[
        ["8%", "12%", 26, "#ffffff", "0s"],
        ["84%", "14%", 18, "#D35252", "0.9s"],
        ["16%", "58%", 20, "#F4D068", "1.7s"],
        ["76%", "66%", 28, "#ffffff", "2.4s"],
        ["44%", "22%", 16, "#D35252", "3.1s"],
        ["30%", "84%", 22, "#ffffff", "3.8s"],
        ["90%", "46%", 17, "#F4D068", "4.5s"],
      ].map(([left, top, size, color, delay], index) => `
            <svg class="sparkle vintage-mickey-sparkle vintage-mickey-sparkle-${index + 1}" style="left:${left};top:${top};width:${size}px;height:${size}px;color:${color};animation-delay:${delay}" viewBox="0 0 32 32" focusable="false">
              <path d="M16 1.5l3.6 10.9L30.5 16l-10.9 3.6L16 30.5l-3.6-10.9L1.5 16l10.9-3.6L16 1.5Z" fill="currentColor"></path>
            </svg>`).join("")}
        </div>`
      : "";
    const looneyTunesEffectsHtml = theme.key === "looney_tunes"
      ? `<div class="looney-tunes-effects" aria-hidden="true">
          <span class="looney-circles-bg"></span>
          <div class="bugs-bunny-container">
            <svg viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" focusable="false">
              <path d="M70,80 Q50,10 65,5 Q80,10 80,80 Z" fill="#9e9e9e" stroke="#111" stroke-width="3"/>
              <path d="M73,75 Q58,20 67,15 Q75,20 75,75 Z" fill="#ffb7c5"/>
              <path d="M95,80 Q115,10 100,5 Q85,10 85,80 Z" fill="#9e9e9e" stroke="#111" stroke-width="3"/>
              <path d="M92,75 Q107,20 98,15 Q90,20 90,75 Z" fill="#ffb7c5"/>
              <ellipse cx="85" cy="110" rx="25" ry="30" fill="#9e9e9e" stroke="#111" stroke-width="3"/>
              <ellipse cx="77" cy="100" rx="6" ry="12" fill="#fff" stroke="#111" stroke-width="1.5"/>
              <ellipse cx="93" cy="100" rx="6" ry="12" fill="#fff" stroke="#111" stroke-width="1.5"/>
              <circle cx="77" cy="102" r="2.5" fill="#111"/>
              <circle cx="93" cy="102" r="2.5" fill="#111"/>
              <path d="M70,115 Q85,125 100,115" fill="#fff" stroke="#111" stroke-width="2"/>
              <polygon points="81,112 89,112 85,117" fill="#ff8da1" stroke="#111" stroke-width="1"/>
              <g class="bugs-jaw">
                <path d="M73,123 Q85,135 97,123 Z" fill="#fff" stroke="#111" stroke-width="3"/>
                <rect x="81" y="123" width="8" height="5" fill="#fff" stroke="#111" stroke-width="1.5"/>
              </g>
              <path d="M65,140 Q85,150 105,140 L110,210 L60,210 Z" fill="#9e9e9e" stroke="#111" stroke-width="3"/>
              <ellipse cx="85" cy="180" rx="18" ry="25" fill="#fff"/>
              <g class="bugs-hand-carrot">
                <path d="M110,140 L135,125 L125,115 Z" fill="#ff6600" stroke="#111" stroke-width="2"/>
                <path d="M135,125 Q145,120 140,110" stroke="#00cc44" stroke-width="3" fill="none"/>
                <circle cx="115" cy="135" r="8" fill="#fff" stroke="#111" stroke-width="2"/>
                <path d="M100,150 L115,138" stroke="#111" stroke-width="3"/>
              </g>
            </svg>
          </div>
        </div>`
      : "";
    const codexDaVinciEffectsHtml = theme.key === "codex_da_vinci"
      ? `<div class="codex-da-vinci-effects" aria-hidden="true">
          <div class="vinci-gear vinci-gear-main">
            <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" focusable="false">
              <circle cx="100" cy="100" r="90" fill="none" stroke="#3C3633" stroke-width="0.8"/>
              <circle cx="100" cy="100" r="75" fill="none" stroke="#3C3633" stroke-width="0.5" stroke-dasharray="4,4"/>
              <circle cx="100" cy="100" r="45" fill="none" stroke="#3C3633" stroke-width="0.8"/>
              <line x1="10" y1="100" x2="190" y2="100" stroke="#3C3633" stroke-width="0.5"/>
              <line x1="100" y1="10" x2="100" y2="190" stroke="#3C3633" stroke-width="0.5"/>
              <line x1="36.36" y1="36.36" x2="163.64" y2="163.64" stroke="#3C3633" stroke-width="0.3"/>
              <line x1="163.64" y1="36.36" x2="36.36" y2="163.64" stroke="#3C3633" stroke-width="0.3"/>
              <circle cx="100" cy="100" r="60" fill="none" stroke="#3C3633" stroke-width="3" stroke-dasharray="6,8"/>
            </svg>
          </div>
          <div class="vinci-gear vinci-gear-ghost">
            <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" focusable="false">
              <circle cx="100" cy="100" r="86" fill="none" stroke="#C5A880" stroke-width="0.9"/>
              <circle cx="100" cy="100" r="56" fill="none" stroke="#C5A880" stroke-width="0.5" stroke-dasharray="3,6"/>
              <path d="M100 14v172M14 100h172M38 38l124 124M162 38 38 162" stroke="#C5A880" stroke-width="0.4"/>
            </svg>
          </div>
          <span class="vinci-dust dust-1"></span>
          <span class="vinci-dust dust-2"></span>
          <span class="vinci-dust dust-3"></span>
          <span class="vinci-dust dust-4"></span>
          <span class="vinci-dust dust-5"></span>
        </div>`
      : "";
    const portalEffectsHtml = theme.key === "rick_morty_portal"
      ? `<div class="rick-morty-portal-effects" aria-hidden="true">
          <span class="portal-bg"></span>
          ${[
        ["12%", "12px", "0s", "12px", "green"],
        ["24%", "18px", "1.1s", "20px", "yellow"],
        ["38%", "10px", "2.2s", "14px", "green"],
        ["52%", "22px", "3.4s", "24px", "green"],
        ["66%", "13px", "4.1s", "16px", "yellow"],
        ["78%", "19px", "5.2s", "18px", "green"],
        ["88%", "9px", "6.1s", "11px", "yellow"],
        ["18%", "24px", "7s", "22px", "green"],
      ].map(([left, size, delay, drift, tone], index) => `
            <span class="portal-bubble portal-bubble-${tone}" style="left:${left};width:${size};height:${size};--bubble-delay:${delay};--bubble-drift:${drift};animation-delay:${delay}"></span>`).join("")}
        </div>`
      : "";
    const gravityEffectsHtml = theme.key === "gravity_falls"
      ? `<div class="gravity-falls-effects" aria-hidden="true">
          <svg class="gravity-bill" viewBox="0 0 120 120" focusable="false">
            <path d="M60 10l44 86H16L60 10Z" fill="#E5A93C"></path>
            <path d="M42 58c9-12 27-12 36 0-9 12-27 12-36 0Z" fill="none" stroke="#1A2E22" stroke-width="5" stroke-linecap="round"></path>
            <circle cx="60" cy="58" r="6" fill="#1A2E22"></circle>
            <path d="M44 82h32M39 96h42M60 10v-8M28 48H12M92 48h16" stroke="#E5A93C" stroke-width="5" stroke-linecap="round"></path>
          </svg>
          ${[
        ["8%", "22%", "0s", "#E5A93C"],
        ["18%", "68%", "0.7s", "#96FFB4"],
        ["28%", "38%", "1.4s", "#E5A93C"],
        ["42%", "76%", "2.1s", "#FF6B8B"],
        ["54%", "18%", "2.8s", "#E5A93C"],
        ["66%", "54%", "3.5s", "#96FFB4"],
        ["76%", "28%", "4.2s", "#E5A93C"],
        ["86%", "70%", "4.9s", "#FF6B8B"],
        ["34%", "12%", "5.6s", "#96FFB4"],
        ["92%", "42%", "6.3s", "#E5A93C"],
      ].map(([left, top, delay, color], index) => `
            <span class="firefly firefly-${index + 1}" style="left:${left};top:${top};background:${color};box-shadow:0 0 10px ${color},0 0 20px rgba(57,255,20,0.42);animation-delay:${delay}"></span>`).join("")}
        </div>`
      : "";
    const venomEffectsHtml = theme.key === "venom_symbiote"
      ? `<div class="venom-symbiote-effects" aria-hidden="true">
          <span class="neon-lightning"></span>
          <span class="venom-lightning"></span>
          <span class="symbiote-tendril symbiote-tendril-left"></span>
          <span class="symbiote-tendril symbiote-tendril-right"></span>
          <span class="symbiote-tendril tendril-1"></span>
          <span class="symbiote-tendril tendril-2"></span>
          <span class="symbiote-tendril tendril-3"></span>
          <span class="symbiote-tendril tendril-4"></span>
          <span class="symbiote-tendril tendril-5"></span>
          <svg class="venom-electric-arcs" viewBox="0 0 1000 1000" preserveAspectRatio="none" focusable="false">
            <path d="M40 180C160 120 220 210 318 156c78-43 132-30 186 40M812 90c-82 96-34 162-126 216-70 41-116 90-132 166M120 746c112-82 204-30 282-94 62-51 118-50 176 4M690 714c80-52 142-48 218 12" fill="none" stroke="#00F0FF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </div>`
      : "";
    const snowLeopardEffectsHtml = theme.key === "snow_leopard"
      ? `<div class="snow-leopard-effects" aria-hidden="true">
          ${[
        ["10%", "foreground", "7s", "0s"],
        ["18%", "background", "14s", "-7s"],
        ["25%", "midground", "10s", "-2s"],
        ["34%", "foreground", "6s", "-4s"],
        ["40%", "midground", "9s", "-5s"],
        ["48%", "background", "16s", "-11s"],
        ["55%", "midground", "12s", "-1s"],
        ["62%", "foreground", "8s", "-6s"],
        ["70%", "midground", "8s", "-3s"],
        ["78%", "background", "15s", "-9s"],
        ["85%", "midground", "11s", "-5s"],
        ["92%", "foreground", "9s", "-2.5s"],
        ["5%", "background", "17s", "-13s"],
        ["96%", "midground", "13s", "-8s"],
      ].map(([left, layer, duration, delay], index) => `
            <span class="snow-flake snow-${layer} snow-${(index % 7) + 1}" style="left:${left};animation-duration:${duration};animation-delay:${delay}"></span>`).join("")}
        </div>`
      : "";
    const graffitiEffectsHtml = theme.key === "graffiti"
      ? `<div class="graffiti-effects" aria-hidden="true">
          <span class="spray-cloud spray-pink"></span>
          <span class="spray-cloud spray-yellow"></span>
          <span class="spray-cloud spray-blue"></span>
          <span class="spray-cloud spray-orange"></span>
        </div>`
      : "";
    const graffitiCardDripsHtml = theme.key === "graffiti"
      ? `<span class="paint-drip drip-1" aria-hidden="true"></span>
          <span class="paint-drip drip-2" aria-hidden="true"></span>
          <span class="paint-drip drip-3" aria-hidden="true"></span>`
      : "";
    const shinobiEffectsHtml = theme.key === "shinobi_path"
      ? `<div class="shinobi-path-effects" aria-hidden="true">
          <span class="chakra-glow"></span>
          <span class="shinobi-cloud cloud-1"><span></span></span>
          <span class="shinobi-cloud cloud-2"><span></span></span>
          <span class="shinobi-cloud cloud-3"><span></span></span>
          <span class="shinobi-cloud cloud-4"><span></span></span>
        </div>`
      : "";
    const shinobiWayEffectsHtml = theme.key === "shinobi_way"
      ? `<div class="shinobi-way-effects" aria-hidden="true">
          <span class="konoha-leaf leaf-teal leaf-1"></span>
          <span class="konoha-leaf leaf-orange leaf-2"></span>
          <span class="konoha-leaf leaf-teal leaf-3"></span>
          <span class="konoha-leaf leaf-orange leaf-4"></span>
          <span class="konoha-leaf leaf-teal leaf-5"></span>
          <span class="konoha-leaf leaf-orange leaf-6"></span>
          <span class="konoha-leaf leaf-teal leaf-7"></span>
        </div>`
      : "";
    const shinobiWayCardGlowHtml = theme.key === "shinobi_way"
      ? `<span class="chakra-glow" aria-hidden="true"></span>`
      : "";
    const samarkandEffectsHtml = theme.key === "samarkand_heritage"
      ? `<div class="samarkand-heritage-effects" aria-hidden="true">
          <span class="gold-dust dust-gold dust-1"></span>
          <span class="gold-dust dust-teal dust-2"></span>
          <span class="gold-dust dust-gold dust-3"></span>
          <span class="gold-dust dust-teal dust-4"></span>
          <span class="gold-dust dust-gold dust-5"></span>
          <span class="gold-dust dust-teal dust-6"></span>
          <span class="gold-dust dust-gold dust-7"></span>
        </div>`
      : "";
    const samarkandCardGlowHtml = theme.key === "samarkand_heritage"
      ? `<span class="majolica-glow" aria-hidden="true"></span>`
      : "";
    const turtlePowerEffectsHtml = theme.key === "turtle_power"
      ? `<div class="turtle-power-effects" aria-hidden="true">
          <span class="mutagen-splat splat-1"></span>
          <span class="mutagen-splat splat-2"></span>
          <span class="mutagen-splat splat-3"></span>
          <div class="patrolling-turtle-1">
            <svg viewBox="0 0 100 100" width="100%" height="100%" focusable="false">
              <path class="t-leg-l" d="M 25,65 C 15,75 10,85 20,90 C 30,95 35,80 30,70 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path class="t-leg-r" d="M 75,65 C 85,75 90,85 80,90 C 70,95 65,80 70,70 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path class="t-leg-r" d="M 20,35 C 10,25 5,15 15,10 C 25,5 30,20 25,30 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path class="t-leg-l" d="M 80,35 C 90,25 95,15 85,10 C 75,5 70,20 75,30 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path d="M 50,75 L 50,92 L 47,75 Z" fill="#4A7836" stroke="#1E293B" stroke-width="2"></path>
              <circle cx="50" cy="50" r="28" fill="#AC7038" stroke="#1E293B" stroke-width="4"></circle>
              <circle cx="50" cy="50" r="20" fill="none" stroke="#4A7836" stroke-width="3" stroke-dasharray="10,5"></circle>
              <ellipse cx="50" cy="18" rx="12" ry="15" fill="#4A7836" stroke="#1E293B" stroke-width="3"></ellipse>
              <rect x="40" y="12" width="20" height="4" fill="#C81D25" rx="1"></rect>
              <circle cx="45" cy="14" r="2" fill="#FFFFFF"></circle>
              <circle cx="55" cy="14" r="2" fill="#FFFFFF"></circle>
            </svg>
          </div>
          <div class="patrolling-turtle-2">
            <svg viewBox="0 0 100 100" width="100%" height="100%" focusable="false">
              <path class="t-leg-r" d="M 25,65 C 15,75 10,85 20,90 C 30,95 35,80 30,70 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path class="t-leg-l" d="M 75,65 C 85,75 90,85 80,90 C 70,95 65,80 70,70 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path class="t-leg-l" d="M 20,35 C 10,25 5,15 15,10 C 25,5 30,20 25,30 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path class="t-leg-r" d="M 80,35 C 90,25 95,15 85,10 C 75,5 70,20 75,30 Z" fill="#4A7836" stroke="#1E293B" stroke-width="3"></path>
              <path d="M 50,75 L 50,92 L 47,75 Z" fill="#4A7836" stroke="#1E293B" stroke-width="2"></path>
              <circle cx="50" cy="50" r="28" fill="#AC7038" stroke="#1E293B" stroke-width="4"></circle>
              <circle cx="50" cy="50" r="20" fill="none" stroke="#FFE600" stroke-width="3" stroke-dasharray="8,6"></circle>
              <ellipse cx="50" cy="18" rx="12" ry="15" fill="#4A7836" stroke="#1E293B" stroke-width="3"></ellipse>
              <rect x="40" y="12" width="20" height="4" fill="#2563EB" rx="1"></rect>
              <circle cx="45" cy="14" r="2" fill="#FFFFFF"></circle>
              <circle cx="55" cy="14" r="2" fill="#FFFFFF"></circle>
            </svg>
          </div>
        </div>`
      : "";
    const egyptNileEffectsHtml = theme.key === "egypt_nile"
      ? `<div class="egypt-nile-effects" aria-hidden="true">
          <span class="egypt-spark spark-1"></span>
          <span class="egypt-spark spark-2"></span>
          <span class="egypt-spark spark-3"></span>
          <span class="egypt-spark spark-4"></span>
          <span class="egypt-scarab scarab-1"></span>
          <span class="egypt-scarab scarab-2"></span>
        </div>`
      : "";
    const egyptNileWaterHtml = theme.key === "egypt_nile"
      ? `<div class="nile-wave-wrapper" aria-hidden="true">
          <svg class="nile-wave-svg" viewBox="0 0 1200 120" preserveAspectRatio="none" focusable="false">
            <path d="M0,60 C150,100 350,20 500,60 C650,100 850,20 1000,60 C1150,100 1350,20 1500,60 L1500,120 L0,120 Z"></path>
          </svg>
          <svg class="nile-wave-svg nile-wave-svg-secondary" viewBox="0 0 1200 120" preserveAspectRatio="none" focusable="false">
            <path d="M0,76 C180,38 330,102 520,66 C700,28 840,94 1020,58 C1180,28 1320,90 1500,60 L1500,120 L0,120 Z"></path>
          </svg>
        </div>`
      : "";
    const kawaiiKittyEffectsHtml = theme.key === "kawaii_kitty"
      ? `<div class="kawaii-kitty-effects" aria-hidden="true">
          ${[1, 2, 3, 4, 5, 6, 7].map((index) => `
            <svg class="falling-heart heart-${index}" viewBox="0 0 32 29.6" focusable="false">
              <path d="M23.6,0c-3.4,0-6.3,2.7-7.6,5.6C14.7,2.7,11.8,0,8.4,0C3.8,0,0,3.8,0,8.4c0,9.4,9.5,11.9,16,21.2c6.1-9.3,16-12.1,16-21.2C32,3.8,28.2,0,23.6,0z"></path>
            </svg>`).join("")}
        </div>`
      : "";
    const sakuraEffectsHtml = theme.key === "sakura_blossom"
      ? `<div class="sakura-blossom-effects" aria-hidden="true">
          <div class="sakura-calligraphy">春<br>花<br>風<br>月</div>
          ${[
        ["5%", "foreground", "9s", "0s", "14deg"],
        ["12%", "background", "18s", "-9s", "-16deg"],
        ["18%", "midground", "13s", "-3s", "28deg"],
        ["25%", "foreground", "8s", "-6s", "-24deg"],
        ["32%", "midground", "12s", "-6.5s", "8deg"],
        ["39%", "background", "20s", "-14s", "32deg"],
        ["45%", "midground", "14s", "-1.5s", "-12deg"],
        ["52%", "foreground", "10s", "-7.5s", "20deg"],
        ["60%", "midground", "12.5s", "-4.5s", "-28deg"],
        ["67%", "background", "19s", "-11s", "12deg"],
        ["73%", "midground", "15s", "-8s", "36deg"],
        ["80%", "background", "17s", "-5.5s", "-20deg"],
        ["88%", "foreground", "8.5s", "-2.5s", "24deg"],
        ["95%", "midground", "13s", "-7s", "-8deg"],
        ["2%", "background", "21s", "-16s", "40deg"],
        ["70%", "foreground", "9.5s", "-12s", "-32deg"],
      ].map(([left, layer, duration, delay, rotate], index) => `
            <span class="sakura-petal sakura-petal--${layer} petal-${(index % 8) + 1}" style="left:${left};animation-duration:${duration};animation-delay:${delay};--petal-start-rotate:${rotate}"></span>`).join("")}
        </div>`
      : "";
    const starryEffectsHtml = theme.key === "starry_night"
      ? `<div class="starry-night-effects" aria-hidden="true">
          <span class="gogh-swirl"></span>
          <svg class="gogh-cypress" viewBox="0 0 160 360" focusable="false">
            <path d="M82 350c-28-72-30-128-10-168-22-30-18-70 10-98-8-28 0-56 24-78 16 36 14 68-4 96 28 30 30 72 8 110 20 42 18 88-28 138Z" fill="#0A111F"></path>
            <path d="M86 346c-5-88 4-176 26-264" stroke="#6F7D52" stroke-width="6" opacity="0.28" fill="none"></path>
          </svg>
          ${[
        ["10%", "15%", "40px", "0s"],
        ["22%", "78%", "30px", "-4s"],
        ["42%", "20%", "34px", "-1s"],
        ["62%", "36%", "46px", "-5s"],
        ["78%", "18%", "55px", "-2s"],
        ["84%", "68%", "32px", "-6s"],
        ["34%", "58%", "24px", "-3s"],
        ["56%", "84%", "28px", "-7s"],
      ].map(([left, top, size, delay], index) => `
            <span class="gogh-star gogh-star-${index + 1}" style="left:${left};top:${top};width:${size};height:${size};animation-delay:${delay}"></span>`).join("")}
        </div>`
      : "";
    const arcadiaEffectsHtml = theme.key === "arcadia_painted"
      ? `<div class="arcadia-effects" aria-hidden="true"><div class="arcadia-landscape"></div><div class="arcadia-daylight"></div></div>
         <div class="arcadia-leaf-field" aria-hidden="true">${Array.from({ length: 18 }, (_, i) =>
           `<svg class="arcadia-leaf" viewBox="0 0 30 48" focusable="false" style="--arcadia-x:${2 + i * 5.5}%;--arcadia-size:${11 + i % 4 * 3}px;--arcadia-duration:${19 + i % 6 * 3}s;--arcadia-delay:-${i * 3.4}s;--arcadia-angle:${i * 41}deg;--arcadia-drift:${i % 2 ? -42 : 38}px">
              <path d="M15 2C3 10 0 27 14 42C29 31 29 12 15 2Z" fill="currentColor"/>
              <path d="M15 5 14 46M15 17 7 13M15 25 23 18M14 32 6 26" fill="none" stroke="#d6bd83" stroke-width=".7" stroke-opacity=".7"/>
            </svg>`
         ).join("")}</div>`
      : "";
    const carbonEffectsHtml = theme.key === "forged_carbon"
      ? `<div class="forged-carbon-effects" aria-hidden="true">
          <div class="forged-carbon-texture forged-carbon-texture--a"></div>
          <div class="forged-carbon-texture forged-carbon-texture--b"></div>
          <div class="forged-carbon-vignette"></div>
          ${Array.from({ length: 14 }, (_, i) => `<span class="forged-carbon-fragment" style="--fragment-x:${3 + i * 7}%;--fragment-size:${9 + i % 5 * 5}px;--fragment-duration:${26 + i % 6 * 4}s;--fragment-delay:-${i * 4.1}s;--fragment-angle:${i * 29}deg;--fragment-drift:${i % 2 ? -36 : 42}px"></span>`).join("")}
        </div>`
      : "";
    // Deterministic silhouettes avoid jumps when the editor rerenders.
    const comicFlamePaths = [0, 1, 2].map((layer) => {
      let path = "M-100 350L-100 280";
      for (let i = 0; i < 17; i += 1) {
        const x = -100 + i * 84;
        const height = 100 + (i * 67 + layer * 43) % 180;
        const lean = (i % 3 - 1) * 17;
        const tip = x + 20 + lean;
        path += `C${x + 35} 250 ${tip + 27} ${310 - height + 65} ${tip} ${310 - height}`;
        path += `C${tip + 69} ${310 - height + 37} ${x + 49} 253 ${x + 84} 280`;
      }
      return `${path}L1328 350Z`;
    });
    const comicFireTonguesHtml = (front) => Array.from({ length: front ? 11 : 15 }, (_, i) => {
      const shapes = [
        "M4 280C-8 208 70 190 30 48C106 104 78 181 95 212C126 182 119 144 107 124C158 186 132 252 118 280Z",
        "M2 280C35 248-2 224 24 184C42 158 77 138 61 8C148 88 86 172 103 214C114 192 130 185 122 162C166 224 132 264 133 280Z",
        "M8 280C-10 245 35 201 18 158C61 186 57 206 66 217C103 168 58 116 86 48C87 134 159 154 132 222C170 209 158 185 165 174C188 233 158 263 149 280Z",
        "M0 280C44 242 3 218 43 179C94 135 55 90 28 66C110 98 101 157 105 195C145 171 119 111 126 91C179 153 147 207 155 237C170 219 173 204 173 193C199 246 165 265 167 280Z",
        "M5 280C39 235-9 220 32 161C54 130 61 108 48 83C120 142 69 178 90 218C129 171 108 108 123 20C180 113 152 164 145 219C170 202 180 180 169 156C215 219 171 266 173 280Z",
      ];
      const width = 70 + (i * 29 + (front ? 17 : 0)) % 64;
      const height = 125 + (i * 47 + (front ? 36 : 0)) % 163;
      const x = -50 + i * (front ? 125 : 92);
      return `<g transform="translate(${x} ${330 - height}) scale(${width / 180} ${height / 280})">
        <g class="comic-fire-tongue" style="--tongue-duration:${1.05 + i % 5 * .21}s;--tongue-delay:-${i * .37}s;--tongue-lean:${i % 2 ? -7 : 8}deg">
          <path class="comic-tongue-outer" d="${shapes[i % shapes.length]}"/>
          <path class="comic-tongue-inner" d="${shapes[(i + 2) % shapes.length]}" transform="translate(18 84) scale(.7)"/>
          <path class="comic-tongue-core" d="M52 280Q108 240 84 199Q137 238 104 280Z"/>
        </g>
      </g>`;
    }).join("");
    const comicFireDetailHtml = `<g class="comic-fire-flame-detail" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path class="comic-fire-hot-core" d="M72 324C114 289 91 257 78 239C121 253 145 286 125 324M270 324C304 288 285 256 276 241C319 267 328 295 315 324M482 324C509 292 487 256 479 233C524 261 549 294 530 324M699 324C737 279 716 254 705 231C756 264 769 300 749 324M919 324C947 292 931 268 920 247C963 267 982 297 968 324M1100 324C1134 288 1112 262 1104 243C1148 269 1167 299 1149 324"/>
      <path class="comic-fire-ink-detail" d="M67 157Q91 184 87 205M169 100Q188 132 183 153M374 81Q399 118 391 159M594 124Q613 152 606 177M717 93Q743 134 733 165M933 116Q956 151 950 178M1059 144Q1080 175 1070 197"/>
      <path class="comic-fire-hot-edge" d="M163 91Q181 115 184 132M369 65Q389 94 393 114M710 79Q731 106 735 126M928 96Q947 122 951 142M59 138Q77 153 82 171"/>
    </g>`;
    const comicFireEffectsHtml = theme.key === "comic_fire"
      ? `<div class="comic-fire-effects" aria-hidden="true">
          <div class="comic-fire-halftone"></div>
          <svg class="comic-fire-background" viewBox="0 0 1200 330" preserveAspectRatio="none" focusable="false">
            <path class="comic-flame comic-flame--red" d="${comicFlamePaths[0]}"/>
            <path class="comic-flame comic-flame--orange" d="${comicFlamePaths[1]}"/>
            <path class="comic-flame comic-flame--yellow" d="${comicFlamePaths[2]}"/>
            ${comicFireTonguesHtml(false)}
            ${comicFireDetailHtml}
          </svg>
          ${Array.from({ length: 7 }, (_, i) => `<span class="comic-fire-ember" style="--ember-x:${9 + i * 14}%;--ember-delay:-${i * 1.3}s;--ember-duration:${7 + i % 3}s"></span>`).join("")}
        </div>
        <svg class="comic-fire-foreground" viewBox="0 0 1200 330" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path class="comic-flame comic-flame--red" d="${comicFlamePaths[0]}"/>
          <path class="comic-flame comic-flame--orange" d="${comicFlamePaths[1]}"/>
          <path class="comic-flame comic-flame--yellow" d="${comicFlamePaths[2]}"/>
          ${comicFireTonguesHtml(true)}
          ${comicFireDetailHtml}
        </svg>
        <div class="comic-fire-ashfall" aria-hidden="true">
          ${Array.from({ length: 20 }, (_, i) => `<span class="comic-fire-ash" style="--ash-x:${3 + i * 4.9}%;--ash-size:${2 + i % 4 * .65}px;--ash-duration:${13 + i % 7 * 2}s;--ash-delay:-${i * 2.7}s;--ash-drift:${i % 2 ? -38 : 42}px;--ash-angle:${i * 31}deg"></span>`).join("")}
        </div>`
      : "";
    // Eight compositor-animated leaves; no frame loop or particle allocation.
    const jadeEffectsHtml = theme.key === "jade_luxe"
      ? `<div class="jade-effects" aria-hidden="true">${Array.from({ length: 8 }, (_, index) =>
          `<span class="jade-leaf" style="--jade-x:${7 + index * 12}%;--jade-duration:${22 + index * 2}s;--jade-delay:-${index * 5 + 2}s;--jade-angle:${index * 37}deg;--jade-size:${9 + index % 3 * 3}px"></span>`
        ).join("")}
          <svg class="jade-lightning jade-lightning--left" viewBox="0 0 400 900" preserveAspectRatio="none" focusable="false">
            <g fill="none" stroke-linecap="butt" stroke-linejoin="miter">
              <path class="jade-lightning-aura" d="M230-20 213 41 223 35 188 104 197 98 167 138 210 119 181 180 189 176 150 240 159 235 113 310 165 278 129 351 137 346 99 410 108 405 69 470 126 429 95 507 106 500 64 583 76 573 42 634 89 603 67 684 76 676 49 750 57 743 35 819 43 812 20 900"/>
              <path class="jade-lightning-channel" d="M230-20 213 41 223 35 188 104 197 98 167 138 210 119 181 180 189 176 150 240 159 235 113 310 165 278 129 351 137 346 99 410 108 405 69 470 126 429 95 507 106 500 64 583 76 573 42 634 89 603 67 684 76 676 49 750 57 743 35 819 43 812 20 900"/>
              <path class="jade-lightning-core" d="M230-20 213 41 223 35 188 104 197 98 167 138 210 119 181 180 189 176 150 240 159 235 113 310 165 278 129 351 137 346 99 410 108 405 69 470 126 429 95 507 106 500 64 583 76 573 42 634 89 603 67 684 76 676 49 750 57 743 35 819 43 812 20 900"/>
              <path class="jade-lightning-branch" d="m113 310 117 66-25-42 93 118-12-37 70 109M69 470 15 532 34 521 3 612M167 138 280 191 260 173 351 266"/>
            </g>
          </svg>
          <svg class="jade-lightning jade-lightning--right" viewBox="0 0 400 900" preserveAspectRatio="none" focusable="false">
            <g fill="none" stroke-linecap="butt" stroke-linejoin="miter">
              <path class="jade-lightning-aura" d="M165-20 183 46 175 39 207 101 197 94 225 155 183 132 214 204 205 195 251 264 240 256 282 328 234 300 270 369 260 362 294 428 284 421 323 496 274 462 301 541 290 533 333 614 322 605 361 690 319 664 344 739 334 731 365 801 356 792 387 900"/>
              <path class="jade-lightning-channel" d="M165-20 183 46 175 39 207 101 197 94 225 155 183 132 214 204 205 195 251 264 240 256 282 328 234 300 270 369 260 362 294 428 284 421 323 496 274 462 301 541 290 533 333 614 322 605 361 690 319 664 344 739 334 731 365 801 356 792 387 900"/>
              <path class="jade-lightning-core" d="M165-20 183 46 175 39 207 101 197 94 225 155 183 132 214 204 205 195 251 264 240 256 282 328 234 300 270 369 260 362 294 428 284 421 323 496 274 462 301 541 290 533 333 614 322 605 361 690 319 664 344 739 334 731 365 801 356 792 387 900"/>
              <path class="jade-lightning-branch" d="m282 328-106 65 26-41-118 135 18-43-64 95M323 496l66 91-28-14 34 92M225 155 116 205 139 181 43 287"/>
            </g>
          </svg>
        </div>`
      : "";
    const blackGoldLeafEffectsHtml = theme.key === "black_gold_leaf"
      ? `<div class="black-gold-leaf-effects" aria-hidden="true">
          ${[
        ["8%", "30px", "18s", "-1s", "-24deg", "0.88"],
        ["18%", "22px", "22s", "-8s", "16deg", "0.7"],
        ["28%", "28px", "20s", "-4s", "34deg", "0.82"],
        ["42%", "20px", "26s", "-14s", "-12deg", "0.62"],
        ["55%", "31px", "19s", "-10s", "22deg", "0.86"],
        ["68%", "23px", "24s", "-6s", "-32deg", "0.7"],
        ["82%", "32px", "21s", "-16s", "10deg", "0.88"],
        ["92%", "21px", "27s", "-3s", "28deg", "0.64"],
      ].map(([left, size, duration, delay, rotate, opacity], index) => `
            <svg class="black-gold-leaf black-gold-leaf-${index + 1}" style="left:${left};width:${size};height:${size};animation-duration:${duration};animation-delay:${delay};--leaf-rotate:${rotate};--leaf-opacity:${opacity}" viewBox="0 0 64 82" focusable="false">
              <defs>
                <linearGradient id="black-gold-leaf-gradient-${index + 1}" x1="12%" y1="8%" x2="86%" y2="92%">
                  <stop offset="0%" stop-color="#fff9c8"></stop>
                  <stop offset="38%" stop-color="#ffe98f"></stop>
                  <stop offset="70%" stop-color="#f6d56b"></stop>
                  <stop offset="100%" stop-color="#d4af37"></stop>
                </linearGradient>
              </defs>
              <path class="black-gold-leaf-shape" fill="url(#black-gold-leaf-gradient-${index + 1})" d="M32 2.5L37.4 19.3L49 9.1L46.2 27.1L61.2 24.2L51.3 38.2L63 45.6L46.5 49.4L52.4 64.7L37.8 58.3L34.7 79.5H29.3L26.2 58.3L11.6 64.7L17.5 49.4L1 45.6L12.7 38.2L2.8 24.2L17.8 27.1L15 9.1L26.6 19.3L32 2.5Z"></path>
              <path class="black-gold-leaf-vein" d="M32 9.5C31.5 26.6 31.5 50.8 32 77"></path>
              <path class="black-gold-leaf-vein" d="M31.8 28.2C24.2 29.8 18.8 33.5 12.7 38.2"></path>
              <path class="black-gold-leaf-vein" d="M32.2 28.2C39.8 29.8 45.2 33.5 51.3 38.2"></path>
              <path class="black-gold-leaf-vein" d="M31.8 43.4C23.4 45.2 17.7 49.5 11.6 64.7"></path>
              <path class="black-gold-leaf-vein" d="M32.2 43.4C40.6 45.2 46.3 49.5 52.4 64.7"></path>
            </svg>`).join("")}
        </div>`
      : "";
    const ocean2dEffectsHtml = theme.key === "ocean_2d"
      ? `<div class="ocean-2d-effects" aria-hidden="true">
          <span class="ocean-2d-sun-glow"></span>
          <span class="ocean-2d-cloud ocean-2d-cloud-1"></span>
          <span class="ocean-2d-cloud ocean-2d-cloud-2"></span>
          <span class="ocean-2d-cloud ocean-2d-cloud-3"></span>
          ${[
        ["ocean-2d-seagull-1", "12%", "12s", "0s", "1"],
        ["ocean-2d-seagull-2", "22%", "16s", "-6s", "0.72"],
        ["ocean-2d-seagull-3", "16%", "20s", "-12s", "0.52"],
        ["ocean-2d-seagull-4", "29%", "18s", "-3s", "0.62"],
      ].map(([className, top, duration, delay, scale]) => `
            <svg class="ocean-2d-seagull ${className}" style="top:${top};animation-duration:${duration};animation-delay:${delay};--seagull-scale:${scale}" viewBox="0 0 86 32" focusable="false">
              <path class="ocean-2d-seagull-wing ocean-2d-seagull-wing-left" d="M43 17C31 5 17 3 5 8C20 10 31 16 43 23Z"></path>
              <path class="ocean-2d-seagull-wing ocean-2d-seagull-wing-right" d="M43 17C55 5 69 3 81 8C66 10 55 16 43 23Z"></path>
              <path class="ocean-2d-seagull-body" d="M36 18C39 15 47 15 50 18C47 21 39 21 36 18Z"></path>
            </svg>`).join("")}
          <span class="ocean-2d-wave ocean-2d-wave-1"></span>
          <span class="ocean-2d-wave ocean-2d-wave-2"></span>
          <span class="ocean-2d-wave ocean-2d-wave-3"></span>
          <span class="ocean-2d-wave ocean-2d-wave-4"></span>
          <span class="ocean-2d-foam ocean-2d-foam-1"></span>
          <span class="ocean-2d-foam ocean-2d-foam-2"></span>
          <span class="ocean-2d-foam ocean-2d-foam-3"></span>
          <span class="ocean-2d-bubble ocean-2d-bubble-1"></span>
          <span class="ocean-2d-bubble ocean-2d-bubble-2"></span>
          <span class="ocean-2d-bubble ocean-2d-bubble-3"></span>
        </div>`
      : "";

    return `
      <div data-card-view data-card-theme="${esc(theme.key)}" data-emoji-background-pack="${esc(card.emojiBackgroundPack)}" data-slug="${esc(card.slug)}" data-share-url="${esc(shareUrl)}"${rootStyle}>
        ${portalEffectsHtml}
        ${gravityEffectsHtml}
        ${venomEffectsHtml}
        ${snowLeopardEffectsHtml}
        ${graffitiEffectsHtml}
        ${shinobiEffectsHtml}
        ${shinobiWayEffectsHtml}
        ${samarkandEffectsHtml}
        ${turtlePowerEffectsHtml}
        ${egyptNileEffectsHtml}
        ${kawaiiKittyEffectsHtml}
        ${sakuraEffectsHtml}
        ${starryEffectsHtml}
        ${arcadiaEffectsHtml}
        ${carbonEffectsHtml}
        ${comicFireEffectsHtml}
        ${jadeEffectsHtml}
        ${blackGoldLeafEffectsHtml}
        ${ocean2dEffectsHtml}
        ${vintageSparklesHtml}
        ${looneyTunesEffectsHtml}
        ${codexDaVinciEffectsHtml}
        ${musicPlayerHtml}
        ${showPausedBanner ? `<div class="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">${esc(pausedText)}</div>` : ""}
        <div class="unq-ref-top">
          <div class="unq-ref-slug-wrap">
                <div class="unq-ref-slugs">
              ${slugItems
        .map((value) => {
          const normalizedValue = String(value || "").trim().toUpperCase();
          const active = normalizedValue === activeSlugKey;
          const saleListing = slugSaleListings[normalizedValue];
          const salePrice = Number(saleListing?.salePrice || 0);
          return `<a href="/${encodeURIComponent(normalizedValue)}" class="unq-ref-slug-chip${active ? " is-active" : ""}" data-profile-slug-chip data-slug="${esc(normalizedValue)}" data-sale-price="${Number.isFinite(salePrice) && salePrice > 0 ? esc(String(salePrice)) : ""}"># ${esc(normalizedValue)}</a>`;
        })
        .join("")}
            </div>
            ${slugSaleBubbleHtml}
          </div>
          <div class="unq-ref-top-actions">
            <button type="button" data-share-card class="unq-ref-share" aria-label="Поделиться">
              ${iconSvg("share")}
              <span class="sr-only" data-share-label>Поделиться</span>
            </button>
          </div>
        </div>
        <div class="public-card-shell unq-ref-shell${reading ? " has-reading-palette" : ""}">
          ${overlayBelowBadges ? "" : cardOverlay}
          ${graffitiCardDripsHtml}
          ${shinobiWayCardGlowHtml}
          ${samarkandCardGlowHtml}
          ${shellMetaHtml}
          ${officialUnqHtml}
          ${staffBadgeHtml}
          ${limitedCardBadgeHtml}
          ${coverHtml}
          <div class="unq-ref-details">
            <div class="unq-ref-profile${card.emojiBackgroundPack !== "none" ? " has-emoji-pack" : ""}${visiblePetCount ? ` has-pets has-pets-${visiblePetCount}` : ""}">
              ${theme.key === "jade_cat" ? renderJadeCat() : ""}
              ${theme.key === "polar_atlas" ? renderAtlasFlight() : ""}
              ${card.emojiBackgroundPack !== "none" ? renderEmojiBackgroundOverlay(card.emojiBackgroundPack, card.slug || card.name || "") : ""}
              ${renderPetDecorations(card)}
              <div class="unq-ref-avatar-wrap">
                ${card.avatarUrl ? `<img src="${esc(card.avatarUrl)}" alt="${esc(card.name)}" class="unq-ref-avatar-img" data-avatar-image />` : ""}
                <div class="unq-ref-avatar-fallback ${card.avatarUrl ? "hidden" : ""}" data-avatar-fallback aria-hidden="${card.avatarUrl ? "true" : "false"}" ${card.avatarUrl ? "hidden" : ""} style="${card.avatarUrl ? "display:none;" : ""}">${esc(card.initials)}</div>
                ${renderAvatarFrame(card.avatarFrame, theme.key)}
              </div>
              <div class="unq-ref-name-wrap${selectedPetsHtml ? " has-profile-pets" : ""}">
                <div class="unq-ref-name-row">
                  <h1 class="unq-ref-name">${esc(card.name)}</h1>
                  ${selectedPetsHtml}
                </div>
                ${companyHtml}
                ${roleHtml}
                ${card.bio ? `<p class="unq-ref-bio">${esc(card.bio)}</p>` : ""}
                ${theme.key === "medusa_ink" ? renderMedusaPanel() : ""}
                ${followStatsHtml}
                ${card.phone ? `<a href="tel:${esc(card.phone.replace(/\s+/g, ""))}" class="unq-ref-phone">${iconSvg("phone")}<span>${esc(card.phone)}</span></a>` : ""}
              </div>
            </div>
            ${wallTabsHtml}
          </div>
          ${egyptNileWaterHtml}
          ${theme.key === "maftun" ? '<div class="maftun-leaves" data-maftun-leaves aria-hidden="true"></div>' : ""}
        </div>
        <div class="unq-ref-footline">
          <div>© ${esc(viewsLabel)}</div>
          <div>${footBrandingLabel}</div>
        </div>
        <div class="unq-follow-dialog" data-follows-dialog data-follow-type="${followDialog.type}" ${followDialog.open ? "data-open" : "inert"}>
          <div class="unq-follow-dialog-card" role="dialog" aria-modal="true" aria-label="${esc(followDialog.title)}" tabindex="-1">
            <div class="unq-follow-dialog-head">
              <div class="unq-follow-dialog-heading">
                <button type="button" class="unq-follow-dialog-close" data-follow-close aria-label="Назад">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="m15 5-7 7 7 7" />
                  </svg>
                </button>
                <h3 class="unq-follow-dialog-title">${esc(card.wallAuthorLabel)}</h3>
              </div>
              <div class="unq-follow-dialog-tabs" role="group" aria-label="Списки профиля">
                ${[["followers", "Подписчики"], ["following", "Подписки"]].map(([type, label]) => `
                  <button type="button" data-follow-tab="${type}" aria-pressed="${type === followDialog.type}">
                    ${followSummary.counts[type].toLocaleString("ru-RU")} ${label}
                  </button>`).join("")}
              </div>
            </div>
            <div class="unq-follow-dialog-body" aria-busy="${followDialog.loading}">
              <div class="unq-follow-dialog-content">
                ${followDialog.error ? `<p class="unq-follow-dialog-error" role="alert">${esc(followDialog.error)}</p>` : ""}
                ${followDialog.items.length
                  ? `<div class="unq-follow-list">
                      ${followDialog.items.map((item) => {
                        const busy = busyFollowSlugs.has(item.primarySlug);
                        const following = busy ? !item.isFollowing : item.isFollowing;
                        return `
                          <article class="unq-follow-list-item">
                            <span class="unq-follow-avatar">
                              ${item.avatarUrl
                                ? `<img src="${esc(item.avatarUrl)}" alt="" class="unq-follow-avatar-img" />`
                                : `<span>${esc(item.initials)}</span>`}
                            </span>
                            <span class="unq-follow-identity">
                              <span class="unq-follow-name-row">
                                ${item.profileHref
                                  ? `<a href="${esc(item.profileHref)}" class="unq-follow-name">${esc(item.name)}</a>`
                                  : `<span class="unq-follow-name">${esc(item.name)}</span>`}
                                ${item.verified ? `<span class="unq-follow-verified" role="img" aria-label="Подтверждённый профиль">${iconSvg("verified")}</span>` : ""}
                              </span>
                              <span class="unq-follow-meta">
                                ${esc(item.primarySlug ? `unqx.uz/${item.primarySlug}` : "Визитка недоступна")}
                                ${item.role ? ` · ${esc(item.role)}` : ""}
                              </span>
                              ${!item.isPubliclyReachable ? '<span class="unq-follow-unavailable">Визитка недоступна</span>' : ""}
                            </span>
                            ${item.canFollow
                              ? `<button
                                  type="button"
                                  class="unq-follow-list-action${following ? " is-active" : ""}"
                                  data-follow-toggle
                                  data-follow-slug="${esc(item.primarySlug || "")}"
                                  data-following="${item.isFollowing ? "true" : "false"}"
                                  data-login-next="${esc(item.profileHref || ownerProfileHref || "/")}"
                                  aria-pressed="${following ? "true" : "false"}"
                                  ${busy ? "disabled" : ""}
                                >
                                  <span>${following ? "Отписаться" : "Подписаться"}</span>
                                </button>`
                              : ""}
                          </article>
                        `;
                      }).join("")}
                    </div>`
                  : followDialog.loading
                    ? '<div class="unq-follow-loader" role="status" aria-label="Загружаем список"><span></span><span></span><span></span></div>'
                    : followDialog.error ? "" : '<p class="unq-follow-dialog-empty">Список пока пуст.</p>'}
                ${followDialog.pagination.hasMore
                  ? `<div class="unq-follow-dialog-foot"><button type="button" class="unq-follow-dialog-more" data-follow-load-more${followDialog.loading ? " disabled" : ""}>Показать ещё</button></div>`
                  : ""}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const maftunMotion = new WeakMap();
  const maftunLeafPaths = [
    "M16 2l3 7 6-3-1 7 6 2-6 4 2 5-8-1-2 7-2-7-8 1 2-5-6-4 6-2-1-7 6 3z",
    "M16 2C23 5 30 12 25 21c-2 4-6 5-9 7C9 25 5 20 6 14 7 8 12 5 16 2Z",
    "M25 3C30 16 22 26 8 27 4 17 8 7 25 3Z",
  ];

  function startMaftunLeaves(root, layer) {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const flights = new Set();
    const buttonLandings = new WeakMap();
    const ground = Array.from(layer.children);
    const colors = ["#df903e", "#f4ba57", "#bb542f", "#cb732f", "#bd9b46"];
    let sequence = Number(layer.dataset.maftunSequence) || 0;
    let timer;

    function dropLeaf() {
      if (!layer.clientWidth || !layer.clientHeight) return;
      const index = sequence++;
      layer.dataset.maftunSequence = String(sequence);
      const buttonCandidates = index % 3 === 1
        ? Array.from(root.querySelectorAll(".unq-ref-action-btn")).filter((button) => button.offsetHeight > 0)
        : [];
      const landingRound = Math.floor(index / 3);
      const button = buttonCandidates.length ? buttonCandidates[landingRound % buttonCandidates.length] : null;
      const size = button ? 13 + index % 4 : 15 + index % 9;
      const angle = index * 53 % 180 - 90;
      const leaf = document.createElement("span");
      leaf.className = "maftun-leaf";
      leaf.setAttribute("aria-hidden", "true");
      leaf.style.width = `${size}px`;
      leaf.style.color = colors[index % colors.length];
      leaf.innerHTML = `<svg viewBox="0 0 32 32" focusable="false"><path fill="currentColor" stroke="#713418" stroke-width=".7" d="${maftunLeafPaths[index % maftunLeafPaths.length]}"/><path fill="none" stroke="#713418" stroke-opacity=".65" stroke-width=".8" d="M16 7q1 9-1 23m1-12-5-4m5 8 5-6"/></svg>`;

      const width = layer.clientWidth;
      const height = layer.clientHeight;
      const buttonLeft = Math.floor(landingRound / Math.max(1, buttonCandidates.length)) % 2 === 0;
      let x = width * (6 + index * 37 % 88) / 100;
      let y = height - 7 - index * 7 % 10;
      if (button) {
        const area = layer.getBoundingClientRect();
        const target = button.getBoundingClientRect();
        x = (target.left - area.left + (buttonLeft ? 17 : button.clientWidth - 17) * area.width / width)
          * width / area.width;
        y = (target.top - area.top) * height / area.height + 10;
      }
      layer.append(leaf);
      const startX = Math.max(14, Math.min(width - 14, x + (index % 2 ? -1 : 1) * (28 + index % 5 * 19)));
      const drift = index % 2 ? -1 : 1;
      const position = (left, top, rotation, fold = 1) =>
        `translate(${left - size / 2}px,${top - size / 2}px) rotate(${rotation}deg) scaleX(${fold})`;
      const animation = leaf.animate([
        { opacity: 0, transform: position(startX, -size, angle - 90) },
        { offset: .10, opacity: .9, transform: position(startX + drift * 14, y * .08, angle - 62, .8) },
        { offset: .35, opacity: .9, transform: position(startX + (x - startX) * .35 - drift * 24, y * .33, angle + 65, .56) },
        { offset: .64, opacity: .95, transform: position(startX + (x - startX) * .64 + drift * 25, y * .64, angle - 38, .88) },
        { offset: .88, opacity: .96, transform: position(x - drift * 13, y * .91, angle + 20, .8) },
        { opacity: 1, transform: position(x, y, angle) },
      ], {
        duration: Math.min(12500, 2200 + y * 6 + index % 5 * 450),
        easing: "cubic-bezier(.32,.18,.57,.92)",
        fill: "forwards",
      });
      flights.add(animation);
      animation.finished.then(() => {
        flights.delete(animation);
        if (!layer.isConnected) {
          leaf.remove();
          return;
        }
        leaf.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
        if (button) {
          const landings = buttonLandings.get(button) || [];
          leaf.classList.add("maftun-leaf--button");
          leaf.style.left = buttonLeft ? "17px" : "calc(100% - 17px)";
          leaf.style.top = "10px";
          button.append(leaf);
          landings.push(leaf);
          if (landings.length > 2) landings.shift().remove();
          buttonLandings.set(button, landings);
        } else {
          leaf.classList.add("maftun-leaf--ground");
          leaf.style.left = `${x / width * 100}%`;
          leaf.style.top = `calc(100% - ${height - y}px)`;
          ground.push(leaf);
          if (ground.length > 22) ground.shift().remove();
        }
        animation.cancel();
      }, () => {
        flights.delete(animation);
        leaf.remove();
      });
    }

    function syncMotion() {
      clearInterval(timer);
      if (reduceMotion.matches) {
        flights.forEach((flight) => flight.cancel());
      } else if (document.hidden) {
        flights.forEach((flight) => flight.pause());
      } else {
        flights.forEach((flight) => flight.play());
        dropLeaf();
        timer = setInterval(() => {
          if (layer.isConnected) dropLeaf();
          else stop();
        }, 930);
      }
    }

    function stop() {
      clearInterval(timer);
      flights.forEach((flight) => flight.cancel());
      reduceMotion.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncMotion);
    }

    reduceMotion.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncMotion);
    syncMotion();
    return stop;
  }

  function mountCardView(container, input, options = {}) {
    if (!(container instanceof HTMLElement)) {
      return null;
    }
    const previousRoot = container.querySelector("[data-card-view]");
    const previousLayer = previousRoot?.querySelector("[data-maftun-leaves]");
    maftunMotion.get(container)?.();
    maftunMotion.delete(container);
    container.innerHTML = renderCardView(input, options);
    const root = container.querySelector("[data-card-view]");
    const layer = root?.querySelector("[data-maftun-leaves]");
    if (layer && typeof layer.animate === "function") {
      if (previousLayer && previousRoot.dataset.slug === root.dataset.slug) {
        layer.dataset.maftunSequence = previousLayer.dataset.maftunSequence || "0";
        layer.append(...previousLayer.querySelectorAll(".maftun-leaf--ground"));
      }
      maftunMotion.set(container, startMaftunLeaves(root, layer));
    }
    return root;
  }

  function updateSaleBubbleForSlug(root, slug, salePrice) {
    if (!(root instanceof HTMLElement)) return;
    const normalizedSlug = String(slug || "").trim().toUpperCase();
    const price = Number(salePrice || 0);
    const bubble = root.querySelector("[data-slug-sale-bubble]");
    if (bubble instanceof HTMLElement) {
      if (normalizedSlug && Number.isFinite(price) && price > 0) {
        bubble.textContent = `Владелец выставил на продажу за ${price.toLocaleString("ru-RU")} сум`;
        bubble.hidden = false;
      } else {
        bubble.textContent = "";
        bubble.hidden = true;
      }
    }
    if (normalizedSlug) {
      root.setAttribute("data-slug", normalizedSlug);
      const nextShareUrl = `${window.location.origin}/${encodeURIComponent(normalizedSlug)}`;
      root.setAttribute("data-share-url", nextShareUrl);
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const chip = target?.closest("[data-profile-slug-chip]");
    if (!(chip instanceof HTMLElement)) return;
    const root = chip.closest("[data-card-view]");
    if (!(root instanceof HTMLElement)) return;

    event.preventDefault();
    const slug = String(chip.getAttribute("data-slug") || "").trim().toUpperCase();
    const salePrice = Number(chip.getAttribute("data-sale-price") || 0);
    root.querySelectorAll("[data-profile-slug-chip]").forEach((node) => {
      node.classList.toggle("is-active", node === chip);
    });
    updateSaleBubbleForSlug(root, slug, salePrice);

    const href = chip.getAttribute("href");
    if (href && typeof window !== "undefined" && window.history?.pushState) {
      const nextUrl = new URL(href, window.location.origin);
      if (nextUrl.origin === window.location.origin && nextUrl.pathname !== window.location.pathname) {
        window.history.pushState({ slug }, "", nextUrl.pathname);
      }
    }
  });

  function syncThemeMotionVisibility() {
    document.documentElement.classList.toggle("arcadia-motion-paused", document.hidden);
    document.documentElement.classList.toggle("forged-carbon-motion-paused", document.hidden);
    document.documentElement.classList.toggle("comic-fire-motion-paused", document.hidden);
    document.documentElement.classList.toggle("doomsday-motion-paused", document.hidden);
    document.documentElement.classList.toggle("jade-motion-paused", document.hidden);
  }
  document.addEventListener("visibilitychange", syncThemeMotionVisibility);
  syncThemeMotionVisibility();

  window.CardView = {
    renderCardView,
    mountCardView,
  };
})();
