import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

export default async function handler(req: any, res: any) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawCode = String(req.query?.code || "").trim().toUpperCase();
  if (!rawCode) {
    return res.status(400).json({ found: false, valid: false, verification_status: "invalid_code" });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Server Supabase configuration missing" });
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    // 1. Primary RPC when migration applied
    const { data: rpcData, error: rpcErr } = await supabase.rpc("verify_volunteer_card", {
      p_card_code: rawCode,
    });
    if (!rpcErr && rpcData) {
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      if (row) {
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).json(row);
      }
    }

    // 2. Fallback read from `volunteer_card_settings` / `campaigns` config + requests
    const { data: cfgCamp } = await supabase
      .from("campaigns")
      .select("content")
      .eq("slug", "volunteer-card-settings-global")
      .maybeSingle();

    const cfg = ((cfgCamp as any)?.content || {}) as Record<string, any>;
    const meta = {
      temple_name: cfg.temple_name || "Kailash Mahadev Mandir",
      temple_subtitle: cfg.temple_subtitle || "Ancient Twin Shivling Dham · Sikandra, Agra",
      issuing_authority: cfg.issuing_authority || "Shri Kailash Mahadev Temple Trust",
      signatory_name: cfg.signatory_name || "Temple Administration",
      signatory_title: cfg.signatory_title || "Authorized Signatory",
    };

    const { data: campReqs } = await supabase
      .from("campaigns")
      .select("*")
      .eq("type", "temple_service_request")
      .order("created_at", { ascending: false });

    const match = (campReqs || []).find((r: any) => {
      const c = (r.content || {}) as Record<string, any>;
      if (c.service_type !== "volunteer") return false;
      const cardNo = String(c.card_number || c.details?.card_number || "").toUpperCase();
      return cardNo === rawCode || String(r.id).toUpperCase() === rawCode;
    });

    if (!match) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({
        found: false,
        valid: false,
        verification_status: "not_found",
        card_number: rawCode,
        ...meta,
      });
    }

    const c = (match.content || {}) as Record<string, any>;
    const status = String(c.request_status || "pending");
    const cardEnabled = Boolean(c.card_enabled ?? c.details?.card_enabled);
    const validUntil = c.valid_until || c.details?.valid_until || null;
    const expired = validUntil ? new Date(`${validUntil}T23:59:59+05:30`).getTime() < Date.now() : false;

    const verificationStatus =
      status === "cancelled"
        ? "revoked"
        : status !== "approved"
          ? "pending_approval"
          : !cardEnabled
            ? "disabled"
            : expired
              ? "expired"
              : "active";

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      found: true,
      valid: verificationStatus === "active",
      verification_status: verificationStatus,
      card_number: c.card_number || c.details?.card_number || match.id,
      full_name: c.full_name,
      seva_role: c.assigned_seva_role || c.details?.assigned_seva_role || c.offering_title || "Temple Volunteer",
      offering_title: c.offering_title || null,
      photo_url: c.photo_url || c.details?.photo_url || null,
      status,
      card_enabled: cardEnabled,
      valid_from: c.valid_from || c.details?.valid_from || null,
      valid_until: validUntil,
      issued_at: match.created_at,
      ...meta,
    });
  } catch (err: any) {
    console.error("Error in api/verify-volunteer:", err);
    return res.status(500).json({ error: err?.message || "Failed to verify volunteer card" });
  }
}
