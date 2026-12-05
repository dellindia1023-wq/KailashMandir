import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const DEFAULT_BASE_OFFSET = 912;
const CAMPAIGN_SLUG = "site-visitor-counter-global";

function getIstDateIso(): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600 * 1000);
  return ist.toISOString().split("T")[0];
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({ error: "Supabase environment is not configured" });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const istToday = getIstDateIso();
  const shouldIncrement = req.method === "POST";

  try {
    // 1. Primary: Use dedicated RPC if SQL migration is applied
    const rpcName = shouldIncrement ? "record_site_visit" : "get_site_visitor_stats";
    const rpcArgs = shouldIncrement ? { p_is_new_visit: true } : undefined;
    const { data: rpcData, error: rpcErr } = await supabase.rpc(rpcName, rpcArgs as any);

    if (!rpcErr && rpcData) {
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      if (row) {
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).json({
          totalVisitors: Number(row.total_visitors ?? DEFAULT_BASE_OFFSET),
          realVisits: Number(row.real_visits ?? 0),
          todayVisits: Number(row.today_visits ?? 0),
          baseOffset: Number(row.base_offset ?? DEFAULT_BASE_OFFSET),
          lastVisitDate: String(row.last_visit_date || istToday),
          source: "site_visitor_stats",
        });
      }
    }

    // 2. Fallback: Use existing `campaigns` internal store row via service role
    const { data: campRow } = await supabase
      .from("campaigns")
      .select("id, content, analytics")
      .eq("slug", CAMPAIGN_SLUG)
      .maybeSingle();

    const content = (campRow?.content || {}) as Record<string, any>;
    const analytics = (campRow?.analytics || {}) as Record<string, any>;

    const baseOffset = Number(content.base_offset ?? DEFAULT_BASE_OFFSET);
    const prevRealVisits = Number(analytics.impressions ?? content.real_visits ?? 0);
    const prevDate = String(content.last_visit_date || istToday);
    const prevTodayVisits = prevDate === istToday ? Number(content.today_visits ?? 0) : 0;

    const nextRealVisits = shouldIncrement ? prevRealVisits + 1 : prevRealVisits;
    const nextTodayVisits = shouldIncrement ? prevTodayVisits + 1 : prevTodayVisits;

    if (shouldIncrement && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const payload = {
        name: "Site Visitor Counter",
        slug: CAMPAIGN_SLUG,
        type: "site_visitor_counter",
        status: "running",
        priority: 999,
        is_active: true,
        locations: [],
        targeting_rules: { internal_stats_store: true },
        content: {
          base_offset: baseOffset,
          real_visits: nextRealVisits,
          today_visits: nextTodayVisits,
          last_visit_date: istToday,
        },
        analytics: {
          impressions: nextRealVisits,
          clicks: nextTodayVisits,
          conversions: 0,
          donation_amount: 0,
          booking_count: 0,
        },
        updated_at: new Date().toISOString(),
      };

      if (campRow?.id) {
        await supabase.from("campaigns").update(payload).eq("id", campRow.id);
      } else {
        await supabase.from("campaigns").insert(payload);
      }
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      totalVisitors: baseOffset + nextRealVisits,
      realVisits: nextRealVisits,
      todayVisits: nextTodayVisits,
      baseOffset,
      lastVisitDate: istToday,
      source: "campaigns_store",
    });
  } catch (err: any) {
    console.error("Error in api/visitors:", err);
    return res.status(500).json({ error: err?.message || "Failed to update visitor count" });
  }
}
