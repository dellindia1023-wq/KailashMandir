import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

const RATE_WINDOW_MS = 600;
const lastUpdateByGuest = new Map<string, number>();

async function handleLeaderboard(req: any, res: any) {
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

async function handleWhatsAppSendOtp(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const countryCode = String(body.countryCode || "+91").replace(/[^\d+]/g, "") || "+91";
  const digits = String(body.phone || "").replace(/\D/g, "");
  const mode = body.mode === "signup" ? "signup" : "signin";
  const fullName = String(body.fullName || "").trim();

  if (digits.length < 8 || digits.length > 12) {
    return res.status(400).json({ error: "Valid WhatsApp mobile number is required" });
  }

  if (mode === "signup" && fullName.length < 2) {
    return res.status(400).json({ error: "Please enter your full name to Sign Up" });
  }

  const phoneE164 = `${countryCode.startsWith("+") ? countryCode : `+${countryCode}`}${digits}`;
  const cleanDigits = phoneE164.replace(/\D/g, "");
  const pseudoEmail = `wa_${cleanDigits}@whatsapp.kailashmahadev.in`;

  const supabaseUrlPre = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKeyPre = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (mode === "signin" && supabaseUrlPre && serviceKeyPre) {
    const supabaseCheck = createClient(supabaseUrlPre, serviceKeyPre);
    const { data: linkProbe, error: probeErr } = await supabaseCheck.auth.admin.generateLink({
      type: "magiclink",
      email: pseudoEmail,
    });
    const last10 = cleanDigits.slice(-10);
    const { data: profProbe } = await supabaseCheck
      .from("profiles")
      .select("user_id")
      .ilike("phone", `%${last10}%`)
      .limit(1)
      .maybeSingle();

    if ((probeErr || !linkProbe?.user) && !profProbe?.user_id) {
      return res.status(404).json({
        error: "No registered account found for this WhatsApp number. Please Sign Up first.",
      });
    }
  }

  const otp = String(crypto.randomInt(100000, 999999));
  const secret =
    process.env.WHATSAPP_OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "kailash-mahadev-whatsapp-otp-dev";
  const expiresAtMs = Date.now() + 10 * 60 * 1000;
  const otpHash = crypto
    .createHmac("sha256", secret)
    .update(`${phoneE164}:${otp}:${expiresAtMs}`)
    .digest("hex");

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && serviceKey) {
    try {
      const supabase = createClient(supabaseUrl, serviceKey);
      await supabase.from("whatsapp_otp_codes").insert({
        phone_e164: phoneE164,
        otp_hash: otpHash,
        expires_at: new Date(expiresAtMs).toISOString(),
      });
    } catch {
      // Non-fatal if migration hasn't run yet
    }
  }

  const providerUrl = process.env.WHATSAPP_OTP_PROVIDER_URL;
  const apiKey = process.env.WHATSAPP_API_KEY;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME || "temple_login_otp";
  let dispatchedViaProvider = false;

  if (providerUrl && apiKey && !providerUrl.includes("your-phone-number-id")) {
    try {
      const waDigits = phoneE164.replace(/^\+/, "");
      const payload = {
        messaging_product: "whatsapp",
        to: waDigits,
        type: "template",
        template: {
          name: templateName,
          language: { code: "en_US" },
          components: [
            {
              type: "body",
              parameters: [{ type: "text", text: otp }],
            },
          ],
        },
      };

      const providerResp = await fetch(providerUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      dispatchedViaProvider = providerResp.ok;
    } catch (err) {
      console.warn("WhatsApp OTP provider dispatch failed:", err);
    }
  }

  if (!dispatchedViaProvider) {
    console.info(`[WhatsApp OTP Dev Fallback] ${phoneE164} => ${otp}`);
  }

  return res.status(200).json({
    ok: true,
    phoneE164,
    expiresAtMs,
    challengeHash: otpHash,
    devMode: !dispatchedViaProvider,
    ...(process.env.NODE_ENV !== "production" && !dispatchedViaProvider ? { devOtp: otp } : {}),
  });
}

async function handleWhatsAppVerifyOtp(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const phoneE164 = String(body.phoneE164 || "").trim();
  const otp = String(body.otp || "").replace(/\D/g, "");
  const challengeHash = String(body.challengeHash || "").trim();
  const expiresAtMs = Number(body.expiresAtMs || 0);
  const mode = body.mode === "signup" ? "signup" : "signin";
  const fullName = String(body.fullName || "").trim();

  if (!phoneE164 || otp.length !== 6) {
    return res.status(400).json({ error: "Valid WhatsApp number and 6-digit OTP are required" });
  }

  if (!expiresAtMs || Date.now() > expiresAtMs) {
    return res.status(400).json({ error: "OTP has expired. Please request a new code." });
  }

  const secret =
    process.env.WHATSAPP_OTP_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "kailash-mahadev-whatsapp-otp-dev";
  const expectedHash = crypto
    .createHmac("sha256", secret)
    .update(`${phoneE164}:${otp}:${expiresAtMs}`)
    .digest("hex");

  let verified =
    Boolean(challengeHash) &&
    crypto.timingSafeEqual(
      Buffer.from(expectedHash),
      Buffer.from(
        challengeHash.length === expectedHash.length
          ? challengeHash
          : expectedHash.replace(/./g, "0")
      )
    );

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!verified && supabaseUrl && serviceKey) {
    const supabase = createClient(supabaseUrl, serviceKey);
    const { data: row } = await supabase
      .from("whatsapp_otp_codes")
      .select("id, otp_hash, expires_at")
      .eq("phone_e164", phoneE164)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (row && row.otp_hash === expectedHash && new Date(row.expires_at).getTime() >= Date.now()) {
      verified = true;
      await supabase
        .from("whatsapp_otp_codes")
        .update({ verified_at: new Date().toISOString() })
        .eq("id", row.id);
    }
  }

  if (!verified) {
    return res.status(401).json({ error: "Invalid OTP. Please check the 6-digit code and retry." });
  }

  if (!supabaseUrl || !serviceKey) {
    return res.status(200).json({ ok: true, phoneE164, verified: true });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const cleanDigits = phoneE164.replace(/\D/g, "");
  const pseudoEmail = `wa_${cleanDigits}@whatsapp.kailashmahadev.in`;

  if (mode === "signup") {
    const resolvedName = fullName.length >= 2 ? fullName : `Devotee ${cleanDigits.slice(-4)}`;
    const { data: createdData } = await supabase.auth.admin
      .createUser({
        email: pseudoEmail,
        email_confirm: true,
        user_metadata: {
          full_name: resolvedName,
          whatsapp_phone: phoneE164,
          auth_provider: "whatsapp_otp",
        },
      })
      .catch(() => ({ data: null }));

    if (createdData?.user?.id) {
      await supabase
        .from("profiles")
        .upsert(
          {
            user_id: createdData.user.id,
            full_name: resolvedName,
            phone: phoneE164,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        )
        .catch(() => null);
    }
  }

  const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
    type: "magiclink",
    email: pseudoEmail,
  });

  if (linkErr || !linkData?.properties?.hashed_token) {
    if (mode === "signin") {
      return res.status(404).json({
        error: "No registered account found for this WhatsApp number. Please Sign Up first.",
      });
    }
    return res.status(200).json({ ok: true, phoneE164, verified: true });
  }

  return res.status(200).json({
    ok: true,
    verified: true,
    phoneE164,
    email: pseudoEmail,
    tokenHash: linkData.properties.hashed_token,
  });
}

async function handleRashifal(req: any, res: any) {
  const sign = String(req.query?.sign || "aries")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  const day = String(req.query?.day || "TODAY")
    .trim()
    .toUpperCase();
  const allowed = new Set([
    "aries", "taurus", "gemini", "cancer", "leo", "virgo",
    "libra", "scorpio", "sagittarius", "capricorn", "aquarius", "pisces",
  ]);
  const safeSign = allowed.has(sign) ? sign : "aries";
  try {
    const upstream = await fetch(
      `https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${safeSign}&day=${encodeURIComponent(day)}`,
      { headers: { Accept: "application/json" } }
    );
    if (upstream.ok) {
      const payload = await upstream.json();
      res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=7200");
      return res.status(200).json({
        ok: true,
        sign: safeSign,
        horoscope_data: payload?.data?.horoscope_data || payload?.horoscope_data || "",
        date: payload?.data?.date || "",
      });
    }
  } catch {
    // Graceful fallback handled cleanly below
  }
  return res.status(200).json({ ok: false, sign: safeSign, horoscope_data: "" });
}

export default async function handler(req: any, res: any) {
  const action = String(req.query?.action || "");
  const url = String(req.url || "");

  if (action === "rashifal" || url.includes("rashifal")) {
    return handleRashifal(req, res);
  }
  if (action === "whatsapp-send" || url.includes("send-otp")) {
    return handleWhatsAppSendOtp(req, res);
  }
  if (action === "whatsapp-verify" || url.includes("verify-otp")) {
    return handleWhatsAppVerifyOtp(req, res);
  }
  return handleLeaderboard(req, res);
}
