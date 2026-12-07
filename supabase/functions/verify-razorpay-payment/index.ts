import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { encode } from "https://deno.land/std@0.190.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { evaluateRazorpayVerification } from "../shared/razorpay-verification.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RAZORPAY_ID_REGEX = /^[a-zA-Z0-9_]{10,40}$/;
const SIGNATURE_REGEX = /^[a-f0-9]{64}$/;

async function createHmacSignature(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const messageData = encoder.encode(message);

  const cryptoKey = await crypto.subtle.importKey(
    "raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", cryptoKey, messageData);
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyPaymentWithRazorpay(
  keyId: string,
  keySecret: string,
  razorpayOrderId: string,
  razorpayPaymentId: string
): Promise<{ verified: boolean; status?: string; orderId?: string; error?: string }> {
  try {
    const response = await fetch(`https://api.razorpay.com/v1/payments/${razorpayPaymentId}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${encode(`${keyId}:${keySecret}`)}`,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[verify-razorpay-payment] Razorpay payment lookup failed", {
        razorpayPaymentId,
        status: response.status,
        errorText,
      });
      return { verified: false, error: errorText };
    }

    const payment = await response.json();
    const verified = payment?.status === "captured" && payment?.order_id === razorpayOrderId;
    return {
      verified,
      status: payment?.status,
      orderId: payment?.order_id,
    };
  } catch (error: any) {
    console.error("[verify-razorpay-payment] Razorpay payment lookup threw", error);
    return { verified: false, error: String(error) };
  }
}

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
    const supabaseServiceKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const supabaseClient = createClient(supabaseUrl, (globalThis as any).Deno?.env?.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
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

    const {
      bookingId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      pujaId,
      amount,
      bookingDate,
      bookingTime,
      devoteeName,
      devoteeGotra,
      specialInstructions,
      additionalCharges, couponCode,
    } = body as any;

    // Evidence logging (DO NOT log secrets)
    console.log("[verify-razorpay-payment] start", {
      bookingId,
      razorpayOrderId,
      razorpayPaymentId,
      hasRazorpaySignature: typeof razorpaySignature === "string",
      userId: user?.id,
    });

    const hasBookingId = typeof bookingId === "string" && UUID_REGEX.test(bookingId);
    const hasBookingDraft = typeof pujaId === "string" && typeof amount === "number" && typeof bookingDate === "string" && typeof bookingTime === "string" && typeof devoteeName === "string";

    if (!hasBookingId && !hasBookingDraft) {
      console.error("[verify-razorpay-payment] invalid booking context", { bookingId, pujaId, amount, bookingDate, bookingTime, devoteeName });
      return new Response(JSON.stringify({ error: "Invalid booking context" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Validate Razorpay IDs
    if (typeof razorpayOrderId !== "string" || !RAZORPAY_ID_REGEX.test(razorpayOrderId)) {
      console.error("[verify-razorpay-payment] invalid razorpayOrderId", { razorpayOrderId });
      return new Response(JSON.stringify({ error: "Invalid order ID", razorpayOrderId }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    if (typeof razorpayPaymentId !== "string" || !RAZORPAY_ID_REGEX.test(razorpayPaymentId)) {
      console.error("[verify-razorpay-payment] invalid razorpayPaymentId", { razorpayPaymentId });
      return new Response(JSON.stringify({ error: "Invalid payment ID", razorpayPaymentId }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    const hasSignature = typeof razorpaySignature === "string" && razorpaySignature.trim().length > 0;
    if (hasSignature && !SIGNATURE_REGEX.test(razorpaySignature)) {
      console.error("[verify-razorpay-payment] invalid razorpaySignature format", { razorpaySignatureLength: razorpaySignature.length });
      return new Response(JSON.stringify({ error: "Invalid razorpay signature" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const razorpayKeyId = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_ID");
    const razorpayKeySecret = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_SECRET");
    if (!razorpayKeyId || !razorpayKeySecret) {
      console.error("[verify-razorpay-payment] missing Razorpay credentials", { hasKeyId: !!razorpayKeyId, hasKeySecret: !!razorpayKeySecret });
      return new Response(JSON.stringify({ error: "Payment credentials not configured" }), {
        status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const generatedSignature = hasSignature ? await createHmacSignature(razorpayKeySecret, `${razorpayOrderId}|${razorpayPaymentId}`) : "";
    const razorpayPayment = await verifyPaymentWithRazorpay(razorpayKeyId, razorpayKeySecret, razorpayOrderId, razorpayPaymentId);
    const verification = evaluateRazorpayVerification({
      hasSignature,
      razorpaySignature,
      generatedSignature,
      paymentStatus: razorpayPayment.status,
      paymentOrderId: razorpayPayment.orderId,
      expectedOrderId: razorpayOrderId,
    });

    console.log("[verify-razorpay-payment] verification status", {
      bookingId,
      userId: user?.id,
      signatureMatches: verification.signatureMatches,
      paymentVerified: verification.paymentVerified,
      verificationPassed: verification.verificationPassed,
      razorpayStatus: razorpayPayment.status,
      razorpayOrderId: razorpayPayment.orderId,
      razorpayError: razorpayPayment.error,
    });

    if (!verification.verificationPassed) {
      console.error("[verify-razorpay-payment] payment verification failed", {
        bookingId,
        userId: user?.id,
        failureReason: verification.failureReason,
        razorpayStatus: razorpayPayment.status,
        razorpayOrderId: razorpayPayment.orderId,
        error: razorpayPayment.error,
      });

      const { data: failResult, error: failError } = await supabase.rpc("fail_booking_payment", {
        p_booking_id: bookingId,
        p_user_id: user.id,
      });

      if (failError || failResult !== true) {
        console.error("[verify-razorpay-payment] RPC failure update error", { failError, failResult });
      }

      return new Response(JSON.stringify({ error: "Payment verification failed" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Optional: check booking row exists for requested filters
    try {
      const { data: bookingProbe, error: bookingProbeError } = await supabase
        .from("puja_bookings")
        .select("id, user_id, payment_status")
        .eq("id", bookingId)
        .eq("user_id", user.id)
        .maybeSingle();

      console.log("[verify-razorpay-payment] booking probe", {
        bookingId,
        userId: user?.id,
        found: !!bookingProbe,
        probeError: bookingProbeError,
        payment_status: (bookingProbe as any)?.payment_status,
      });
    } catch (probeErr) {
      console.error("[verify-razorpay-payment] booking probe threw", probeErr);
    }

    let confirmedBookingId = bookingId ?? null;

    if (confirmedBookingId) {
      const { data: rpcResult, error: rpcError } = await supabase.rpc("complete_booking_payment", {
        p_booking_id: confirmedBookingId,
        p_user_id: user.id,
        p_payment_id: razorpayPaymentId,
        p_order_id: razorpayOrderId,
        p_signature: razorpaySignature,
      });

      if (rpcError || rpcResult !== true) {
        console.error("[verify-razorpay-payment] RPC update error", {
          bookingId: confirmedBookingId,
          userId: user?.id,
          rpcError,
          rpcResult,
        });

        return new Response(JSON.stringify({
          error: "Failed to update booking",
          details: rpcError,
          bookingId: confirmedBookingId,
          userId: user?.id,
        }), {
          status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
    } else {
      const safeGotra = typeof devoteeGotra === "string" ? devoteeGotra.trim().slice(0, 50) || null : null;
      const safeInstructions = typeof specialInstructions === "string" ? specialInstructions.trim().slice(0, 500) || null : null;
      const safeName = devoteeName.trim().slice(0, 100);

      const safeCharges = Array.isArray(additionalCharges)
        ? additionalCharges.map((charge: any) => ({
            label: typeof charge.label === "string" ? charge.label.trim().slice(0, 100) : "",
            amount: typeof charge.amount === "number" && Number.isFinite(charge.amount) ? charge.amount : 0,
          }))
        : null;

      const verifyInsertPayload = {
        user_id: user.id,
        puja_id: pujaId,
        booking_date: bookingDate,
        booking_time: bookingTime,
        devotee_name: safeName,
        devotee_gotra: safeGotra,
        special_instructions: safeInstructions,
        amount: amount,
        payment_status: "paid",
        booking_status: "confirmed",
        payment_id: razorpayPaymentId,
        razorpay_order_id: razorpayOrderId,
        razorpay_signature: razorpaySignature,
        additional_charges: safeCharges, ...(typeof couponCode === "string" && couponCode.trim() ? { coupon_code: couponCode.trim().toUpperCase() } : {}),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      let { data: insertedBooking, error: insertError } = await supabase
        .from("puja_bookings")
        .insert(verifyInsertPayload)
        .select("id")
        .single();
      if (insertError && (`${insertError.code || ""} ${insertError.message || ""}`.toLowerCase().includes("additional_charges") || insertError.code === "42703" || insertError.code === "PGRST204")) {
        const { additional_charges: droppedCharges, coupon_code: _droppedCoupon, ...fallbackPayload } = verifyInsertPayload as any;
        if (Array.isArray(droppedCharges) && droppedCharges.length > 0) {
          const samagriNote = `Samagri: ${droppedCharges.map((c: any) => `${c.label} (₹${c.amount})`).join(", ")}`;
          fallbackPayload.special_instructions = fallbackPayload.special_instructions ? `${fallbackPayload.special_instructions} | ${samagriNote}` : samagriNote;
        }
        const retryRes = await supabase.from("puja_bookings").insert(fallbackPayload).select("id").single();
        insertedBooking = retryRes.data;
        insertError = retryRes.error;
      }

      if (insertError || !insertedBooking) {
        console.error("[verify-razorpay-payment] booking insert error", { insertError });
        return new Response(JSON.stringify({ error: "Failed to create confirmed booking" }), {
          status: 500, headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      confirmedBookingId = insertedBooking.id;
    }

    console.log("[verify-razorpay-payment] booking marked paid", {
      bookingId,
      userId: user?.id,
      updatedPaymentStatus: "paid",
    });

    // Mirror anonymized public online slot lock so no devotee sees this slot available across RLS
    try {
      const { data: confirmedRow } = await supabase
        .from("puja_bookings")
        .select("id, puja_id, booking_date, booking_time")
        .eq("id", confirmedBookingId)
        .maybeSingle();

      if (confirmedRow?.booking_date && confirmedRow?.booking_time) {
        const cleanTime = String(confirmedRow.booking_time).slice(0, 5);
        await supabase.from("campaigns").insert({
          name: `Online Slot Lock ${confirmedRow.booking_date} ${cleanTime}`,
          slug: `online-slot-lock-${confirmedRow.id}`,
          type: "puja_slot_lock",
          status: "running",
          priority: 999,
          is_active: true,
          locations: [],
          targeting_rules: { internal_slot_store: true },
          content: {
            source_booking_id: confirmedRow.id,
            online_booking: true,
            puja_id: null,
            booking_date: confirmedRow.booking_date,
            slot_time: cleanTime,
            reservation_type: "offline_booking",
            slots_taken: 1,
            notes: "Online paid slot reservation",
          },
          ctas: [],
        });
      }
    } catch (lockMirrorErr) {
      console.warn("[verify-razorpay-payment] online slot lock mirror skipped:", lockMirrorErr);
    }

    // Send confirmation email
    if (typeof couponCode === "string" && couponCode.trim().length > 0) {
      try {
        const cleanCode = couponCode.trim().toUpperCase();
        const { data: couponRow } = await supabase.from("coupons").select("id, used_count").ilike("code", cleanCode).maybeSingle();
        if (!couponRow?.id) {
          const { data: campRow } = await supabase.from("campaigns").select("id, analytics").eq("type", "coupon_code").ilike("name", cleanCode).maybeSingle();
          if (campRow?.id) {
            const analytics = (campRow.analytics || {}) as Record<string, any>;
            await supabase.from("campaigns").update({ analytics: { ...analytics, conversions: Number(analytics.conversions || 0) + 1 } }).eq("id", campRow.id);
          }
        }
        if (couponRow?.id) {
          await supabase.from("coupons").update({ used_count: Number(couponRow.used_count || 0) + 1 }).eq("id", couponRow.id);
        }
      } catch (couponErr) {
        console.warn("[verify-razorpay-payment] coupon usage increment skipped:", couponErr);
      }
    }
    let emailStatus: { ok: boolean; status?: number; errorText?: string } | null = null;
    try {
      const emailResponse = await fetch(`${supabaseUrl}/functions/v1/send-booking-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${supabaseServiceKey}`,
        },
        body: JSON.stringify({
          bookingId: confirmedBookingId,
          type: "confirmation",
        }),
      });

      if (emailResponse.ok) {
        emailStatus = { ok: true, status: emailResponse.status };
        console.log("[verify-razorpay-payment] Confirmation email sent");
      } else {
        const errText = await emailResponse.text();
        emailStatus = { ok: false, status: emailResponse.status, errorText: errText };
        console.error("[verify-razorpay-payment] Failed to send confirmation email:", errText);
      }
    } catch (emailError) {
      console.error("[verify-razorpay-payment] Email error:", emailError);
      emailStatus = { ok: false, errorText: String(emailError) };
    }

    return new Response(
      JSON.stringify({
        success: true,
        bookingId: confirmedBookingId,
        message: "Payment verified successfully",
        email: emailStatus,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error verifying payment:", error);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
