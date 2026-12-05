import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const VALID_TYPES = new Set(["prasad_delivery", "temple_tour", "volunteer"]);

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Server Supabase service key is not configured" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const serviceType = String(body.service_type || "");
  const fullName = String(body.full_name || "").trim();
  const phone = String(body.phone || "").trim();

  if (!VALID_TYPES.has(serviceType) || !fullName || !phone) {
    return res.status(400).json({ error: "Missing required fields: service_type, full_name, phone" });
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    const { data, error } = await supabase
      .from("temple_service_requests")
      .insert({
        service_type: serviceType,
        offering_id: body.offering_id || null,
        offering_title: body.offering_title || null,
        user_id: body.user_id || null,
        full_name: fullName,
        phone,
        email: body.email || null,
        preferred_date: body.preferred_date || null,
        preferred_time: body.preferred_time || null,
        status: "pending",
        details: body.details || {},
      })
      .select("*")
      .single();

    if (!error && data) {
      return res.status(200).json({ request: data, source: "temple_service_requests" });
    }

    // Fallback when migration hasn't run yet: persist into existing `campaigns` internal request queue
    const slug = `service-req-${serviceType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const { data: campData, error: campErr } = await supabase
      .from("campaigns")
      .insert({
        name: `${serviceType}: ${fullName}`,
        slug,
        description: body.offering_title || serviceType,
        type: "temple_service_request",
        status: "running",
        priority: 999,
        is_active: true,
        locations: [],
        targeting_rules: { internal_service_store: true },
        content: {
          service_type: serviceType,
          offering_id: body.offering_id || null,
          offering_title: body.offering_title || null,
          user_id: body.user_id || null,
          full_name: fullName,
          phone,
          email: body.email || null,
          preferred_date: body.preferred_date || null,
          preferred_time: body.preferred_time || null,
          request_status: "pending",
          details: body.details || {},
        },
        ctas: [],
      })
      .select("*")
      .single();

    if (campErr) throw campErr;

    return res.status(200).json({
      request: {
        id: campData.id,
        service_type: serviceType,
        full_name: fullName,
        phone,
        status: "pending",
        created_at: campData.created_at,
      },
      source: "campaigns",
    });
  } catch (err: any) {
    console.error("Error in api/service-requests:", err);
    return res.status(500).json({ error: err?.message || "Failed to save service request" });
  }
}
