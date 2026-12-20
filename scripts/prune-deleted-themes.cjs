const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
const ejs = require("ejs");
const { buildThemeBundle, pruneScript } = require("../src/services/theme-bundle");

const root = path.resolve(__dirname, "..");

async function readDeletedKeys(connectionString) {
  if (!connectionString) throw new Error("Не задано подключение к базе UNQX.");
  const db = new Client({ connectionString, connectionTimeoutMillis: 5000, statement_timeout: 10000 });
  try {
    await db.connect();
    const { rows } = await db.query("SELECT theme_key FROM unqx_deleted_themes ORDER BY theme_key");
    return rows.map((row) => row.theme_key);
  } finally {
    await db.end();
  }
}

function planPruning(dir, keys) {
  const { findStaticThemePreset } = require("../src/services/profile-editor-presets");
  const { isSeasonalTheme } = require("../src/services/seasonal-themes");
  const deleted = new Set(keys.filter((key) => findStaticThemePreset(key) || isSeasonalTheme(key)));
  const { files, blocked } = buildThemeBundle(path.join(dir, "public"), deleted);
  const writes = new Map();
  const removals = [];
  for (const [file, body] of files) writes.set("public" + file, body);
  if (!deleted.size) return { deleted, writes, removals };

  // Edit only the declarations in the JS sections of the views. Never rewrite
  // migration history, enum values, uploaded files or assets shared by frames.
  for (const file of [
    "src/services/profile.js", "src/services/profile-editor-presets.js", "src/services/seasonal-themes.js",
    "src/views/public/card.ejs", "src/views/public/profile.ejs", "src/views/public/slug-private.ejs",
  ]) {
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    let output;
    if (file.endsWith(".ejs")) {
      const region = file.endsWith("/profile.ejs") ? /const featuredThemeKeys = \[[^\]]*\];/ : /^<%([\s\S]*?)%>/;
      if (!region.test(source)) throw new Error("Не найден каталог в " + file);
      output = source.replace(region, (match, block) => match.startsWith("<%")
        ? "<%" + pruneScript(block, deleted) + "%>" : pruneScript(match, deleted));
      if (deleted.has("doomsday_2026")) {
        output = output.replace(/\.\.\.\(page(?:Seasonal)?Theme === 'doomsday_2026' \? \['\/css\/doomsday-2026\.css'\] : \[\]\),?/g, "");
      }
      if (deleted.has("winter_2027")) {
        output = output.replace(/^ +\.\.\.\(winterSnow \? \['\/css\/winter-2027\.css'\] : \[\]\),\n/m, "");
      }
      ejs.compile(output, { filename: file });
    } else {
      output = pruneScript(source, deleted);
    }
    if (source !== output) writes.set(file, output);
  }

  for (const url of blocked) {
    const relative = "public" + url;
    const target = path.join(dir, relative);
    if (!fs.existsSync(target)) continue;
    if (fs.realpathSync(target) !== target) throw new Error("Символическая ссылка в " + relative);
    // Only flat, theme-owned artwork directories. Never recursively delete a tree.
    if (fs.statSync(target).isDirectory()) {
      for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
        if (entry.isFile() && /(?:\.(webp|png|svg)|\bprompts?\.txt)$/.test(entry.name)) removals.push(relative + "/" + entry.name);
      }
    } else {
      removals.push(relative);
    }
  }
  for (const file of removals) {
    const url = file.slice("public".length);
    if ([...writes.values()].some((body) => body.includes(url))) throw new Error("Осталась ссылка на " + url);
  }
  return { deleted, writes, removals };
}

function applyPlan(dir, { writes, removals }) {
  for (const [file, body] of writes) {
    const target = path.join(dir, file);
    const tmp = target + ".prune-" + process.pid;
    fs.writeFileSync(tmp, body, { flag: "wx", mode: fs.statSync(target).mode });
    fs.renameSync(tmp, target);
  }
  const folders = new Set();
  for (const file of removals) {
    const target = path.join(dir, file);
    fs.unlinkSync(target);
    if (file.startsWith("public/assets/themes/") && file.split("/").length === 5) folders.add(path.dirname(target));
  }
  for (const folder of folders) if (!fs.readdirSync(folder).length) fs.rmdirSync(folder);
}

async function main() {
  require("dotenv").config({ path: path.join(root, ".env"), quiet: true });
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !["--apply", "--list"].includes(args[0]))) {
    throw new Error("npm run themes:prune [-- --list | -- --apply]");
  }
  const keys = await readDeletedKeys(process.env.DATABASE_URL || process.env.DIRECT_URL);
  if (args[0] === "--list") return console.log(JSON.stringify(keys));
  const plan = planPruning(fs.realpathSync(root), keys);
  console.log("Подтверждённые удаления", [...plan.deleted]);
  console.log("Файлов к обновлению", plan.writes.size, "к удалению", plan.removals.length);
  if (args[0] === "--apply") applyPlan(fs.realpathSync(root), plan);
  else console.log("Только проверка. Для записи укажи --apply.");
}

if (require.main === module) main().catch((error) => {
  console.error("[themes:prune]", error.message);
  process.exitCode = 1;
});

module.exports = { readDeletedKeys, planPruning, applyPlan };
