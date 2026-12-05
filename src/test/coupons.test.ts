import { describe, expect, it } from "vitest";
import {
  buildCampaignCouponPayload,
  formatCouponBenefit,
  fromCampaignCouponRow,
  validateAndCalculateCoupon,
  type CouponRecord,
} from "@/lib/coupons";
import { matchCampaignWithContext } from "@/lib/campaigns";

const baseCoupon: CouponRecord = {
  id: "c-1",
  code: "SHIV10",
  title: "Shravan Special",
  discount_type: "percentage",
  discount_value: 10,
  max_discount_amount: 500,
  min_order_amount: 1000,
  applies_to: "all",
  usage_limit: 50,
  used_count: 2,
  valid_from: "2026-01-01T00:00:00.000Z",
  valid_until: "2027-01-01T00:00:00.000Z",
  is_active: true,
};

describe("coupon engine", () => {
  it("calculates percentage discount with max cap", () => {
    const res = validateAndCalculateCoupon(baseCoupon, 10000, "puja", new Date("2026-12-05T10:00:00.000Z"));
    expect(res.valid).toBe(true);
    expect(res.discountAmount).toBe(500); // 10% of 10000 capped at 500
    expect(res.finalAmount).toBe(9500);
  });

  it("calculates flat fixed discount and enforces ₹1 minimum payable floor", () => {
    const fixedCoupon: CouponRecord = {
      ...baseCoupon,
      code: "FLAT600",
      discount_type: "fixed",
      discount_value: 600,
      max_discount_amount: null,
      min_order_amount: 100,
    };

    const res = validateAndCalculateCoupon(fixedCoupon, 500, "puja", new Date("2026-12-05T10:00:00.000Z"));
    expect(res.valid).toBe(true);
    expect(res.discountAmount).toBe(499);
    expect(res.finalAmount).toBe(1);
  });

  it("rejects expired, min-order-violating, limit-reached, and wrong-scope coupons", () => {
    const expired = validateAndCalculateCoupon(
      { ...baseCoupon, valid_until: "2026-06-01T00:00:00.000Z" },
      2000,
      "puja",
      new Date("2026-12-05T10:00:00.000Z")
    );
    expect(expired.valid).toBe(false);
    expect(expired.error).toMatch(/expired/i);

    const lowAmount = validateAndCalculateCoupon(baseCoupon, 500, "puja", new Date("2026-12-05T10:00:00.000Z"));
    expect(lowAmount.valid).toBe(false);
    expect(lowAmount.error).toMatch(/minimum/i);

    const limitReached = validateAndCalculateCoupon(
      { ...baseCoupon, used_count: 50 },
      2000,
      "puja",
      new Date("2026-12-05T10:00:00.000Z")
    );
    expect(limitReached.valid).toBe(false);
    expect(limitReached.error).toMatch(/limit/i);

    const wrongScope = validateAndCalculateCoupon(
      { ...baseCoupon, applies_to: "donation" },
      2000,
      "puja",
      new Date("2026-12-05T10:00:00.000Z")
    );
    expect(wrongScope.valid).toBe(false);
    expect(wrongScope.error).toMatch(/donations/i);
  });

  it("formats coupon benefits cleanly", () => {
    expect(formatCouponBenefit(baseCoupon)).toBe("10% OFF (up to ₹500)");
    expect(formatCouponBenefit({ discount_type: "fixed", discount_value: 251, max_discount_amount: null })).toBe("₹251 OFF");
  });

  it("serializes & hydrates coupons in campaigns fallback store without leaking into campaign slots", () => {
    const payload = buildCampaignCouponPayload(
      {
        code: " shiv 20 ",
        title: "Festival Offer",
        description: "20% off",
        discount_type: "percentage",
        discount_value: 20,
        max_discount_amount: 1000,
        min_order_amount: 1000,
        applies_to: "puja",
        usage_limit: 25,
        valid_from: null,
        valid_until: null,
        is_active: true,
      },
      { created_by: "admin-1", used_count: 3 }
    );

    const hydrated = fromCampaignCouponRow({ id: "camp-coupon-1", ...payload });
    expect(hydrated.code).toBe("SHIV20");
    expect(hydrated.discount_type).toBe("percentage");
    expect(hydrated.discount_value).toBe(20);
    expect(hydrated.used_count).toBe(3);
    expect(hydrated.storage_source).toBe("campaigns");

    const calc = validateAndCalculateCoupon(hydrated, 5000, "puja");
    expect(calc.valid).toBe(true);
    expect(calc.discountAmount).toBe(1000);
    expect(calc.finalAmount).toBe(4000);

    // Must never appear in public campaign banner slots
    expect(
      matchCampaignWithContext(
        { id: "camp-coupon-1", ...payload } as any,
        { path: "/", pageType: "home", location: "homepage.top", isLoggedIn: false, device: "desktop" }
      )
    ).toBe(false);
  });
});
