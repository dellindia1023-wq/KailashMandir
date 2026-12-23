import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

async function handleTourOrder(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const offeringId = body.offeringId ? String(body.offeringId) : null;
  let baseAmount = Number(body.baseAmount || 0);
  let packageTitle = String(body.offeringTitle || "Agra Temple Tour Package");

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (supabaseUrl && serviceKey && offeringId) {
    const supabase = createClient(supabaseUrl, serviceKey);
    const { data: off } = await supabase
      .from("temple_service_offerings")
      .select("title, price")
      .eq("id", offeringId)
      .maybeSingle();
    if (off) {
      baseAmount = Number((off as any).price ?? baseAmount);
      packageTitle = (off as any).title || packageTitle;
    } else {
      const { data: camp } = await supabase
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
    return res.status(400).json({ error: "Invalid tour package amount" });
  }
  if (!keyId || !keySecret) {
    return res.status(500).json({ error: "Razorpay keys are not configured" });
  }

  const gatewayCharge = Math.round(baseAmount * 0.025 * 100) / 100;
  const totalPayable = Math.round((baseAmount + gatewayCharge) * 100) / 100;
  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;

  const orderResp = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: authHeader, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: Math.round(totalPayable * 100),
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
    const txt = await orderResp.text();
    return res.status(500).json({ error: `Razorpay order creation failed: ${txt}` });
  }

  const orderData = await orderResp.json();
  return res.status(200).json({
    orderId: orderData.id,
    amount: orderData.amount,
    currency: orderData.currency || "INR",
    keyId,
    baseAmount,
    gatewayCharge,
    totalPayable,
    packageTitle,
  });
}

async function handleTourVerify(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature, requestPayload } = body;

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!keySecret || !supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Server payment verification configuration missing" });
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");

  if (expected !== String(razorpaySignature || "")) {
    return res.status(400).json({ error: "Invalid Razorpay payment signature" });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const details = {
    ...(requestPayload?.details || {}),
    payment_status: "paid",
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    guide_city: "Agra",
  };

  const { data, error } = await supabase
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
    return res.status(200).json({ verified: true, requestId: data.id });
  }

  const { data: campRow, error: campErr } = await supabase
    .from("campaigns")
    .insert({
      name: `temple_tour: ${requestPayload?.full_name || "Devotee"}`,
      slug: `tour-paid-${Date.now()}`,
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

  if (campErr) {
    return res.status(500).json({ error: campErr.message });
  }

  return res.status(200).json({ verified: true, requestId: campRow.id });
}

export default async function handler(req: any, res: any) {
  const action = String(req.query?.action || "");
  const url = String(req.url || "");
  if (action === "verify" || url.includes("tour-verify")) {
    return handleTourVerify(req, res);
  }
  return handleTourOrder(req, res);
}
