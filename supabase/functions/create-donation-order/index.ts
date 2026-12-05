import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { encode } from "https://deno.land/std@0.190.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_TIERS = ["seva", "bhakt", "premium", "divine", "custom"];
const MAX_AMOUNT = 500000;

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = (globalThis as any).Deno?.env?.get("SUPABASE_URL")!;
    const supabaseKey = (globalThis as any).Deno?.env?.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid request body" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { amount, tier, couponCode, originalAmount } = body as any;

    console.log("[create-donation-order] request received", {
      userId: user.id,
      amount,
      tier,
    });

    let parsedAmount: number | null = null;
    if (typeof amount === "number" && Number.isFinite(amount)) {
      parsedAmount = amount;
    } else if (typeof amount === "string" && /^\d+$/.test(amount.trim())) {
      parsedAmount = Number(amount);
    }

    if (parsedAmount === null || !Number.isInteger(parsedAmount) || parsedAmount < 1 || parsedAmount > MAX_AMOUNT) {
      return new Response(JSON.stringify({ error: `Invalid donation amount. Must be a whole number between 1 and ${MAX_AMOUNT.toLocaleString("en-IN")}` }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Validate tier
    const safeTier = typeof tier === "string" && VALID_TIERS.includes(tier.toLowerCase()) ? tier.toLowerCase() : "seva";
    const supabaseServiceKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabaseAdmin = supabaseServiceKey ? createClient(supabaseUrl, supabaseServiceKey) : supabase;
    let appliedCouponCode: string | null = null;
    let couponDiscount = 0;
    if (typeof couponCode === "string" && couponCode.trim().length > 0) {
      const baseAmt = typeof originalAmount === "number" && Number.isFinite(originalAmount) && originalAmount > 0 ? originalAmount : parsedAmount;
      let { data: couponRow, error: couponErr } = await supabaseAdmin.from("coupons").select("*").ilike("code", couponCode.trim().toUpperCase()).maybeSingle();
      if (couponErr || !couponRow) {
        const { data: campRow } = await supabaseAdmin.from("campaigns").select("*").eq("type", "coupon_code").ilike("name", couponCode.trim().toUpperCase()).maybeSingle();
        if (campRow) {
          const c = (campRow.content || {}) as Record<string, any>;
          const a = (campRow.analytics || {}) as Record<string, any>;
          couponRow = {
            id: campRow.id,
            code: String(c.coupon_code || campRow.name || "").toUpperCase(),
            discount_type: c.discount_type === "fixed" ? "fixed" : "percentage",
            discount_value: Number(c.discount_value ?? 0),
            max_discount_amount: c.max_discount_amount ?? null,
            min_order_amount: c.min_order_amount ?? 0,
            applies_to: c.applies_to ?? "all",
            usage_limit: c.usage_limit ?? null,
            used_count: Number(a.conversions ?? 0),
            valid_from: campRow.start_date,
            valid_until: campRow.end_date,
            is_active: Boolean(campRow.is_active) && campRow.status !== "paused" && campRow.status !== "archived",
          };
        }
      }
      if (couponRow && couponRow.is_active && (couponRow.applies_to === "all" || couponRow.applies_to === "donation")) {
        const now = new Date();
        const withinDates = (!couponRow.valid_from || now >= new Date(couponRow.valid_from)) && (!couponRow.valid_until || now <= new Date(couponRow.valid_until));
        const withinUsage = couponRow.usage_limit == null || couponRow.used_count < couponRow.usage_limit;
        if (withinDates && withinUsage && baseAmt >= Number(couponRow.min_order_amount || 0)) {
          couponDiscount = couponRow.discount_type === "percentage"
            ? Math.round((baseAmt * Math.min(100, Number(couponRow.discount_value || 0))) / 100)
            : Math.round(Number(couponRow.discount_value || 0));
          if (couponRow.discount_type === "percentage" && couponRow.max_discount_amount && Number(couponRow.max_discount_amount) > 0) {
            couponDiscount = Math.min(couponDiscount, Math.round(Number(couponRow.max_discount_amount)));
          }
          couponDiscount = Math.min(couponDiscount, Math.max(0, baseAmt - 1));
          parsedAmount = Math.max(1, Math.round(baseAmt - couponDiscount));
          appliedCouponCode = couponRow.code;
        }
      }
    }

    const razorpayKeyId = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_ID");
    const razorpayKeySecret = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_SECRET");

    if (!razorpayKeyId) {
      return new Response(JSON.stringify({ error: "Missing environment variable: RAZORPAY_KEY_ID" }), {
        status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    if (!razorpayKeySecret) {
      return new Response(JSON.stringify({ error: "Missing environment variable: RAZORPAY_KEY_SECRET" }), {
        status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("[create-donation-order] creating Razorpay order", {
      userId: user.id,
      amount: parsedAmount,
      tier: safeTier,
    });

    const razorpayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${encode(`${razorpayKeyId}:${razorpayKeySecret}`)}`,
      },
      body: JSON.stringify({
        amount: Math.round(parsedAmount * 100),
        currency: "INR",
        receipt: `donation_${Date.now()}`,
        notes: {
          user_id: user.id,
          tier: safeTier,
          type: "donation",
        },
      }),
    });

    if (!razorpayResponse.ok) {
      const errorData = await razorpayResponse.text();
      console.error("Razorpay error:", errorData);
      return new Response(JSON.stringify({ error: "Failed to create payment order" }), {
        status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const razorpayOrder = await razorpayResponse.json();

    console.log("[create-donation-order] Razorpay order created", {
      userId: user.id,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
    });

    const { data: donation, error: donationError } = await supabase
      .from("donations")
      .insert({
        user_id: user.id,
        amount: parsedAmount,
        tier: safeTier,
        status: "pending",
        payment_method: "razorpay",
        transaction_id: razorpayOrder.id, ...(appliedCouponCode ? { coupon_code: appliedCouponCode, discount_amount: couponDiscount } : {}),
      })
      .select()
      .single();

    let finalDonation = donation;
    let finalDonationError = donationError;
    if (finalDonationError && (`${finalDonationError.code || ""} ${finalDonationError.message || ""}`.toLowerCase().includes("coupon_code") || finalDonationError.code === "42703" || finalDonationError.code === "PGRST204")) {
      const retry = await supabase
        .from("donations")
        .insert({
          user_id: user.id,
          amount: parsedAmount,
          tier: safeTier,
          status: "pending",
          payment_method: "razorpay",
          transaction_id: razorpayOrder.id,
        })
        .select()
        .single();
      finalDonation = retry.data;
      finalDonationError = retry.error;
    }

    if (finalDonationError || !finalDonation) {
      console.error("Donation creation error:", finalDonationError);
      return new Response(JSON.stringify({ error: "Failed to create donation record" }), {
        status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    console.log("[create-donation-order] donation record created", {
      userId: user.id,
      donationId: finalDonation.id,
      status: finalDonation.status,
    });

    console.log("[create-donation-order] response sent", {
      orderId: razorpayOrder.id,
      donationId: finalDonation.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
    });

    return new Response(
      JSON.stringify({
        orderId: razorpayOrder.id,
        donationId: finalDonation.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: razorpayKeyId,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error creating donation order:", error);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
