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
  const phoneE164 = String(body.phoneE164 || "").trim();
  const otp = String(body.otp || "").replace(/\D/g, "");
  const challengeHash = String(body.challengeHash || "").trim();
  const expiresAtMs = Number(body.expiresAtMs || 0);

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

  let verified = Boolean(challengeHash) && crypto.timingSafeEqual(
    Buffer.from(expectedHash),
    Buffer.from(challengeHash.length === expectedHash.length ? challengeHash : expectedHash.replace(/./g, "0"))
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

  // Ensure auth user exists and issue one-time email verification token for Supabase client sign-in
  await supabase.auth.admin.createUser({
    email: pseudoEmail,
    email_confirm: true,
    user_metadata: {
      full_name: `Devotee ${cleanDigits.slice(-4)}`,
      whatsapp_phone: phoneE164,
      auth_provider: "whatsapp_otp",
    },
  }).catch(() => null);

  const { data: linkData, error: linkErr } = await supabase.auth.admin.generateLink({
    type: "magiclink",
    email: pseudoEmail,
  });

  if (linkErr || !linkData?.properties?.hashed_token) {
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
