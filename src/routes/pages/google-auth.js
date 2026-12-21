const { randomBytes } = require("node:crypto");
const express = require("express");

const { prisma } = require("../../db/prisma");
const { getUserSession, loginUserSession } = require("../../middleware/auth");
const { authGoogleRateLimit } = require("../../middleware/rate-limit");
const {
  USER_AUTH_SELECT,
  generateUniqueRefCode,
  resolveReactivationDeadline,
  setOwnerSlugsCookie,
  userToSessionPayload,
} = require("../api/auth");
const { sendWelcomeEmail } = require("../../services/email");
const {
  GoogleAuthError,
  createGoogleAuthRequest,
  exchangeGoogleCode,
  isGoogleAuthEnabled,
  isSameState,
  verifyGoogleIdToken,
} = require("../../services/google-auth");
const { ensureFreeProfileForUser } = require("../../services/public-handle");
const { linkReferralOnRegistration } = require("../../services/referrals");
const { sendNewAccountToAdmin } = require("../../services/telegram");
const { normalizeSafeNextPath } = require("../../utils/safe-next-path");
const { logUserActivity } = require("../../utils/user-activity");

const router = express.Router();

function redirectWithError(res, code) {
  res.redirect(`/login?google_error=${code}`);
}

// Nothing here may reach the shared error handler: it stores the request URL, which carries the code.
function handleFailure(res, stage, error) {
  console.error("[google-auth] sign-in failed", {
    stage,
    name: error?.name || "Error",
    code: error?.code || "",
    reason: error instanceof GoogleAuthError ? error.reason : "",
  });
  redirectWithError(res, error instanceof GoogleAuthError ? error.code : "failed");
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

/** Where to send an account that must not be signed in, or "" for an active one. */
function resolveBlockedRedirect(user) {
  if (user.status === "active") {
    return "";
  }
  if (user.status === "blocked") {
    return "/login?google_error=disabled";
  }
  if (user.status === "deactivated" && user.email && resolveReactivationDeadline(user).getTime() > Date.now()) {
    return `/reactivate-account?email=${encodeURIComponent(user.email)}`;
  }
  return "/login?google_error=deleted";
}

async function createGoogleUser(profile, refCode) {
  const data = {
    googleId: profile.googleId,
    email: profile.email,
    emailVerified: true,
    firstName: profile.firstName,
    lastName: profile.lastName,
    // A public handle: deliberately not derived from the email address.
    login: `user_${randomBytes(5).toString("hex")}`,
    plan: "none",
    profileType: "person",
    status: "active",
    refCode: await generateUniqueRefCode(),
  };
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({ data, select: USER_AUTH_SELECT });
    await ensureFreeProfileForUser({ tx, user: created, createProfileCard: true });
    return tx.user.findUnique({ where: { id: created.id }, select: USER_AUTH_SELECT });
  });

  // The account exists from here on: none of the follow-ups may fail the sign-in.
  if (refCode) {
    await linkReferralOnRegistration({ referredUserId: user.id, refCode })
      .catch((error) => console.error("[google-auth] failed to link referral", error?.message || error));
  }
  sendNewAccountToAdmin({
    firstName: user.firstName,
    login: user.login,
    email: user.email,
    city: user.city,
    profileType: user.profileType,
    freeProfileCode: user.freeProfileCode,
  }).catch((error) => console.error("[telegram] failed to notify admin about new account:", error?.message || error));
  sendWelcomeEmail({ email: user.email, firstName: user.firstName })
    .catch((error) => console.error("[google-auth] failed to send welcome email", error?.message || error));

  return user;
}

/** Finds the account for this Google identity, linking or creating one when that is safe. */
async function resolveGoogleUser(profile, refCode) {
  const linked = await prisma.user.findUnique({
    where: { googleId: profile.googleId },
    select: USER_AUTH_SELECT,
  });
  if (linked) {
    return linked;
  }

  const existing = await prisma.user.findFirst({
    where: { email: profile.email },
    select: { ...USER_AUTH_SELECT, googleId: true },
  });
  if (!existing) {
    return createGoogleUser(profile, refCode);
  }
  if (existing.status !== "active") {
    return existing;
  }
  // Registration does not require proof of the email, so an unverified account may have been
  // opened by someone else. Linking it would let them keep their password to the owner's account.
  if (existing.googleId || !existing.emailVerified || !profile.googleOwnsEmail) {
    throw new GoogleAuthError("account_exists", "email_taken_not_linkable");
  }
  return prisma.user.update({
    // Inside AND: Prisma rejects null for a unique field at the top level of a unique filter.
    where: { id: existing.id, emailVerified: true, AND: [{ googleId: null }] },
    data: { googleId: profile.googleId },
    select: USER_AUTH_SELECT,
  });
}

router.get("/auth/google", authGoogleRateLimit, async (req, res) => {
  try {
    if (getUserSession(req)?.userId) {
      res.redirect("/profile");
      return;
    }
    if (!isGoogleAuthEnabled()) {
      redirectWithError(res, "unavailable");
      return;
    }

    const { pending, url } = createGoogleAuthRequest(normalizeSafeNextPath(req.query.next));
    req.session.googleOAuth = pending;
    // The session must be stored before the browser can come back with the state.
    await saveSession(req);
    res.redirect(url);
  } catch (error) {
    handleFailure(res, "start", error);
  }
});

router.get("/auth/google/callback", authGoogleRateLimit, async (req, res) => {
  let stage = "state";
  try {
    const pending = req.session?.googleOAuth;
    if (pending) {
      // Single use: gone before anything else can happen with it.
      delete req.session.googleOAuth;
      await saveSession(req);
    }
    if (getUserSession(req)?.userId) {
      res.redirect("/profile");
      return;
    }
    if (!isGoogleAuthEnabled()) {
      redirectWithError(res, "unavailable");
      return;
    }
    if (!pending || !(pending.expiresAt > Date.now())) {
      throw new GoogleAuthError("expired", "no_pending_request");
    }
    if (!isSameState(req.query.state, pending.state)) {
      throw new GoogleAuthError("failed", "state_mismatch");
    }
    if (req.query.error) {
      redirectWithError(res, req.query.error === "access_denied" ? "cancelled" : "failed");
      return;
    }
    if (typeof req.query.code !== "string" || !req.query.code) {
      throw new GoogleAuthError("failed", "no_code");
    }

    stage = "token";
    const idToken = await exchangeGoogleCode({ code: req.query.code, codeVerifier: pending.codeVerifier });
    const profile = await verifyGoogleIdToken(idToken, pending.nonce);

    stage = "account";
    const user = await resolveGoogleUser(profile, req.session.pendingRefCode);
    const blockedRedirect = resolveBlockedRedirect(user);
    if (blockedRedirect) {
      res.redirect(blockedRedirect);
      return;
    }

    stage = "session";
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await loginUserSession(req, userToSessionPayload(user), { rememberMe: true });
    await setOwnerSlugsCookie(req, res, user.id);
    void logUserActivity({ userId: user.id, userLogin: user.login, action: "login", detail: "google", req });
    res.redirect(normalizeSafeNextPath(pending.next));
  } catch (error) {
    handleFailure(res, stage, error);
  }
});

module.exports = { googleAuthRouter: router };
