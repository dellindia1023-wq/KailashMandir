import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { encode } from "https://deno.land/std@0.190.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Headers": "Authorization, apikey, X-Client-Info, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const supabaseUrl = (globalThis as any).Deno?.env?.get("SUPABASE_URL")!;
    const supabaseServiceKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const razorpayKeyId = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_ID");
    const razorpayKeySecret = (globalThis as any).Deno?.env?.get("RAZORPAY_KEY_SECRET");

    if (!razorpayKeyId || !razorpayKeySecret) {
      return new Response(JSON.stringify({ error: "Payment gateway keys are not configured" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const body = await req.json();
    const offeringId = body?.offeringId ? String(body.offeringId) : null;
    const requestedAmount = Number(body?.baseAmount || 0);

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    let baseAmount = requestedAmount;
    let packageTitle = String(body?.offeringTitle || "Agra Temple Tour Package");

    if (offeringId) {
      const { data: off } = await supabaseAdmin
        .from("temple_service_offerings")
        .select("title, price")
        .eq("id", offeringId)
        .maybeSingle();
      if (off) {
        baseAmount = Number((off as any).price ?? baseAmount);
        packageTitle = (off as any).title || packageTitle;
      } else {
        const { data: camp } = await supabaseAdmin
          .from("campaigns")
          .select("name, content")
          .eq("id", offeringId)
          .maybeSingle();
        if (camp) {
          baseAmount = Number((camp as any).content?.price ?? baseAmount);
          packageTitle = (camp as any).content?.title || (camp as any).name || packageTitle;
        }
      }
    }

    if (!Number.isFinite(baseAmount) || baseAmount <= 0) {
      return new Response(JSON.stringify({ error: "Invalid tour package amount" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const gatewayCharge = Math.round(baseAmount * 0.025 * 100) / 100;
    const totalPayable = Math.round((baseAmount + gatewayCharge) * 100) / 100;
    const amountInPaise = Math.round(totalPayable * 100);

    const basicAuth = encode(`${razorpayKeyId}:${razorpayKeySecret}`);
    const orderResp = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: "INR",
        receipt: `tour_${Date.now()}`,
        notes: {
          service_type: "temple_tour",
          package_title: packageTitle.slice(0, 80),
          base_amount: String(baseAmount),
          gateway_charge_2_5_pct: String(gatewayCharge),
        },
      }),
    });

    if (!orderResp.ok) {
      const errText = await orderResp.text();
      return new Response(JSON.stringify({ error: `Razorpay order creation failed: ${errText}` }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const orderData = await orderResp.json();
    return new Response(
      JSON.stringify({
        orderId: orderData.id,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        keyId: razorpayKeyId,
        baseAmount,
        gatewayCharge,
        totalPayable,
        packageTitle,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Failed to create tour order" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
