const {
  parsePromoTargets, promoMatchesSlug, evaluatePromoEligibility, checkPromoReservation, applyPromoToPrice,
} = require("../../src/services/promo-codes");
const { buildManualTelegramPaymentUrl } = require("../../src/services/payment-flow");

const promo = {
  code: "TEST", status: "active", slugTargets: ["LNZ", "ABC123"],
  discountType: "discount_percent", discountValue: 100, perUserCap: 1, budgetAmount: 200000,
};
const db = {
  $queryRaw: async () => [promo],
  slugRequest: {
    aggregate: async () => ({ _sum: { promoDiscountApplied: 40000 } }),
    count: async ({ where }) => where.userId === "redeemed" ? 1 : 0,
  },
};

describe("series and exact UNQ codes", () => {
  it("normalizes entries and rejects malformed restrictions instead of broadening them", () => {
    expect(parsePromoTargets("lnz, ABC123; LNZ")).toEqual(["LNZ", "ABC123"]);
    expect(parsePromoTargets(["abc123", "LNZ"])).toEqual(["ABC123", "LNZ"]);
    for (const invalid of ["LNZ, *", "LNZ12", "LN", "123", "ЛНЗ", null, [{}]]) {
      expect(parsePromoTargets(invalid)).toBeNull();
    }
    expect(parsePromoTargets("")).toEqual([]);
    expect(promoMatchesSlug({}, "ZZZ000")).toBe(true);
    expect(promoMatchesSlug({ slugTargets: [] }, "ZZZ999")).toBe(true);
  });

  it("requires a complete matching number and removes its full price", async () => {
    for (const slug of ["LNZ000", "lnz999", "ABC123"]) {
      const result = await evaluatePromoEligibility({ promo, slug, db, userId: "new" });
      expect(result.allowed).toBe(true);
      expect(applyPromoToPrice({ basePrice: 123457, promo })).toEqual({ finalPrice: 0, discountApplied: 123457 });
    }
    for (const slug of ["LNZ", "ABC124", "ZZZ123", "LNZ1234", ""]) {
      await expect(evaluatePromoEligibility({ promo, slug, db })).resolves.toMatchObject({
        allowed: false, reason: "promo_slug_mismatch",
      });
    }
  });

  it("rechecks scope, usage and the entire discount against the remaining budget inside the transaction", async () => {
    const reserve = extra => checkPromoReservation(db, { promo, slug: "LNZ123", userId: "new", amount: 160000, ...extra });
    expect(await reserve()).toBe("");
    expect(await reserve({ slug: "ABC001" })).toBe("promo_slug_mismatch");
    expect(await reserve({ amount: 160001 })).toBe("promo_budget_exhausted");
    expect(await reserve({ userId: "redeemed" })).toBe("per_user_cap_reached");
    expect(await reserve({ firstApprovedOrderExists: true })).toBe("promo_first_order_only");
    expect(await reserve({ promo: { ...promo, discountValue: 5 } })).toBe("promo_not_active");
  });

  it("never requests a transfer for a free number or bills a subscription in the payment link", () => {
    const order = { orderId: "order", slug: "LNZ000", planPrice: 0, requestedPlan: "none" };
    expect(buildManualTelegramPaymentUrl({ ...order, slugPrice: 0 })).toBe("");
    const url = buildManualTelegramPaymentUrl({ ...order, slugPrice: 100000 });
    expect(new URL(url).searchParams.get("text")).not.toMatch(/тариф|подписка|premium/i);
  });
});
