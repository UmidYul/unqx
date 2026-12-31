const fs = require("node:fs");
const path = require("node:path");
const acorn = require("acorn");
const postcss = require("postcss");
const selectorParser = require("postcss-selector-parser");

// Only these collections own themes. Other arrays/objects can contain the same
// strings (e.g. a frame or a pet) and must survive removal of a theme.
const themeLists = new Set([
  "COLOR_THEME_KEYS", "SEASONAL_THEME_KEYS", "THEME_KEYS", "PROFILE_THEME_KEYS",
  "SIGNATURE_THEMES", "COLOR_THEMES", "pageCardThemes", "featuredThemeKeys", "SEASONAL_THEMES",
]);
const themeMaps = new Set(["THEME_CONFIG", "THEME_META", "THEME_CANVAS", "coverClass", "privateThemeTokens"]);
const helpers = {
  renderAtlasFlight: "polar_atlas", renderViceBay: "vice_city", renderMedusaPanel: "medusa_ink",
  renderJadeCat: "jade_cat", startMaftunLeaves: "maftun",
};
const motionClass = {
  "arcadia-motion-paused": "arcadia_painted",
  "comic-fire-motion-paused": "comic_fire", "doomsday-motion-paused": "doomsday_2026",
};

function pruneScript(source, deleted, deletedFrames = new Set()) {
  const parse = (text) => acorn.parse(text, { ecmaVersion: "latest" });
  const edits = [];
  const text = (node) => source.slice(node.start, node.end);
  const replace = (node, value = "") => edits.push({ start: node.start, end: node.end, value });
  const testKey = (node) => node?.operator === "===" &&
    ["themeKey", "theme.key", "pageTheme", "pageSeasonalTheme"].includes(text(node.left)) && deleted.has(node.right.value);

  function filterItems(node, items, key, excluded = deleted) {
    const kept = items.filter((item) => !excluded.has(key(item)));
    if (kept.length === items.length) return;
    const indent = source.slice(node.start + 1, items[0].start);
    const separator = indent.includes("\n") ? "," + indent : ", ";
    const tail = source.slice(items.at(-1).end, node.end - 1);
    const contents = kept.length ? indent + kept.map(text).join(separator) + tail : "";
    replace(node, source[node.start] + contents + source[node.end - 1]);
  }

  function visit(node, parent, inFrameRenderer = false) {
    if (node.type === "FunctionDeclaration" && node.id.name === "renderAvatarFrame") inFrameRenderer = true;
    if (node.type === "VariableDeclarator") {
      const name = node.id.name;
      const init = node.init;
      const value = init?.arguments?.[0] || init?.object || init;
      if (name === "AVATAR_FRAME_KEYS" && value?.type === "ArrayExpression") {
        return filterItems(value, value.elements, (item) => item.value, deletedFrames);
      }
      if (themeMaps.has(name) && value?.type === "ObjectExpression") {
        return filterItems(value, value.properties, (item) => item.key.name || item.key.value);
      }
      if (themeLists.has(name) && value?.type === "ArrayExpression") {
        return filterItems(value, value.elements, (item) =>
          item.value ?? item.elements?.[0]?.value ?? item.properties?.find((p) => p.key?.name === "id")?.value.value);
      }
    }
    if (node.type === "ArrayExpression" && parent.type === "MemberExpression" &&
        parent.property.name === "includes" && (source.startsWith("(theme.key)", parent.end) ||
          source.startsWith("(pageCardRaw.seasonalTheme)", parent.end))) {
      return filterItems(node, node.elements, (item) => item.value);
    }
    if (node.type === "FunctionDeclaration" && deleted.has(helpers[node.id.name])) return replace(node);
    if (node.type === "ExpressionStatement" && node.expression.type === "CallExpression" &&
        deleted.has(motionClass[node.expression.arguments[0]?.value]) &&
        text(node.expression.callee) === "document.documentElement.classList.toggle") return replace(node);
    if (node.type === "IfStatement") {
      const test = node.test;
      if (inFrameRenderer && test.operator === "===" && test.left.name === "key" && deletedFrames.has(test.right.value)) {
        return replace(node);
      }
      if (testKey(test) || (test.operator === "&&" && testKey(test.left))) return replace(node);
      if (test.operator === "||" && (testKey(test.left) || testKey(test.right))) {
        if (testKey(test.left) && testKey(test.right)) return replace(node);
        return replace(test, text(testKey(test.left) ? test.right : test.left));
      }
    }
    if (node.type === "ConditionalExpression" && testKey(node.test)) return replace(node, text(node.alternate));
    if (node.type === "BinaryExpression" && testKey(node)) return replace(node, "false");
    if (node.type === "Literal" && node.value === "sage_luxe" && deleted.has("sage_luxe")) return replace(node, '"default_dark"');
    if (deleted.has("maftun") && parent?.type === "BlockStatement") {
      if (node.type === "VariableDeclaration" &&
          ["maftunMotion", "maftunLeafPaths", "previousLayer", "layer"].includes(node.declarations[0].id.name) &&
          text(node).includes("maftun")) return replace(node);
      if (node.type === "ExpressionStatement" && text(node).startsWith("maftunMotion.")) return replace(node);
      if (node.type === "IfStatement" && text(node.test).startsWith("layer &&") && text(node).includes("maftunMotion")) return replace(node);
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) {
        for (const entry of child) if (entry?.type) visit(entry, node, inFrameRenderer);
      } else if (child?.type) visit(child, node, inFrameRenderer);
    }
  }
  visit(parse(source));
  let result = source;
  for (const { start, end, value } of edits.sort((a, b) => b.start - a.start)) {
    const line = source.lastIndexOf("\n", start - 1) + 1;
    const wholeLine = !value && !source.slice(line, start).trim() && source[end] === "\n";
    result = result.slice(0, wholeLine ? line : start) + value + result.slice(wholeLine ? end + 1 : end);
  }
  if (edits.length) parse(result);
  return result;
}

// Decorative elements outside [data-card-theme] use their own class names.
const effects = {
  sakura_blossom: "sakura petal", black_gold_leaf: "black-gold-leaf", comic_fire: "comic",
  arcadia_painted: "arcadia", maftun: "maftun", scarlet_portrait: "scarlet-wreath",
  sky_etching: "etching", prism_nova: "nova", beyond_wall: "rampart", halftone_sky: "halftone",
  polar_atlas: "atlas", jade_cat: "pond", medusa_ink: "medusa", vice_city: "vice",
  newsprint: "newsprint",
  one_win: "one-win",
  star_bolt: "star-bolt",
  celestial_fresco: "celestial-fresco",
  crimson_script: "crimson-script",
  spider_verse: "spider-verse",
  thunderstrike: "thunderstrike",
  mr_krabs: "krabs-cover",
  phantom_garden: "phantom-cover",
  suzuka_26: "suzuka-cover",
  street_lens: "street-lens-cover", intaglio: "intaglio-cover", cumulus: "cumulus-cover", pony_magic: "pony-magic-cover",
};

function pruneStyles(source, deleted, deletedFrames = new Set()) {
  const root = postcss.parse(source);
  const classes = [...deleted].flatMap((key) => effects[key]?.split(" ") || []);
  for (const key of deletedFrames) {
    const slug = key.replaceAll("_", "-");
    classes.push("unq-ref-avatar-frame--" + slug, "profile-frame-swatch--" + slug, "admin-card-frame-swatch--" + slug);
    if (key === "dragon_orbit") classes.push("unq-ref-dragon-frame");
  }
  const removed = new Set();
  const retained = new Set();
  const selectors = selectorParser((list) => {
    // Keep sibling alternatives intact, including groups inside :is() / :where().
    function filter(group) {
      for (const selector of [...group.nodes]) {
        const drop = selector.nodes.some((node) => {
          if (node.type === "attribute" && /^data-((card|page|preview)-theme|seasonal-(apply|admin-key))$/.test(node.attribute)) return deleted.has(node.value);
          if (node.type === "class") {
            if (node.value.startsWith("theme-")) return deleted.has(node.value.slice(6));
            return classes.some((name) => node.value === name || node.value.startsWith(name + "-"));
          }
          if (node.type === "pseudo" && [":is", ":where", ":has"].includes(node.value)) return filter(node);
          return false;
        });
        if (drop) selector.remove();
      }
      return !group.nodes.length;
    }
    filter(list);
  });
  root.walkRules((rule) => {
    if (rule.parent.name === "keyframes") return;
    const filtered = selectors.processSync(rule.selector);
    rule.walkDecls(/^animation(-name)?$/, (decl) => {
      for (const name of decl.value.match(/[\w-]+/g) || []) (filtered ? retained : removed).add(name);
    });
    if (!filtered) {
      if (rule.prev()?.type === "comment") rule.prev().remove();
      rule.remove();
    } else if (filtered !== rule.selector) rule.selector = filtered;
  });
  root.walkAtRules("keyframes", (rule) => {
    if (removed.has(rule.params) && !retained.has(rule.params)) rule.remove();
  });
  root.walkAtRules((rule) => { if (rule.nodes?.length === 0) rule.remove(); });
  return root.toString();
}

const looseAssets = {
  maftun: ["maftun-autumn.webp"],
  scarlet_portrait: ["scarlet-portrait.webp", "scarlet-gold-laurel.webp"],
  arcadia_painted: ["arcadia-garden.webp", "arcadia-garden.prompt.txt"],
};

function buildThemeBundle(publicDir, deleted, deletedFrames = new Set()) {
  const files = new Map();
  const blocked = new Set();
  if (!deleted.size && !deletedFrames.size) return { files, blocked };
  if ([...deleted].some((key) => !/^[a-z][a-z0-9_]+$/.test(key) || key === "default_dark")) {
    throw new Error("Invalid theme deletion list");
  }
  const assets = ["/js/card-view.js", "/js/admin-dashboard.js", "/js/browser-theme.js", "/css/public-card.css"];
  if (deletedFrames.size) {
    assets.push("/css/profile-dashboard.css", "/css/admin-card-editor.css");
    for (const key of deletedFrames) {
      if (!/^[a-z][a-z0-9_]+$/.test(key) || key === "none") throw new Error("Invalid frame deletion list");
      blocked.add("/assets/frames/" + key.replaceAll("_", "-") + ".webp");
    }
  }
  if (deleted.has("doomsday_2026")) assets.push("/css/seasonal-themes.css");
  for (const file of assets) {
    const original = fs.readFileSync(path.join(publicDir, file), "utf8");
    const result = file.endsWith(".css") ? pruneStyles(original, deleted, deletedFrames) : pruneScript(original, deleted, deletedFrames);
    if (result !== original) files.set(file, result);
  }
  for (const key of deleted) {
    const slug = key.replaceAll("_", "-");
    const owned = looseAssets[key] || [slug];
    for (const item of owned) blocked.add("/assets/themes/" + item);
    if (["winter_2027", "doomsday_2026"].includes(key)) blocked.add("/css/" + slug + ".css");
  }
  return { files, blocked };
}

module.exports = { buildThemeBundle, pruneScript, pruneStyles };
