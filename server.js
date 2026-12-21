const path = require("node:path");
const dotenv = require("dotenv");

const localEnvPath = path.join(__dirname, ".env");
const rootEnvPath = path.resolve(__dirname, "..", ".env");

dotenv.config({ path: localEnvPath, override: false, quiet: true });
dotenv.config({ path: rootEnvPath, override: false, quiet: true });

require("./scripts/ensure-prisma-client.cjs").ensurePrismaClient(__dirname);

const { createApp } = require("./src/app");
const { env } = require("./src/config/env");
const { prisma } = require("./src/db/prisma");
const { listDeletedThemeKeys } = require("./src/services/theme-configs");
const { listDeletedFrameKeys } = require("./src/services/visual-style-labels");
const { stopPendingExpiryJob } = require("./src/services/pending-expiry");

const app = createApp();

async function bootstrap() {
  try {
    await prisma.$connect();
    const [themes, frames] = await Promise.all([listDeletedThemeKeys(), listDeletedFrameKeys()]);
    await app.locals.themeAssets.retire(themes, frames);
  } catch (error) {
    console.error("[express-app] startup failed", error);
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[express-app] listening on http://127.0.0.1:${env.PORT}`);
    console.log(`[express-app] trust proxy=${String(env.TRUST_PROXY)}, session cookie secure=${String(env.SESSION_COOKIE_SECURE)}`);
  });
  let isShuttingDown = false;

  async function shutdown(signal) {
    if (isShuttingDown) {
      return;
    }

    isShuttingDown = true;
    console.log(`[express-app] received ${signal}, shutting down`);
    server.close(async () => {
      try {
        stopPendingExpiryJob();
        await prisma.$disconnect();
      } finally {
        process.exit(0);
      }
    });
  }

  process.once("SIGINT", () => {
    void shutdown("SIGINT");
  });
  process.once("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
}

void bootstrap();
