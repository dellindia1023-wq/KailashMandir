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
  const countryCode = String(body.countryCode || "+91").replace(/[^\d+]/g, "") || "+91";
  const digits = String(body.phone || "").replace(/\D/g, "");

  if (digits.length < 8 || digits.length > 12) {
    return res.status(400).json({ error: "Valid WhatsApp mobile number is required" });
  }

  const phoneE164 = `${countryCode.startsWith("+") ? countryCode : `+${countryCode}`}${digits}`;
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
      // Non-fatal if migration hasn't run yet; signed challengeToken carries verification cleanly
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
