import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Headers": "Authorization, apikey, X-Client-Info, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const keyData = new TextEncoder().encode(secret);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyData,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const supabaseUrl = (globalThis as any).Deno?.env?.get("SUPABASE_URL")!;
    const supabaseServiceKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const razorpayKeySecret = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_SECRET");

    if (!razorpayKeySecret) {
      return new Response(JSON.stringify({ error: "Payment secret missing" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const body = await req.json();
    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      requestPayload,
    } = body || {};

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return new Response(JSON.stringify({ error: "Missing Razorpay payment credentials" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const expectedSig = await hmacSha256Hex(
      razorpayKeySecret,
      `${razorpayOrderId}|${razorpayPaymentId}`
    );
    if (expectedSig !== String(razorpaySignature)) {
      return new Response(JSON.stringify({ error: "Payment signature verification failed" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const details = {
      ...(requestPayload?.details || {}),
      payment_status: "paid",
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      guide_city: "Agra",
    };

    const { data, error } = await supabaseAdmin
      .from("temple_service_requests")
      .insert({
        service_type: "temple_tour",
        offering_id: requestPayload?.offering_id || null,
        offering_title: requestPayload?.offering_title || "Agra Temple Tour",
        user_id: requestPayload?.user_id || null,
        full_name: requestPayload?.full_name || "Devotee",
        phone: requestPayload?.phone || "",
        email: requestPayload?.email || null,
        preferred_date: requestPayload?.preferred_date || null,
        preferred_time: requestPayload?.preferred_time || null,
        status: "confirmed",
        details,
      })
      .select("id")
      .single();

    if (!error && data?.id) {
      return new Response(JSON.stringify({ verified: true, requestId: data.id }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const slug = `tour-paid-${Date.now()}`;
    const { data: campData, error: campErr } = await supabaseAdmin
      .from("campaigns")
      .insert({
        name: `temple_tour: ${requestPayload?.full_name || "Devotee"}`,
        slug,
        description: requestPayload?.offering_title || "Agra Temple Tour",
        type: "temple_service_request",
        status: "running",
        priority: 999,
        is_active: true,
        locations: [],
        targeting_rules: { internal_service_store: true },
        content: {
          service_type: "temple_tour",
          offering_id: requestPayload?.offering_id || null,
          offering_title: requestPayload?.offering_title || "Agra Temple Tour",
          user_id: requestPayload?.user_id || null,
          full_name: requestPayload?.full_name || "Devotee",
          phone: requestPayload?.phone || "",
          email: requestPayload?.email || null,
          preferred_date: requestPayload?.preferred_date || null,
          preferred_time: requestPayload?.preferred_time || null,
          request_status: "confirmed",
          details,
        },
        ctas: [],
      })
      .select("id")
      .single();

    if (campErr) throw campErr;

    return new Response(JSON.stringify({ verified: true, requestId: campData.id }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Verification failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
