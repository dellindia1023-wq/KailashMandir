import { createClient } from "@supabase/supabase-js";

declare const process: {
  env: Record<string, string | undefined>;
};

async function handleSubscribe(req: any, res: any) {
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
    console.error("Error in api/newsletter (subscribe):", err);
    return res.status(500).json({ error: err?.message || "Subscription failed" });
  }
}

async function handleNotifySubscribers(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ error: "Supabase service credentials missing" });
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const notice = body.notice || {};
  const title = String(notice.title || "").trim();
  const description = String(notice.description || "").trim();
  const priority = String(notice.priority || "normal").toUpperCase();

  if (!title || !description) {
    return res.status(400).json({ error: "Notice title and description required" });
  }

  const supabase = createClient(supabaseUrl, serviceKey);
  const emails = new Set<string>();

  const { data: subRows } = await supabase
    .from("newsletter_subscribers")
    .select("email")
    .eq("is_active", true);
  (subRows || []).forEach((r: any) => r?.email && emails.add(String(r.email).toLowerCase()));

  const { data: campSubs } = await supabase
    .from("campaigns")
    .select("content")
    .eq("type", "newsletter_subscriber")
    .eq("is_active", true);
  (campSubs || []).forEach((r: any) => r?.content?.email && emails.add(String(r.content.email).toLowerCase()));

  let sentCount = 0;
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const fromName = process.env.RESEND_FROM_NAME || "Kailash Mahadev Mandir Agra";
    const fromEmail = process.env.RESEND_FROM_EMAIL || "updates@kailashmahadev.in";

    for (const recipient of Array.from(emails)) {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [recipient],
          subject: `[${priority}] Temple Notice: ${title}`,
          html: `<h2>${title}</h2><p>${description}</p><p><a href="https://kailashmahadev.in/notice-board">Open Temple Notice Board</a></p>`,
        }),
      });
      if (resp.ok) sentCount++;
    }
  }

  return res.status(200).json({ ok: true, sentCount, totalSubscribers: emails.size });
}

export default async function handler(req: any, res: any) {
  const action = String(req.query?.action || "");
  const url = String(req.url || "");
  if (action === "notify" || url.includes("notify-subscribers")) {
    return handleNotifySubscribers(req, res);
  }
  return handleSubscribe(req, res);
}
