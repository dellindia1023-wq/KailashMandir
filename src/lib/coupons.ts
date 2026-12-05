import { supabase } from "@/integrations/supabase/client";

export type CouponDiscountType = "percentage" | "fixed";
export type CouponScope = "all" | "puja" | "donation";

export interface CouponRecord {
  id: string;
  code: string;
  title?: string | null;
  description?: string | null;
  discount_type: CouponDiscountType;
  discount_value: number;
  max_discount_amount?: number | null;
  min_order_amount?: number | null;
  applies_to: CouponScope;
  usage_limit?: number | null;
  used_count: number;
  valid_from?: string | null;
  valid_until?: string | null;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  storage_source?: "coupons" | "campaigns";
}

export interface AppliedCouponResult {
  valid: boolean;
  error?: string;
  couponId?: string;
  code: string;
  title?: string | null;
  discountType?: CouponDiscountType;
  discountValue?: number;
  discountAmount: number;
  finalAmount: number;
}

export function normalizeCouponCode(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function isMissingRelationError(error: any): boolean {
  if (!error) return false;
  const msg = `${error.code || ""} ${error.message || ""} ${error.details || ""}`.toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    error.code === "PGRST202" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
}

export function fromCampaignCouponRow(row: Record<string, any>): CouponRecord {
  const content = (row.content || {}) as Record<string, any>;
  const analytics = (row.analytics || {}) as Record<string, any>;
  return {
    id: row.id,
    code: normalizeCouponCode(String(content.coupon_code || row.name || "")),
    title: content.title ?? null,
    description: row.description ?? content.description ?? null,
    discount_type: content.discount_type === "fixed" ? "fixed" : "percentage",
    discount_value: Number(content.discount_value ?? 0),
    max_discount_amount: content.max_discount_amount != null ? Number(content.max_discount_amount) : null,
    min_order_amount: content.min_order_amount != null ? Number(content.min_order_amount) : 0,
    applies_to: content.applies_to === "puja" || content.applies_to === "donation" ? content.applies_to : "all",
    usage_limit: content.usage_limit != null ? Number(content.usage_limit) : null,
    used_count: Number(analytics.conversions ?? content.used_count ?? 0),
    valid_from: row.start_date ?? null,
    valid_until: row.end_date ?? null,
    is_active: Boolean(row.is_active) && row.status !== "paused" && row.status !== "archived",
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
    storage_source: "campaigns",
  };
}

export function buildCampaignCouponPayload(
  input: {
    code: string;
    title: string | null;
    description: string | null;
    discount_type: CouponDiscountType;
    discount_value: number;
    max_discount_amount: number | null;
    min_order_amount: number;
    applies_to: CouponScope;
    usage_limit: number | null;
    valid_from: string | null;
    valid_until: string | null;
    is_active: boolean;
  },
  extra?: { created_by?: string | null; used_count?: number }
) {
  const cleanCode = normalizeCouponCode(input.code);
  return {
    name: cleanCode,
    slug: `coupon-${cleanCode.toLowerCase()}`,
    description: input.description,
    type: "coupon_code",
    status: input.is_active ? "running" : "paused",
    priority: 999,
    start_date: input.valid_from,
    end_date: input.valid_until,
    is_active: input.is_active,
    locations: [],
    targeting_rules: { coupon_store: true },
    content: {
      coupon_code: cleanCode,
      title: input.title,
      description: input.description,
      discount_type: input.discount_type,
      discount_value: input.discount_value,
      max_discount_amount: input.max_discount_amount,
      min_order_amount: input.min_order_amount,
      applies_to: input.applies_to,
      usage_limit: input.usage_limit,
    },
    ctas: [],
    ...(extra?.used_count !== undefined
      ? { analytics: { impressions: 0, clicks: 0, conversions: extra.used_count, donation_amount: 0, booking_count: 0 } }
      : {}),
    ...(extra?.created_by !== undefined ? { created_by: extra.created_by } : {}),
    updated_at: new Date().toISOString(),
  };
}

export function formatCouponBenefit(coupon: Pick<CouponRecord, "discount_type" | "discount_value" | "max_discount_amount">): string {
  if (coupon.discount_type === "percentage") {
    const cap = coupon.max_discount_amount && coupon.max_discount_amount > 0
      ? ` (up to ₹${Number(coupon.max_discount_amount).toLocaleString("en-IN")})`
      : "";
    return `${Number(coupon.discount_value)}% OFF${cap}`;
  }
  return `₹${Number(coupon.discount_value).toLocaleString("en-IN")} OFF`;
}

export function validateAndCalculateCoupon(
  coupon: CouponRecord,
  orderAmount: number,
  scope: "puja" | "donation" = "puja",
  now: Date = new Date()
): AppliedCouponResult {
  const safeOrderAmount = Math.max(0, Number(orderAmount) || 0);
  const code = normalizeCouponCode(coupon.code || "");

  if (!coupon.is_active) {
    return { valid: false, error: "This coupon is currently inactive", code, discountAmount: 0, finalAmount: safeOrderAmount };
  }

  if (coupon.valid_from) {
    const start = new Date(coupon.valid_from);
    if (!Number.isNaN(start.getTime()) && now < start) {
      return { valid: false, error: "This coupon is not active yet", code, discountAmount: 0, finalAmount: safeOrderAmount };
    }
  }

  if (coupon.valid_until) {
    const end = new Date(coupon.valid_until);
    if (!Number.isNaN(end.getTime()) && now > end) {
      return { valid: false, error: "This coupon has expired", code, discountAmount: 0, finalAmount: safeOrderAmount };
    }
  }

  if (typeof coupon.usage_limit === "number" && coupon.usage_limit > 0 && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, error: "Coupon usage limit reached", code, discountAmount: 0, finalAmount: safeOrderAmount };
  }

  if (coupon.applies_to && coupon.applies_to !== "all" && coupon.applies_to !== scope) {
    return {
      valid: false,
      error: `This coupon is only valid for ${coupon.applies_to === "puja" ? "Puja bookings" : "Donations"}`,
      code,
      discountAmount: 0,
      finalAmount: safeOrderAmount,
    };
  }

  const minAmount = Math.max(0, Number(coupon.min_order_amount || 0));
  if (safeOrderAmount < minAmount) {
    return {
      valid: false,
      error: `Minimum amount of ₹${minAmount.toLocaleString("en-IN")} required`,
      code,
      discountAmount: 0,
      finalAmount: safeOrderAmount,
    };
  }

  if (safeOrderAmount <= 1) {
    return {
      valid: false,
      error: "Amount is too small to apply a discount",
      code,
      discountAmount: 0,
      finalAmount: safeOrderAmount,
    };
  }

  const rawValue = Math.max(0, Number(coupon.discount_value || 0));
  let discount = 0;

  if (coupon.discount_type === "percentage") {
    const clampedPct = Math.min(100, rawValue);
    discount = Math.round((safeOrderAmount * clampedPct) / 100);
    if (coupon.max_discount_amount && Number(coupon.max_discount_amount) > 0) {
      discount = Math.min(discount, Math.round(Number(coupon.max_discount_amount)));
    }
  } else {
    discount = Math.round(rawValue);
  }

  const maxAllowedDiscount = Math.max(0, safeOrderAmount - 1);
  discount = Math.min(discount, maxAllowedDiscount);
  const finalAmount = Math.max(1, Math.round(safeOrderAmount - discount));

  return {
    valid: true,
    couponId: coupon.id,
    code,
    title: coupon.title,
    discountType: coupon.discount_type,
    discountValue: coupon.discount_value,
    discountAmount: discount,
    finalAmount,
  };
}

export async function lookupAndValidateCoupon(
  rawCode: string,
  orderAmount: number,
  scope: "puja" | "donation" = "puja"
): Promise<AppliedCouponResult> {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return { valid: false, error: "Please enter a coupon code", code: "", discountAmount: 0, finalAmount: orderAmount };
  }

  try {
    // 1. Primary: Try dedicated validate_coupon_code RPC
    const { data: rpcData, error: rpcError } = await (supabase.rpc as any)("validate_coupon_code", {
      p_code: code,
      p_amount: orderAmount,
      p_scope: scope,
    });

    if (!rpcError && rpcData) {
      const payload = rpcData as Record<string, any>;
      if (payload.valid) {
        return {
          valid: true,
          couponId: payload.coupon_id,
          code: payload.code || code,
          title: payload.title,
          discountType: payload.discount_type,
          discountValue: Number(payload.discount_value || 0),
          discountAmount: Number(payload.discount_amount || 0),
          finalAmount: Number(payload.final_amount ?? orderAmount),
        };
      }
      // If RPC said "Invalid coupon code", fall through to also check fallback campaigns coupon store just in case
      if (payload.error && !String(payload.error).toLowerCase().includes("invalid coupon code")) {
        return {
          valid: false,
          error: payload.error,
          code,
          discountAmount: 0,
          finalAmount: orderAmount,
        };
      }
    }

    // 2. Direct coupons table read (when migration ran without RPC or RPC missed)
    const { data: rows, error: tableError } = await (supabase.from("coupons" as any) as any)
      .select("*")
      .ilike("code", code)
      .limit(1);

    if (!tableError) {
      const row = Array.isArray(rows) ? rows[0] : rows;
      if (row) {
        return validateAndCalculateCoupon(row as CouponRecord, orderAmount, scope);
      }
    } else if (!isMissingRelationError(tableError)) {
      throw tableError;
    }

    // 3. Seamless Fallback: Read real database-persisted coupons from campaigns table (type = 'coupon_code')
    const { data: campaignRows, error: campaignErr } = await supabase
      .from("campaigns")
      .select("*")
      .eq("type", "coupon_code")
      .ilike("name", code)
      .limit(1);

    if (campaignErr) throw campaignErr;
    const match = Array.isArray(campaignRows) ? campaignRows[0] : campaignRows;
    if (!match) {
      return { valid: false, error: "Invalid coupon code", code, discountAmount: 0, finalAmount: orderAmount };
    }

    return validateAndCalculateCoupon(fromCampaignCouponRow(match as Record<string, any>), orderAmount, scope);
  } catch (err: any) {
    return {
      valid: false,
      error: err?.message || "Unable to verify coupon right now",
      code,
      discountAmount: 0,
      finalAmount: orderAmount,
    };
  }
}
