import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

export default async function handler(req: any, res: any) {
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
