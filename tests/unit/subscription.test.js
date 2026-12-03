const {
  applySubscriptionAppearance,
  buildSubscriptionAutoRenewPatch,
  buildSubscriptionRenewalPatch,
  getSubscriptionSnapshot,
  isPublicProfileVisible,
} = require("../../src/services/subscription");

const DAY_MS = 24 * 60 * 60 * 1000;

describe("subscription visibility", () => {
  test("active non-premium users remain publicly visible", () => {
    const visible = isPublicProfileVisible({
      status: "active",
      plan: "none",
    });
    expect(visible).toBe(true);
  });

  test("active premium user with active period is visible", () => {
    const visible = isPublicProfileVisible({
      status: "active",
      plan: "premium",
      subscriptionExpiresAt: new Date(Date.now() + 2 * DAY_MS),
    });
    expect(visible).toBe(true);
  });

  test("paid access ends immediately without hiding the public profile", () => {
    const now = new Date("2026-12-03T00:00:00Z");
    const user = { status: "active", plan: "premium", subscriptionExpiresAt: now };
    expect(getSubscriptionSnapshot(user, { now })).toMatchObject({ isActive: false, isExpired: true, autoRenewed: false });
    expect(isPublicProfileVisible(user)).toBe(true);
  });

  test("expired or cancelled profiles show the base appearance and keep their content", () => {
    const card = { theme: "marble", customColor: "#fff000", avatarFrame: "gold", emojiBackgroundPack: "stars", name: "UNQ" };
    const expired = { plan: "premium", subscriptionExpiresAt: "2000-01-01T00:00:00Z" };
    const cancelled = { plan: "none", subscriptionExpiresAt: "2099-01-01T00:00:00Z" };
    const active = { plan: "premium", subscriptionExpiresAt: "2099-01-01T00:00:00Z" };
    const base = { theme: "default_dark", customColor: null, avatarFrame: "none", emojiBackgroundPack: "none", name: "UNQ" };
    expect(applySubscriptionAppearance(expired, card)).toEqual(base);
    expect(applySubscriptionAppearance(cancelled, card)).toEqual(base);
    expect(applySubscriptionAppearance(active, card)).toBe(card);
  });

  test("auto-renew patch can recover previously downgraded premium users", () => {
    const patch = buildSubscriptionAutoRenewPatch(
      {
        plan: "none",
        subscriptionStartedAt: new Date(Date.now() - 40 * DAY_MS),
        subscriptionExpiresAt: new Date(Date.now() - 2 * DAY_MS),
      },
      { recoverPlan: true },
    );
    expect(patch).not.toBeNull();
    expect(patch.plan).toBe("premium");
    expect(patch.subscriptionExpiresAt instanceof Date).toBe(true);
    expect(patch.subscriptionExpiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  test("blocked user is hidden", () => {
    const visible = isPublicProfileVisible({
      status: "blocked",
      plan: "none",
    });
    expect(visible).toBe(false);
  });
});


test("monthly and annual purchases activate the paid duration", () => {
  const now = new Date("2026-10-19T00:00:00Z");
  const user = { plan: "none" };
  expect(buildSubscriptionRenewalPatch(user, { now, months: 1 }).subscriptionExpiresAt.getTime()).toBe(now.getTime() + 30 * DAY_MS);
  expect(buildSubscriptionRenewalPatch(user, { now, months: 12 }).subscriptionExpiresAt.getTime()).toBe(now.getTime() + 365 * DAY_MS);
  const expiresAt = new Date("2026-11-01T00:00:00Z");
  expect(buildSubscriptionRenewalPatch({ plan: "premium", subscriptionExpiresAt: expiresAt }, { now, months: 12 }).subscriptionExpiresAt.getTime()).toBe(expiresAt.getTime() + 365 * DAY_MS);
});
