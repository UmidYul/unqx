const { PET_PRESETS } = require("./pets");
const { listThemeConfigs, listDeletedThemeKeys, restrictedThemeKeys } = require("./theme-configs");
const { getVisualStyleLabelMap, listDeletedFrameKeys } = require("./visual-style-labels");

const SIGNATURE_THEMES = [
  {
    id: "default_dark",
    label: "Obsidian Noir",
    description: "Signature black prestige",
    swatchStyle: "border-color:rgba(255,255,255,0.65);background:#0a0a0a;",
    premiumRequired: false,
  },
  {
    id: "arctic",
    label: "Glacier Platinum",
    description: "Cool silver premium",
    swatchStyle: "border-color:#7a9db8;background:linear-gradient(145deg,#f6fbff 0%,#dbeaf4 100%);",
    premiumRequired: true,
  },
  {
    id: "linen",
    label: "Imperial Linen",
    description: "Warm couture classic",
    swatchStyle: "border-color:#c8a882;background:linear-gradient(145deg,#faf4ea 0%,#eadbc6 100%);",
    premiumRequired: true,
  },
  {
    id: "marble",
    label: "Carrara Prestige",
    description: "Monochrome luxury stone",
    swatchStyle: "border-color:#7b7b7b;background:linear-gradient(145deg,#ffffff 0%,#ececec 100%);",
    premiumRequired: true,
  },
  {
    id: "forest",
    label: "Emerald Reserve",
    description: "Deep emerald heritage",
    swatchStyle: "border-color:#c7b58a;background:linear-gradient(145deg,#143823 0%,#0b2014 100%);",
    premiumRequired: true,
  },
  {
    id: "sage_luxe",
    label: "Sage Luxe",
    description: "Fresh premium minimal",
    swatchStyle: "border-color:#6f7f72;background:linear-gradient(145deg,#edf5ed 0%,#d7e5d7 100%);",
    premiumRequired: true,
  },
  {
    id: "midnight_obsidian",
    label: "Midnight Obsidian",
    description: "Dark premium depth",
    swatchStyle: "border-color:#5374a6;background:linear-gradient(145deg,#18273f 0%,#0f1829 100%);",
    premiumRequired: true,
  },
  {
    id: "golden_noir",
    label: "Golden Noir",
    description: "Gold on deep noir",
    swatchStyle: "border-color:#816f3f;background:linear-gradient(145deg,#1b2233 0%,#121725 100%);",
    premiumRequired: true,
  },
  {
    id: "maftun",
    label: "maftūn",
    description: "Осенняя тропа и плавный листопад",
    swatchStyle: "border-color:#b87340;background:#301d17 url(/assets/themes/maftun-autumn.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "scarlet_portrait",
    label: "Алый портрет",
    description: "Граффити-портрет в бордовом свете с золотым контуром",
    swatchStyle: "border-color:#F6B43C;background:#610717 url(/assets/themes/scarlet-portrait.webp) center 34%/cover;",
    premiumRequired: true,
  },
  {
    id: "newsprint",
    label: "Свежий выпуск",
    description: "Газетные вырезки, чёрная тушь и мягкая тень на бумаге",
    swatchStyle: "border-color:#686661;background:#f2f0eb url(/assets/themes/newsprint/swatch.webp) center 14%/cover;",
    premiumRequired: true,
  },
  {
    id: "one_win",
    label: "1win",
    description: "Глубокий синий фон с диагональным узором и бирюзовым переливом",
    swatchStyle: "border-color:#168da9;background:#002533 url(/assets/themes/one-win/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "star_bolt",
    label: "Звёздный разряд",
    description: "Пикачу, золотые искры и облака под звёздным небом",
    swatchStyle: "border-color:#081d30;background:#e9f8fc url(/assets/themes/star-bolt/swatch.webp) 75% 78%/cover;",
    premiumRequired: true,
  },
  {
    id: "celestial_fresco",
    label: "Небесная фреска",
    description: "Свет скользит по золочёным сводам и облакам на фреске",
    swatchStyle: "border-color:#ba8a47;background:#fffaf0 url(/assets/themes/celestial-fresco/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "crimson_script",
    label: "Алая вязь",
    description: "Тонкие блики бегут по алым мазкам на чёрном фоне",
    swatchStyle: "border-color:#dc4857;background:#0b0809 url(/assets/themes/crimson-script/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "spider_verse",
    label: "Паучья вселенная",
    description: "Два Человека-паука на страницах ретрокомикса с мерцающей паутиной",
    swatchStyle: "border-color:#ffda47;background:#100f19 url(/assets/themes/spider-verse/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "thunderstrike",
    label: "Громовержец",
    description: "Воин в алом плаще обрушивает молнии на строй копейщиков",
    swatchStyle: "border-color:#79edff;background:#041727 url(/assets/themes/thunderstrike/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "mr_krabs",
    label: "Мистер Крабс",
    description: "Мистер Крабс отдыхает на горе денег под дождём из купюр",
    swatchStyle: "border-color:#90eb99;background:#10132b url(/assets/themes/mr-krabs/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "phantom_garden",
    label: "Призрачный сад",
    description: "Лунный кот, цветущая сакура и свет фонаря у ночного пруда",
    swatchStyle: "border-color:#ba92ff;background:#050a11 url(/assets/themes/phantom-garden/swatch.webp) 87% center/cover;",
    premiumRequired: true,
  },
  {
    id: "suzuka_26",
    label: "Сузука ’26",
    description: "Алый болид, коллекционная марка и солнечный блик на шлеме пилота",
    swatchStyle: "border-color:#e23b34;background:#0e0c0d url(/assets/themes/suzuka-26/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "pony_magic",
    label: "Магия дружбы",
    description: "Пони и Спайк на фоне пастельной радуги с мерцающими звёздами",
    swatchStyle: "border-color:#693865;background:#ffdfed url(/assets/themes/pony-magic/swatch.webp) center 62%/cover;",
    premiumRequired: true,
  },
  {
    id: "cumulus",
    label: "Облачный луг",
    description: "Летнее небо, плывущие облака и зелёный склон в стиле старой открытки",
    swatchStyle: "border-color:#cfddc2;background:#205478 url(/assets/themes/cumulus/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "intaglio",
    label: "Гравюра",
    description: "Портрет Франклина, чёрная тушь и тонкий узор на бумаге",
    swatchStyle: "border-color:#524f47;background:#faf8f1 url(/assets/themes/intaglio/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "street_lens",
    label: "Отражение",
    description: "Уличная манга, чёрная оправа и блик на стекле",
    swatchStyle: "border-color:#c68739;background:#080d0c url(/assets/themes/street-lens/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "vice_city",
    label: "Vice City",
    description: "Майами 80-х, розовый неон и вертолёт над ночной бухтой",
    swatchStyle: "border-color:#ff77be;background:#10091c url(/assets/themes/vice-city/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "serpent_noir",
    label: "Змеиное золото",
    description: "Полированное золото, чёрный фон и мягкий свет на чешуе",
    swatchStyle: "border-color:#cc9142;background:#000 url(/assets/themes/serpent-noir/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "carbon_graphite",
    label: "Кованый карбон · Матовый графит",
    description: "Прессованное углеволокно, сатиновое серебро и скользящий блик",
    swatchStyle: "border-color:#87898b;background:#171819 url(/assets/themes/carbon-graphite/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "medusa_ink",
    label: "Медуза Горгона",
    description: "Лаймовая манга, змеиная чешуя и поединок взглядов на чёрном фоне",
    swatchStyle: "border-color:#709125;background:#080a06 url(/assets/themes/medusa-ink/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "jade_cat",
    label: "Изумрудная заводь",
    description: "Чёрный кот, круги на изумрудной воде и солнечные блики",
    swatchStyle: "border-color:#428469;background:#052e29 url(/assets/themes/jade-cat/swatch.webp) 28% 46%/cover;",
    premiumRequired: true,
  },
  {
    id: "polar_atlas",
    label: "Полярный атлас",
    description: "Старинная карта Арктики, компас и самолёт на красной линии маршрута",
    swatchStyle: "border-color:#67553c;background:#d3c9ab url(/assets/themes/polar-atlas/swatch.webp) center 51%/cover;",
    premiumRequired: true,
  },
  {
    id: "pearl_leopard",
    label: "Леопард в жемчуге",
    description: "Алый шёлк, леопард в жемчужном ожерелье и тени пальмовых листьев",
    swatchStyle: "border-color:#8b3640;background:url(/assets/themes/pearl-leopard/swatch.webp) 44% 4px/66% auto no-repeat, #810815 url(/assets/themes/pearl-leopard/silk.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "halftone_sky",
    label: "Растровое небо",
    description: "Чёрно-белая печать, облака из точек и мерцающие звёзды",
    swatchStyle: "border-color:#555;background:url(/assets/themes/halftone-sky/bursts.svg) center/cover, #060606 url(/assets/themes/halftone-sky/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "beyond_wall",
    label: "За стеной",
    description: "Атака титанов в цветах старой гравюры, солнечные лучи и чайки над стеной",
    swatchStyle: "border-color:#553e2a;background:#d6b98e url(/assets/themes/beyond-wall/swatch.webp) 36% 45%/cover;",
    premiumRequired: true,
  },
  {
    id: "rose_ink",
    label: "Розовая тушь",
    description: "Пыльно-розовая манга, блики в глазах и летящие капли туши",
    swatchStyle: "border-color:#502e30;background:#d9948b url(/assets/themes/rose-ink/swatch.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "prism_nova",
    label: "Призма ночи",
    description: "Золотая вспышка, радужные лучи и звёзды на тёмном холсте",
    swatchStyle: "border-color:#966587;background:#11111b url(/assets/themes/prism-nova/swatch.webp) 50% 45%/cover;",
    premiumRequired: true,
  },
  {
    id: "sky_etching",
    label: "Небесная гравюра",
    description: "Кобальтовое небо, газетная печать и птицы в кремовых облаках",
    swatchStyle: "border-color:#154684;background:#fdf6e3 url(/assets/themes/sky-etching/swatch.webp) 30% 46%/cover;",
    premiumRequired: true,
  },
  {
    id: "ruby_carpet",
    label: "Рубиновый ковёр",
    description: "Алый тканый орнамент, цветочная кайма и золотая нить",
    swatchStyle: "border-color:#bd8759;background:#771620 url(/assets/themes/ruby-carpet/swatch.webp) center 54%/cover;",
    premiumRequired: true,
  },
  {
    id: "street_swing",
    label: "Street Swing",
    description: "Прыжок над городом, яркие граффити и золотые линии движения",
    swatchStyle: "border-color:#151228;background:url(/assets/themes/street-swing/jump-small.webp) center 32%/auto 132% no-repeat,#fff1d9 url(/assets/themes/street-swing/city-small.webp) center/cover;",
    premiumRequired: true,
  },
  {
    id: "manga_rush",
    label: "Manga Rush",
    description: "Чёрно-белая манга, резкие штрихи тушью и взгляд крупным планом",
    swatchStyle: "border-color:#090909;background:#fff url(/assets/themes/manga-rush/eyes.webp) center/cover no-repeat;",
    premiumRequired: true,
  },
  {
    id: "cherry_pop",
    label: "Cherry Pop",
    description: "Вишнёвые локоны, мятные блики и растр в стиле манги",
    swatchStyle: "border-color:#17132b;background:url(/assets/themes/cherry-pop/portrait.webp) center 40%/auto 157% no-repeat,url(/assets/themes/cherry-pop/print.svg) center/100% 100% no-repeat #65b5a7;",
    premiumRequired: true,
  },
  {
    id: "chess_fairytale",
    label: "Шахматная сказка",
    description: "Бежево-коричневая доска и белый ферзь",
    swatchStyle: "border-color:#b98d6b;background:#f0d9b5 url(/assets/themes/chess-fairytale/cover.png) center/cover;",
    premiumRequired: true,
  },
  {
    id: "arcadia_painted",
    label: "АРКАДИЯ · Живописный сад",
    description: "Рисованный сад, лазурь, олива и кружащиеся листья",
    swatchStyle: "border-color:#a58a58;background:linear-gradient(135deg,rgba(242,230,202,.1),rgba(35,54,32,.25)),url('/assets/themes/arcadia-garden.webp') center/cover;box-shadow:inset 0 0 0 2px rgba(239,219,168,.35);",
    premiumRequired: true,
  },
  {
    id: "comic_fire",
    label: "FIRE · Огненный комикс",
    description: "2D-комикс, тёплая палитра и живое пламя в двух слоях",
    swatchStyle: "border:2px solid #25110D;background:radial-gradient(circle at 70% 25%,#FFF8E9 0 12%,transparent 13%),linear-gradient(135deg,#FFE04B 0 36%,#FF851B 37% 65%,#E73823 66%);box-shadow:3px 3px 0 #25110D;",
    premiumRequired: true,
  },
  {
    id: "black_gold_leaf",
    label: "Золотой Лист",
    description: "Matte black with falling gold leaves",
    swatchStyle: "border-color:#D4AF37;background:radial-gradient(circle at 72% 12%,rgba(212,175,55,.24),transparent 34%),linear-gradient(145deg,#000000 0%,#050505 52%,#000000 100%);box-shadow:inset 0 0 18px rgba(212,175,55,.14);",
    premiumRequired: true,
  },
  {
    id: "sakura_blossom",
    label: "Цветущая Сакура 🌸",
    description: "Watercolor silk petals",
    swatchStyle: "border-color:#D2A298;background:radial-gradient(ellipse at 20% 40%,rgba(162,172,147,0.22),transparent 48%),radial-gradient(circle at 50% 10%,rgba(255,131,151,0.22),transparent 48%),linear-gradient(145deg,#F3EAD8 0%,#FDFAF2 72%);box-shadow:0 0 12px rgba(176,75,75,0.18);",
    premiumRequired: true,
  },
  {
    id: "velours",
    label: "Velours Luxe",
    description: "Burgundy velvet luxe",
    swatchStyle: "border-width:1.5px;border-color:#c9a55a;background:linear-gradient(145deg,#3b0f1a 0%,#2d0a12 100%);",
    premiumRequired: true,
  },
  {
    id: "grand_slam_clay",
    label: "Web Swing",
    description: "Red blue web energy",
    swatchStyle: "border-color:#6bb7ff;background:linear-gradient(145deg,#cf1f2d 0%,#123b86 100%);",
    premiumRequired: true,
  },
];

const COLOR_THEMES = [
  {
    id: "color_red",
    label: "Red",
    description: "Classic red",
    swatchStyle: "border-color:#ff6b85;background:linear-gradient(145deg,#3c0710 0%,#8e1627 100%);",
    premiumRequired: true,
  },
  {
    id: "color_orange",
    label: "Orange",
    description: "Clean orange",
    swatchStyle: "border-color:#ffb957;background:linear-gradient(145deg,#4f2100 0%,#c85600 100%);",
    premiumRequired: true,
  },
  {
    id: "color_yellow",
    label: "Yellow",
    description: "Warm yellow",
    swatchStyle: "border-color:#fff3a6;background:linear-gradient(145deg,#5f4600 0%,#d1a800 100%);",
    premiumRequired: true,
  },
  {
    id: "color_green",
    label: "Green",
    description: "Bright green",
    swatchStyle: "border-color:#b4ff82;background:linear-gradient(145deg,#0d3317 0%,#1f8f47 100%);",
    premiumRequired: true,
  },
  {
    id: "color_teal",
    label: "Teal",
    description: "Fresh teal",
    swatchStyle: "border-color:#91f8ff;background:linear-gradient(145deg,#072f33 0%,#0f8c93 100%);",
    premiumRequired: true,
  },
  {
    id: "color_blue",
    label: "Blue",
    description: "Deep blue",
    swatchStyle: "border-color:#8fc8ff;background:linear-gradient(145deg,#0b234d 0%,#1d63d6 100%);",
    premiumRequired: true,
  },
  {
    id: "color_purple",
    label: "Purple",
    description: "Vivid purple",
    swatchStyle: "border-color:#d6adff;background:linear-gradient(145deg,#33124f 0%,#7a2fca 100%);",
    premiumRequired: true,
  },
  {
    id: "color_pink",
    label: "Pink",
    description: "Soft pink",
    swatchStyle: "border-color:#ffb6dc;background:linear-gradient(145deg,#57163b 0%,#d53c84 100%);",
    premiumRequired: true,
  },
];

const AVATAR_FRAMES = [
  { id: "none", label: "Без рамки", description: "Чистый круглый аватар", premiumRequired: false },
  { id: "sakura_bloom", label: "Ветка сакуры", description: "Розовая сакура на тонких переплетённых ветвях", image: "/assets/frames/sakura-bloom.webp", premiumRequired: true },
  { id: "spirit_cat", label: "Лунный кот", description: "Фиолетовые ушки, золотой месяц и язычки голубого пламени", image: "/assets/frames/spirit-cat.webp", premiumRequired: true },
  { id: "twin_koi", label: "Два карпа кои", description: "Алый и золотой карпы среди бирюзовых волн", image: "/assets/frames/twin-koi.webp", premiumRequired: true },
  { id: "star_compass", label: "Звёздный компас", description: "Золотая путеводная звезда и полумесяц на синей эмали", image: "/assets/frames/star-compass.webp", premiumRequired: true },
  { id: "race_bolt", label: "Поул-позиция", description: "Алый карбон, серебряный кант и клетчатый флаг", image: "/assets/frames/race-bolt.webp", premiumRequired: true },
  { id: "golden_viper", label: "Золотая змея", description: "Золотая змея с чёрным глазом вокруг аватара", premiumRequired: true },
  { id: "chrome_ring", label: "Chrome Ring", description: "Металлическое кольцо", premiumRequired: true },
  { id: "neon_spray", label: "Neon Spray", description: "Неоновый spray glow", premiumRequired: true },
  { id: "sticker_bubble", label: "Sticker Bubble", description: "Виниловый стикер", premiumRequired: true },
  { id: "chain_link", label: "Chain Link", description: "Цепной контур", premiumRequired: true },
  { id: "pixel_glow", label: "Pixel Glow", description: "Пиксельная аура", premiumRequired: true },
  { id: "starburst", label: "Starburst", description: "Звёздный взрыв", premiumRequired: true },
  { id: "drip_outline", label: "Drip Outline", description: "Краска с потёками", premiumRequired: true },
  { id: "tape_collage", label: "Tape Collage", description: "Коллаж из лент", premiumRequired: true },
  { id: "orbit_dots", label: "Orbit Dots", description: "Орбиты и точки", premiumRequired: true },
  { id: "laurel_wreath", label: "Laurel Wreath", description: "Лавровый венок", premiumRequired: true },
  { id: "trophy_gold", label: "Trophy Gold", description: "Кубок и золото", premiumRequired: true },
  { id: "tennis_lines", label: "Tennis Lines", description: "Линии корта", premiumRequired: true },
  { id: "racing_stripes", label: "Racing Stripes", description: "Гоночные полосы", premiumRequired: true },
  { id: "varsity_patch", label: "Varsity Patch", description: "Университетский патч", premiumRequired: true },
  { id: "boxing_rope", label: "Boxing Rope", description: "Ринг и канаты", premiumRequired: true },
  { id: "basketball_arc", label: "Basketball Arc", description: "Дуга площадки", premiumRequired: true },
  { id: "football_stitch", label: "Football Stitch", description: "Швы мяча", premiumRequired: true },
  { id: "stopwatch_ring", label: "Stopwatch Ring", description: "Секундомер", premiumRequired: true },
  { id: "medal_ribbon", label: "Medal Ribbon", description: "Медальная лента", premiumRequired: true },
  { id: "dragon_orbit", label: "Круглый Дракон", description: "Анимированный дракон вокруг аватарки", premiumRequired: true },
];

const EMOJI_BACKGROUND_PACKS = [
  {
    id: "none",
    label: "Без фона",
    description: "Только текущая тема",
    swatchStyle: "border-color:#d4d4d8;background:linear-gradient(145deg,#ffffff 0%,#f5f5f5 100%);",
    glyphLabel: "OFF",
    premiumRequired: false,
  },
  {
    id: "ghosts",
    label: "Ghosts",
    description: "Мягкие силуэты",
    swatchStyle: "border-color:#b7bdd1;background:linear-gradient(145deg,#1a1d27 0%,#2a3040 100%);",
    glyphLabel: "GH",
    premiumRequired: true,
  },
  {
    id: "stars",
    label: "Stars",
    description: "Звёздная сетка",
    swatchStyle: "border-color:#b9c3d4;background:linear-gradient(145deg,#181d28 0%,#2a3344 100%);",
    glyphLabel: "ST",
    premiumRequired: true,
  },
  {
    id: "lightning",
    label: "Lightning",
    description: "Электрический узор",
    swatchStyle: "border-color:#d9c58b;background:linear-gradient(145deg,#1b1a19 0%,#37312b 100%);",
    glyphLabel: "LT",
    premiumRequired: true,
  },
  {
    id: "crowns",
    label: "Crowns",
    description: "Короны и prestige",
    swatchStyle: "border-color:#c5b17c;background:linear-gradient(145deg,#211b13 0%,#3a2f1d 100%);",
    glyphLabel: "CR",
    premiumRequired: true,
  },
  {
    id: "webs",
    label: "Webs",
    description: "Тонкие web-lines",
    swatchStyle: "border-color:#bcbec6;background:linear-gradient(145deg,#17181d 0%,#2d3038 100%);",
    glyphLabel: "WB",
    premiumRequired: true,
  },
  {
    id: "hearts",
    label: "Hearts",
    description: "Ритм и soft luxe",
    swatchStyle: "border-color:#d4b0ba;background:linear-gradient(145deg,#24161b 0%,#4a2932 100%);",
    glyphLabel: "HT",
    premiumRequired: true,
  },
];

function getProfileEditorPresets() {
  return {
    signatureThemes: SIGNATURE_THEMES,
    colorThemes: COLOR_THEMES,
    avatarFrames: AVATAR_FRAMES,
    emojiBackgroundPacks: EMOJI_BACKGROUND_PACKS,
    petPresets: PET_PRESETS,
  };
}

function applyStyleLabel(item, kind, labels) {
  const key = String(item?.id || "").trim();
  const metadata = labels instanceof Map ? labels.get(`${kind}:${key}`) : null;
  const displayName = metadata?.displayName || "";
  return {
    ...item,
    ...(displayName ? { label: displayName } : {}),
    isActive: metadata?.isActive ?? item?.isActive ?? true,
  };
}

function styleIsSelectable(item, selectedKey) {
  const key = String(item?.id || "").trim();
  return item?.isActive !== false || (selectedKey && key === selectedKey);
}

async function loadStyleCatalog(ownerId) {
  const [labels, customThemes, deleted, deletedFrames, restricted] = await Promise.all([
    getVisualStyleLabelMap(), listThemeConfigs(), listDeletedThemeKeys(), listDeletedFrameKeys(), restrictedThemeKeys(ownerId),
  ]);
  const visible = (item) => !deleted.has(item.id);
  return {
    labels, restricted,
    customThemes: customThemes.filter((item) => !deleted.has(item.key)),
    signature: SIGNATURE_THEMES.filter(visible),
    colors: COLOR_THEMES.filter(visible),
    frames: AVATAR_FRAMES.filter((item) => !deletedFrames.has(item.id)),
  };
}

async function getProfileEditorPresetsWithDisplayNames(options = {}) {
  const selectedTheme = options.selectedTheme === "royal_ivory" ? "sage_luxe" : String(options.selectedTheme || "").trim();
  const selectedFrame = String(options.selectedFrame || "").trim();
  const { labels, customThemes, signature, colors, frames, restricted } = await loadStyleCatalog(options.ownerId);
  const customThemePresets = customThemes
    .filter((item) => item?.key && !findStaticThemePreset(item.key) && ["active", "public"].includes(String(item.status || "active")))
    .map((item) => ({
      id: item.key,
      label: item.title || item.key,
      description: "Кастомная тема",
      swatchStyle: `border-color:#000000;background:${String(item.cardBg || "#111111")};`,
      premiumRequired: true,
      custom: true,
      isActive: item.isActive !== false,
    }));

  const signatureThemes = [
    ...signature.map((item) => applyStyleLabel(item, "theme", labels)),
    ...customThemePresets,
  ].filter((item) => !restricted.has(item.id) && styleIsSelectable(item, selectedTheme));
  const colorThemes = colors
    .map((item) => applyStyleLabel(item, "theme", labels))
    .filter((item) => !restricted.has(item.id) && styleIsSelectable(item, selectedTheme));
  const avatarFrames = frames
    .map((item) => applyStyleLabel(item, "frame", labels))
    .filter((item) => styleIsSelectable(item, selectedFrame));

  return {
    signatureThemes,
    colorThemes,
    avatarFrames,
    emojiBackgroundPacks: EMOJI_BACKGROUND_PACKS,
    petPresets: PET_PRESETS,
  };
}

async function listAdminVisualStyles() {
  const { labels, customThemes, signature, colors, frames, restricted } = await loadStyleCatalog();
  const customThemePresets = customThemes
    .map((item) => ({
      kind: "theme",
      id: item.key,
      key: item.key,
      displayName: item.title || item.key,
      description: "Кастомная тема",
      custom: true,
      premiumRequired: true,
      isActive: item.isActive !== false,
      themeId: item.id,
    }));
  const staticThemePresets = [...signature, ...colors].map((item) => applyStyleLabel(item, "theme", labels));
  return {
    themes: [
      ...staticThemePresets.map((item) => ({
        kind: "theme",
        id: item.id,
        key: item.id,
        displayName: item.label,
        description: item.description || "",
        custom: Boolean(item.custom),
        premiumRequired: Boolean(item.premiumRequired),
        isActive: item.isActive !== false,
        themeId: "",
      })),
      ...customThemePresets,
    ].map(item => ({ ...item, restricted: restricted.has(item.key) })),
    frames: frames.map((item) => applyStyleLabel(item, "frame", labels)).map((item) => ({
      kind: "frame",
      image: item.image || (item.id === "golden_viper" ? "/assets/frames/golden-viper.webp" : undefined),
      id: item.id,
      key: item.id,
      displayName: item.label,
      description: item.description || "",
      premiumRequired: Boolean(item.premiumRequired),
      isActive: item.isActive !== false,
    })),
  };
}

function findStaticThemePreset(themeKey) {
  const key = String(themeKey || "").trim();
  return SIGNATURE_THEMES.find((item) => item.id === key) || COLOR_THEMES.find((item) => item.id === key) || null;
}

function findStaticFramePreset(frameKey) {
  const key = String(frameKey || "").trim();
  return AVATAR_FRAMES.find((item) => item.id === key) || null;
}

module.exports = {
  SIGNATURE_THEMES,
  COLOR_THEMES,
  AVATAR_FRAMES,
  EMOJI_BACKGROUND_PACKS,
  PET_PRESETS,
  getProfileEditorPresets,
  getProfileEditorPresetsWithDisplayNames,
  findStaticFramePreset,
  findStaticThemePreset,
  listAdminVisualStyles,
};
