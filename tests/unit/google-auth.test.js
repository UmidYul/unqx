const path = require("node:path");
const { createHash, generateKeyPairSync, sign } = require("node:crypto");
const ejs = require("ejs");
const express = require("express");
const session = require("express-session");
const request = require("supertest");

process.env.ADMIN_PASSWORD_HASH ||= require("bcryptjs").hashSync("test-only-password", 4);
// Empty values, as copied from .env.example, must load fine and keep Google sign-in off.
process.env.GOOGLE_CLIENT_ID = "";
process.env.GOOGLE_CLIENT_SECRET = "";
process.env.GOOGLE_REDIRECT_URI = "";

let users = [];
const matches = (user, where) =>
  Object.entries(where).every(([key, value]) =>
    key === "AND" ? value.every((condition) => matches(user, condition)) : user[key] === value);
// The @id and @unique fields of the User model in prisma/schema.prisma.
const UNIQUE_USER_FIELDS = ["id", "telegramChatId", "email", "login", "googleId", "freeProfileCode", "refCode"];
// Like the real client: a unique field cannot be null at the top level of a unique filter.
function assertUniqueWhere(where) {
  const field = UNIQUE_USER_FIELDS.find((name) => where[name] === null);
  if (field) {
    throw Object.assign(new Error(`Argument \`${field}\` must not be null.`), { name: "PrismaClientValidationError" });
  }
}
const fakePrisma = {
  $transaction: (fn) => fn(fakePrisma),
  user: {
    findUnique: async ({ where }) => {
      assertUniqueWhere(where);
      return users.find((user) => matches(user, where)) || null;
    },
    findFirst: async ({ where }) => users.find((user) => matches(user, where)) || null,
    create: async ({ data }) => {
      const user = { id: `id-${users.length + 1}`, ...data };
      users.push(user);
      return user;
    },
    update: async ({ where, data }) => {
      assertUniqueWhere(where);
      const user = users.find((item) => matches(item, where));
      if (!user) throw Object.assign(new Error("Record not found"), { code: "P2025" });
      return Object.assign(user, data);
    },
  },
};
const prismaPath = require.resolve("../../src/db/prisma");
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: { prisma: fakePrisma } };

// Replaced before the router loads, because it takes these functions at require time.
const publicHandle = require("../../src/services/public-handle");
publicHandle.ensureFreeProfileForUser = vi.fn(async () => {});
const email = require("../../src/services/email");
email.sendWelcomeEmail = vi.fn(async () => {});
const telegram = require("../../src/services/telegram");
telegram.sendNewAccountToAdmin = vi.fn(async () => {});
const referrals = require("../../src/services/referrals");
referrals.linkReferralOnRegistration = vi.fn(async () => {});

const keys = generateKeyPairSync("rsa", {
  modulusLength: 3072,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const { OAuth2Client } = require("google-auth-library");
OAuth2Client.prototype.getFederatedSignonCertsAsync = async () => ({ certs: { test: keys.publicKey }, format: "PEM" });

const { env } = require("../../src/config/env");
const { googleAuthRouter } = require("../../src/routes/pages/google-auth");

const CLIENT_ID = "test-client-id.apps.googleusercontent.com";
const CLIENT_SECRET = "test-client-secret";
const REDIRECT_URI = "https://unqx.uz/auth/google/callback";

function enableGoogle() {
  Object.assign(env, {
    GOOGLE_CLIENT_ID: CLIENT_ID,
    GOOGLE_CLIENT_SECRET: CLIENT_SECRET,
    GOOGLE_REDIRECT_URI: REDIRECT_URI,
  });
}

let ipCounter = 0;
function createAgent() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(session({ secret: "test-session-secret", resave: false, saveUninitialized: false }));
  app.use(googleAuthRouter);
  app.get("/whoami", (req, res) => res.json(req.session.user || null));
  app.get("/become", (req, res) => {
    req.session.user = { userId: "someone" };
    res.end();
  });

  // A separate address per test keeps the rate limiter out of the way.
  ipCounter += 1;
  const agent = request.agent(app);
  agent.set("x-forwarded-for", `10.0.0.${ipCounter}`);
  return agent;
}

function signIdToken(claims, privateKey = keys.privateKey) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg: "RS256", kid: "test", typ: "JWT" })}.${encode({
    iss: "https://accounts.google.com",
    aud: CLIENT_ID,
    iat: now,
    exp: now + 3600,
    sub: "1234567890",
    email: "Person@Gmail.com",
    email_verified: true,
    given_name: "Aziz",
    family_name: "Karimov",
    ...claims,
  })}`;
  return `${body}.${sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")}`;
}

async function startSignIn(agent, query = "") {
  const response = await agent.get(`/auth/google${query}`);
  return new URL(response.headers.location);
}

/** Runs both steps, with Google's token endpoint answering with an ID token built from `claims`. */
async function signIn(agent, { claims = {}, privateKey, query = "" } = {}) {
  const authorize = await startSignIn(agent, query);
  const idToken = signIdToken({ nonce: authorize.searchParams.get("nonce"), ...claims }, privateKey);
  const tokenEndpoint = vi.fn(async () => Response.json({ id_token: idToken, access_token: "test-access" }));
  vi.stubGlobal("fetch", tokenEndpoint);
  const response = await agent.get(`/auth/google/callback?code=test-code&state=${authorize.searchParams.get("state")}`);
  return { response, authorize, idToken, tokenEndpoint };
}

function account(overrides = {}) {
  const user = {
    id: "existing",
    googleId: null,
    email: "person@gmail.com",
    emailVerified: true,
    firstName: "Old",
    login: "old_login",
    status: "active",
    ...overrides,
  };
  users.push(user);
  return user;
}

beforeEach(() => {
  users = [];
  enableGoogle();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("without configuration", () => {
  test.each(["/auth/google", "/auth/google/callback?code=x&state=y"])("%s goes to /login with an error", async (url) => {
    Object.assign(env, { GOOGLE_CLIENT_ID: undefined });
    const response = await createAgent().get(url);

    expect(response.headers.location).toBe("/login?google_error=unavailable");
  });

  test("hides the button", () => {
    const file = path.join(process.cwd(), "src", "views", "partials", "social-auth-buttons.ejs");
    const render = (locals) => new Promise((resolve, reject) => {
      ejs.renderFile(file, { cspNonce: "n", ...locals }, (error, html) => (error ? reject(error) : resolve(html)));
    });

    return Promise.all([render({}), render({ googleAuthEnabled: false }), render({ googleAuthEnabled: true, next: "/market?a=1" })])
      .then(([missing, disabled, enabled]) => {
        expect(missing.trim()).toBe("");
        expect(disabled.trim()).toBe("");
        expect(enabled).toContain('href="/auth/google?next=%2Fmarket%3Fa%3D1"');
      });
  });
});

describe("GET /auth/google", () => {
  test("redirects to Google with state, nonce and PKCE", async () => {
    const url = await startSignIn(createAgent());

    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe(REDIRECT_URI);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    for (const key of ["state", "nonce", "code_challenge"]) {
      expect(url.searchParams.get(key)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
    expect(url.toString()).not.toContain(CLIENT_SECRET);
  });

  test("sends a signed-in user to /profile", async () => {
    const agent = createAgent();
    await agent.get("/become");

    expect((await agent.get("/auth/google")).headers.location).toBe("/profile");
  });
});

describe("GET /auth/google/callback", () => {
  test("creates an account and signs it in", async () => {
    const agent = createAgent();
    const { response, authorize, tokenEndpoint } = await signIn(agent, { query: "?next=%2Fmarket" });

    expect(response.headers.location).toBe("/market");
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({
      googleId: "1234567890",
      email: "person@gmail.com",
      emailVerified: true,
      firstName: "Aziz",
      lastName: "Karimov",
      status: "active",
    });
    expect(users[0].login).toMatch(/^user_[0-9a-f]{10}$/);
    expect(users[0].passwordHash).toBeUndefined();
    expect(publicHandle.ensureFreeProfileForUser).toHaveBeenCalledOnce();
    expect((await agent.get("/whoami")).body.userId).toBe(users[0].id);

    const [tokenUrl, init] = tokenEndpoint.mock.calls[0];
    expect(tokenUrl).toBe("https://oauth2.googleapis.com/token");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(createHash("sha256").update(init.body.get("code_verifier")).digest("base64url"))
      .toBe(authorize.searchParams.get("code_challenge"));
  });

  test("signs in a linked account even after its email changed", async () => {
    account({ googleId: "1234567890", email: "new@example.com" });
    const agent = createAgent();
    await signIn(agent);

    expect(users).toHaveLength(1);
    expect((await agent.get("/whoami")).body.userId).toBe("existing");
  });

  test("links an account whose email is verified on both sides", async () => {
    const existing = account();
    const { response } = await signIn(createAgent());

    expect(response.headers.location).toBe("/profile");
    expect(existing.googleId).toBe("1234567890");
    expect(users).toHaveLength(1);
  });

  test.each([
    ["an account with an unverified email", { emailVerified: false }, {}],
    ["an account linked to another Google identity", { googleId: "other" }, {}],
    ["a non-Google mailbox", { email: "person@example.com" }, { email: "person@example.com" }],
  ])("refuses to link %s", async (_name, overrides, claims) => {
    const existing = account(overrides);
    const before = { ...existing };
    const agent = createAgent();
    const { response } = await signIn(agent, { claims });

    expect(response.headers.location).toBe("/login?google_error=account_exists");
    expect(existing).toEqual(before);
    expect(users).toHaveLength(1);
    expect((await agent.get("/whoami")).body).toBeNull();
  });

  test.each([
    ["blocked", { status: "blocked" }, "/login?google_error=disabled"],
    ["recently deactivated", { status: "deactivated", deactivatedAt: new Date() }, "/reactivate-account?email=person%40gmail.com"],
    ["long deactivated", { status: "deactivated", deactivatedAt: new Date("2000-01-01") }, "/login?google_error=deleted"],
  ])("does not sign in or link a %s account", async (_name, overrides, location) => {
    const existing = account(overrides);
    const agent = createAgent();
    const { response } = await signIn(agent);

    expect(response.headers.location).toBe(location);
    expect(existing.googleId).toBeNull();
    expect((await agent.get("/whoami")).body).toBeNull();
  });

  const otherKey = generateKeyPairSync("rsa", { modulusLength: 3072 }).privateKey;
  test.each([
    ["a foreign signature", {}, otherKey],
    ["another audience", { aud: "someone-else" }],
    ["another issuer", { iss: "https://evil.example" }],
    ["an expired token", { iat: 1_000_000, exp: 1_003_600 }],
    ["another nonce", { nonce: "not-ours" }],
  ])("rejects %s without logging the token", async (_name, claims, privateKey) => {
    const agent = createAgent();
    const { response, idToken } = await signIn(agent, { claims, privateKey });

    expect(response.headers.location).toBe("/login?google_error=failed");
    expect(users).toHaveLength(0);
    const logged = JSON.stringify(console.error.mock.calls);
    expect(logged).not.toContain(idToken.split(".")[1]);
    expect(logged.toLowerCase()).not.toContain("person@gmail.com");
    expect(logged).not.toContain(CLIENT_SECRET);
  });

  test("rejects an unverified Google email", async () => {
    const { response } = await signIn(createAgent(), { claims: { email_verified: false } });

    expect(response.headers.location).toBe("/login?google_error=email_unverified");
    expect(users).toHaveLength(0);
  });

  test("cannot be replayed", async () => {
    const agent = createAgent();
    const { authorize } = await signIn(agent);
    await agent.get("/become");
    const signedOut = createAgent();
    const replay = await signedOut.get(`/auth/google/callback?code=test-code&state=${authorize.searchParams.get("state")}`);

    expect(replay.headers.location).toBe("/login?google_error=expired");
  });

  test("consumes the request on a wrong state", async () => {
    const agent = createAgent();
    const authorize = await startSignIn(agent);
    const wrong = await agent.get("/auth/google/callback?code=test-code&state=wrong");
    const retry = await agent.get(`/auth/google/callback?code=test-code&state=${authorize.searchParams.get("state")}`);

    expect(wrong.headers.location).toBe("/login?google_error=failed");
    expect(retry.headers.location).toBe("/login?google_error=expired");
  });

  test("expires after 10 minutes", async () => {
    const agent = createAgent();
    const authorize = await startSignIn(agent);
    const later = Date.now() + 10 * 60 * 1000 + 1;
    vi.spyOn(Date, "now").mockReturnValue(later);
    const response = await agent.get(`/auth/google/callback?code=test-code&state=${authorize.searchParams.get("state")}`);

    expect(response.headers.location).toBe("/login?google_error=expired");
  });

  test("reports a cancelled consent screen", async () => {
    const agent = createAgent();
    const authorize = await startSignIn(agent);
    const response = await agent.get(`/auth/google/callback?error=access_denied&state=${authorize.searchParams.get("state")}`);

    expect(response.headers.location).toBe("/login?google_error=cancelled");
  });

  test.each([
    ["an error from the token endpoint", async () => Response.json({ error: "invalid_grant" }, { status: 400 })],
    ["a token endpoint that does not answer", async () => { throw new DOMException("timed out", "TimeoutError"); }],
  ])("survives %s", async (_name, fetchImplementation) => {
    const agent = createAgent();
    const authorize = await startSignIn(agent);
    vi.stubGlobal("fetch", vi.fn(fetchImplementation));
    const response = await agent.get(`/auth/google/callback?code=test-code&state=${authorize.searchParams.get("state")}`);

    expect(response.headers.location).toBe("/login?google_error=failed");
    expect(JSON.stringify(console.error.mock.calls)).not.toContain(CLIENT_SECRET);
  });
});
