import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  const name = body.name ? String(body.name).trim() : null;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Valid email address is required" });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Supabase service credentials missing" });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  let alreadySubscribed = false;
  let source = "newsletter_subscribers";

  try {
    const { error } = await supabase
      .from("newsletter_subscribers")
      .insert({ email, name, is_active: true });

    if (error) {
      if (error.code === "23505") {
        alreadySubscribed = true;
      } else {
        source = "campaigns";
        const slug = `subscriber-${Buffer.from(email).toString("hex").slice(0, 24)}`;
        const { data: existingCamp } = await supabase
          .from("campaigns")
          .select("id")
          .eq("type", "newsletter_subscriber")
          .eq("slug", slug)
          .maybeSingle();

        if (existingCamp?.id) {
          alreadySubscribed = true;
        } else {
          await supabase.from("campaigns").insert({
            name: email,
            slug,
            type: "newsletter_subscriber",
            status: "running",
            priority: 999,
            is_active: true,
            locations: [],
            targeting_rules: { internal_subscriber_store: true },
            content: { email, name },
            ctas: [],
          });
        }
      }
    }

    let emailSent = false;
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const fromName = process.env.RESEND_FROM_NAME || "Kailash Mahadev Mandir Agra";
      const fromEmail = process.env.RESEND_FROM_EMAIL || "updates@kailashmahadev.in";
      const mailResp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [email],
          subject: "🙏 You Have Subscribed — Kailash Mahadev Temple Updates",
          html: `<p>Har Har Mahadev! <strong>You have subscribed</strong> to official notices, darshan updates &amp; festival alerts from Shri Kailash Mahadev Mandir, Agra.</p><p><a href="https://kailashmahadev.in/notice-board">View Latest Temple Updates</a></p>`,
        }),
      });
      emailSent = mailResp.ok;
    }

    return res.status(200).json({ ok: true, alreadySubscribed, emailSent, source });
  } catch (err: any) {
    console.error("Error in api/subscribe:", err);
    return res.status(500).json({ error: err?.message || "Subscription failed" });
  }
}
