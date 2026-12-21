const { createHmac } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");

process.env.ADMIN_PASSWORD_HASH ||= require("bcryptjs").hashSync("test-only-password", 4);

const envPath = require.resolve("../../src/config/env");
const privateSecret = "unit-test-private-session-secret";
const refusal = "SESSION_SECRET is missing or is a placeholder";

const example = dotenv.parse(fs.readFileSync(path.join(__dirname, "../../.env.example")));
const placeholderSecrets = [
  "change-me-dev-secret",
  example.SESSION_SECRET,
  example.NEXTAUTH_SECRET,
  "change-me-better",
];

// A separate process with dotenv switched off, so a developer's local .env cannot change the result.
function loadEnv(variables) {
  const childEnv = { ...process.env };
  delete childEnv.SESSION_SECRET;
  delete childEnv.NEXTAUTH_SECRET;
  const script = `
    require("dotenv").config = () => ({});
    process.stdout.write(require(${JSON.stringify(envPath)}).env.SESSION_SECRET);
  `;
  return spawnSync(process.execPath, ["-e", script], {
    cwd: path.dirname(envPath),
    env: { ...childEnv, ...variables },
    encoding: "utf8",
  });
}

describe("session secret hardening", () => {
  test("production refuses to start without a secret", () => {
    const result = loadEnv({ NODE_ENV: "production" });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(refusal);
  });

  test.each(placeholderSecrets)("production refuses the placeholder %s", (placeholderSecret) => {
    for (const name of ["SESSION_SECRET", "NEXTAUTH_SECRET"]) {
      const result = loadEnv({ NODE_ENV: "production", [name]: placeholderSecret });

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(refusal);
    }
  });

  test("production checks the value that would actually be used", () => {
    const result = loadEnv({
      NODE_ENV: "production",
      SESSION_SECRET: example.SESSION_SECRET,
      NEXTAUTH_SECRET: privateSecret,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(refusal);
  });

  test.each(["SESSION_SECRET", "NEXTAUTH_SECRET"])("production keeps a private %s unchanged", (name) => {
    const result = loadEnv({ NODE_ENV: "production", [name]: privateSecret });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(privateSecret);
  });

  test.each(["development", "test"])("%s still starts without a secret", (nodeEnv) => {
    const result = loadEnv({ NODE_ENV: nodeEnv });

    expect(result.status).toBe(0);
    expect(result.stdout).toBe("change-me-dev-secret");
  });

  test("token services sign with env.SESSION_SECRET", () => {
    const { env } = require("../../src/config/env");
    const { createUserAccessToken } = require("../../src/services/user-access-token");
    const { createPrivateAccessToken } = require("../../src/services/private-access");
    const tokens = [
      createUserAccessToken({ userId: "user-1" }).token,
      createPrivateAccessToken({ slug: "ABC123", ownerId: "user-1" }),
    ];

    for (const token of tokens) {
      const [payload, signature] = token.split(".");
      expect(signature).toBe(createHmac("sha256", env.SESSION_SECRET).update(payload).digest("base64url"));
    }
  });
});
