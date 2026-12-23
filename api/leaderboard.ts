import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const RATE_WINDOW_MS = 600;
const lastUpdateByGuest = new Map<string, number>();

export default async function handler(req: any, res: any) {
  const geo = {
    city: decodeURIComponent(String(req.headers?.["x-vercel-ip-city"] || "Agra")),
    state: decodeURIComponent(String(req.headers?.["x-vercel-ip-country-region"] || "Uttar Pradesh")),
    country: decodeURIComponent(String(req.headers?.["x-vercel-ip-country"] || "India")),
  };

  if (req.method === "GET" && (req.query?.detect === "1" || req.url?.includes("detect=1"))) {
    return res.status(200).json({ geo });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceKey) {
    return res.status(200).json({ geo, entries: [] });
  }

  const supabase = createClient(supabaseUrl, serviceKey);

  if (req.method === "GET") {
    const { data } = await supabase
      .from("sadhana_leaderboard")
      .select("*")
      .order("total_chants", { ascending: false })
      .limit(100);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ geo, entries: data || [] });
  }

  if (req.method === "POST") {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const guestId = String(body.guest_id || "").trim();
    if (!guestId) {
      return res.status(400).json({ error: "guest_id is required" });
    }

    const now = Date.now();
    const prev = lastUpdateByGuest.get(guestId) || 0;
    if (now - prev < RATE_WINDOW_MS) {
      return res.status(429).json({ error: "Chant sync throttled (minimum 600ms interval)" });
    }
    lastUpdateByGuest.set(guestId, now);

    const row = {
      guest_id: guestId,
      user_id: body.user_id || null,
      name: String(body.name || "Shiva Bhakt").trim().slice(0, 80),
      city: String(body.city || geo.city).trim().slice(0, 60),
      state: String(body.state || geo.state).trim().slice(0, 60),
      country: String(body.country || geo.country).trim().slice(0, 60),
      malas_completed: Math.max(0, Number(body.malas_completed) || 0),
      total_chants: Math.max(0, Number(body.total_chants) || 0),
      streak_days: Math.max(0, Number(body.streak_days) || 0),
      last_chant_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    await supabase.from("sadhana_leaderboard").upsert(row, { onConflict: "guest_id" });

    const { data: entries } = await supabase
      .from("sadhana_leaderboard")
      .select("*")
      .order("total_chants", { ascending: false })
      .limit(100);

    return res.status(200).json({ ok: true, geo, entries: entries || [] });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
