const path = require("node:path");
const { Worker, parentPort, workerData, isMainThread } = require("node:worker_threads");

if (!isMainThread && workerData?.compileThemeAssets) {
  const { buildThemeBundle } = require("./theme-bundle");
  parentPort.postMessage(buildThemeBundle(workerData.publicDir, workerData.deleted, workerData.deletedFrames));
}

// Run the parsers outside the request loop, once per change. The web process
// never writes to a Git checkout, and the original assets aren't served as a fallback.
function compile(publicDir, deleted, deletedFrames) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(__filename, { workerData: { compileThemeAssets: true, publicDir, deleted, deletedFrames } });
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", (code) => { if (code) reject(new Error("Theme compiler exited with " + code)); });
  });
}

function createThemeAssets(publicDir) {
  const { findStaticThemePreset, findStaticFramePreset } = require("./profile-editor-presets");
  const { isSeasonalTheme } = require("./seasonal-themes");
  const { createHash } = require("node:crypto");
  const deleted = new Set();
  const deletedFrames = new Set();
  const retiredCount = () => deleted.size + deletedFrames.size;
  let compiledCount = 0;
  let files = new Map();
  let blocked = new Set();
  let version = "";
  let pending;

  async function retire(keys, frameKeys = []) {
    for (const key of keys) {
      if (key !== "default_dark" && (findStaticThemePreset(key) || isSeasonalTheme(key))) deleted.add(key);
    }
    for (const key of frameKeys) {
      if (key !== "none" && findStaticFramePreset(key)) deletedFrames.add(key);
    }
    if (retiredCount() === compiledCount) return;
    if (pending) return pending;
    pending = (async () => {
      // A second deletion may commit while the worker is busy.
      while (compiledCount < retiredCount()) {
        const count = retiredCount();
        const bundle = await compile(publicDir, deleted, deletedFrames);
        files = new Map();
        const hash = createHash("sha256");
        for (const [file, body] of bundle.files) {
          const tag = createHash("sha256").update(body).digest("hex");
          files.set(file, { body: Buffer.from(body), tag: '"' + tag + '"' });
          hash.update(tag);
        }
        blocked = bundle.blocked;
        version = "-" + hash.digest("hex").slice(0, 12);
        compiledCount = count;
      }
    })().finally(() => { pending = null; });
    return pending;
  }

  function serve(req, res, next) {
    if (!version || !["GET", "HEAD"].includes(req.method)) return next();
    let file;
    try {
      file = path.posix.normalize(decodeURIComponent(req.path)).toLowerCase();
    } catch {
      return next();
    }
    const folder = file.match(/^\/assets\/themes\/[^/]+/)?.[0];
    if (blocked.has(file) || blocked.has(folder)) return res.set("Cache-Control", "no-store").status(404).end();
    const asset = files.get(file);
    if (!asset) return next();
    const versioned = typeof req.query.v === "string" && req.query.v.endsWith(version);
    res.type(path.extname(file)).set("Cache-Control", versioned ? "public, max-age=604800" : "public, max-age=0, must-revalidate");
    return res.set("ETag", asset.tag).send(asset.body);
  }

  return { retire, serve, get version() { return version; } };
}

module.exports = { createThemeAssets };
