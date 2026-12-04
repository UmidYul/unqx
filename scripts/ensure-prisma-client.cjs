const { readFileSync } = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

function clientSchemaMatches(appDir) {
  try {
    const source = readFileSync(path.join(appDir, "prisma", "schema.prisma"), "utf8");
    const installed = require.resolve(".prisma/client/schema.prisma", {
      paths: [path.dirname(require.resolve("@prisma/client/package.json", { paths: [appDir] }))],
    });
    // Prisma formats its copy of the schema. Compare the schema without layout whitespace.
    return source.replace(/\s+/g, "") === readFileSync(installed, "utf8").replace(/\s+/g, "");
  } catch {
    return false;
  }
}

function ensurePrismaClient(appDir) {
  if (clientSchemaMatches(appDir)) return;
  console.info("[startup] refreshing Prisma client for the deployed schema");
  const result = spawnSync(process.execPath, [path.join(appDir, "scripts", "prisma-generate.cjs")], {
    cwd: appDir,
    stdio: "inherit",
    timeout: 40_000,
  });
  if (result.status !== 0 || !clientSchemaMatches(appDir)) {
    console.error("[startup] Prisma client generation did not finish", { code: result.error?.code ?? result.status });
  }
}

module.exports = { ensurePrismaClient };
