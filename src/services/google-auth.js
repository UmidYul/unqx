const { createHash, randomBytes, timingSafeEqual } = require("node:crypto");
const { OAuth2Client } = require("google-auth-library");

const { env } = require("../config/env");

const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REQUEST_TIMEOUT_MS = 10_000;
const GOOGLE_OAUTH_TTL_MS = 10 * 60 * 1000;
const GOOGLE_ID_MAX_LENGTH = 64;
const EMAIL_MAX_LENGTH = 190;

// Shown on /login. Only the code travels in the URL, so the page never echoes query text.
const GOOGLE_AUTH_ERRORS = {
  unavailable: "Вход через Google сейчас недоступен. Войдите по логину и паролю.",
  cancelled: "Вы отменили вход через Google.",
  expired: "Время на вход через Google истекло. Попробуйте ещё раз.",
  failed: "Не удалось войти через Google. Попробуйте ещё раз.",
  email_unverified: "Google не подтвердил этот email. Войдите по логину и паролю.",
  account_exists: "Аккаунт с этим email уже есть. Войдите по логину и паролю.",
  disabled: "Аккаунт отключен. Обратитесь в поддержку.",
  deleted: "Аккаунт удалён. Нужна новая регистрация.",
  rate_limited: "Слишком много попыток. Попробуйте позже.",
};

/**
 * `reason` is safe to log. Error messages from Google and google-auth-library are not:
 * they quote the ID token and its claims.
 */
class GoogleAuthError extends Error {
  constructor(code, reason) {
    super(reason);
    this.name = "GoogleAuthError";
    this.code = code;
    this.reason = reason;
  }
}

function getGoogleAuthErrorMessage(code) {
  return typeof code === "string" && Object.hasOwn(GOOGLE_AUTH_ERRORS, code) ? GOOGLE_AUTH_ERRORS[code] : "";
}

function isGoogleAuthEnabled() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI);
}

function randomToken() {
  return randomBytes(32).toString("base64url");
}

/** `pending` goes into the session, `url` is where the browser goes next. */
function createGoogleAuthRequest(nextPath) {
  const pending = {
    state: randomToken(),
    nonce: randomToken(),
    codeVerifier: randomToken(),
    next: nextPath,
    expiresAt: Date.now() + GOOGLE_OAUTH_TTL_MS,
  };

  const url = new URL(GOOGLE_AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: "openid email profile",
    state: pending.state,
    nonce: pending.nonce,
    code_challenge: createHash("sha256").update(pending.codeVerifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();

  return { pending, url: url.toString() };
}

function isSameState(received, expected) {
  if (typeof received !== "string" || typeof expected !== "string" || !expected) {
    return false;
  }
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function exchangeGoogleCode({ code, codeVerifier }) {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      code_verifier: codeVerifier,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
    }),
    signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS),
  });
  const body = await response.json().catch(() => ({}));

  if (!response.ok || typeof body.id_token !== "string") {
    const oauthError = /^[a-z_]{1,40}$/.test(body.error) ? body.error : "unknown";
    throw new GoogleAuthError("failed", `token_exchange status=${response.status} error=${oauthError}`);
  }

  return body.id_token;
}

let verifier = null;

// One client per process, so Google's signing certificates stay cached between sign-ins.
function getVerifier() {
  verifier ||= new OAuth2Client({
    clientId: env.GOOGLE_CLIENT_ID,
    transporterOptions: { timeout: GOOGLE_REQUEST_TIMEOUT_MS },
  });
  return verifier;
}

/** Checks signature, aud, iss and exp (google-auth-library), then nonce and email_verified. */
async function verifyGoogleIdToken(idToken, nonce) {
  let claims;
  try {
    const ticket = await getVerifier().verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID });
    claims = ticket.getPayload();
  } catch {
    throw new GoogleAuthError("failed", "id_token_rejected");
  }

  if (!claims || claims.nonce !== nonce) {
    throw new GoogleAuthError("failed", "nonce_mismatch");
  }

  const googleId = String(claims.sub || "");
  const email = String(claims.email || "").trim().toLowerCase();
  if (!googleId || googleId.length > GOOGLE_ID_MAX_LENGTH || !email || email.length > EMAIL_MAX_LENGTH) {
    throw new GoogleAuthError("failed", "id_token_incomplete");
  }
  if (claims.email_verified !== true) {
    throw new GoogleAuthError("email_unverified", "email_unverified");
  }

  const givenName = String(claims.given_name || claims.name || "").trim();
  return {
    googleId,
    email,
    // Google is authoritative only for Gmail and Workspace addresses; for others
    // "verified" means the address was checked once and may have changed hands since.
    googleOwnsEmail: email.endsWith("@gmail.com") || Boolean(claims.hd),
    firstName: (givenName || email.split("@")[0]).slice(0, 120),
    lastName: String(claims.family_name || "").trim().slice(0, 120) || null,
  };
}

module.exports = {
  GoogleAuthError,
  createGoogleAuthRequest,
  exchangeGoogleCode,
  getGoogleAuthErrorMessage,
  isGoogleAuthEnabled,
  isSameState,
  verifyGoogleIdToken,
};
