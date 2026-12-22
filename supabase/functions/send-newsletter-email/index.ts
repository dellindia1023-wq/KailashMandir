import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { Resend } from "https://esm.sh/resend@2.0.0";

const getCorsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin || "*",
  "Access-Control-Allow-Headers": "Authorization, apikey, X-Client-Info, Content-Type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req.headers.get("origin"));
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const supabaseUrl = (globalThis as any).Deno?.env?.get("SUPABASE_URL")!;
    const supabaseServiceKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendKey = (globalThis as any).Deno?.env?.get("RESEND_API_KEY");
    const fromName = (globalThis as any).Deno?.env?.get("RESEND_FROM_NAME") || "Kailash Mahadev Mandir Agra";
    const fromEmail = (globalThis as any).Deno?.env?.get("RESEND_FROM_EMAIL") || "updates@kailashmahadev.in";

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const body = await req.json();
    const action = String(body?.action || "welcome");

    if (!resendKey) {
      return new Response(
        JSON.stringify({ ok: false, sent: false, sentCount: 0, error: "RESEND_API_KEY not configured" }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const resend = new Resend(resendKey);
    const fromAddress = `${fromName} <${fromEmail}>`;

    if (action === "welcome") {
      const email = String(body?.email || "").trim().toLowerCase();
      if (!email) {
        return new Response(JSON.stringify({ error: "Email required" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const sendRes = await resend.emails.send({
        from: fromAddress,
        to: [email],
        subject: "🙏 You Have Subscribed — Kailash Mahadev Temple Updates",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5d5b5; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #4A0E0E, #C2410C); color: #fff; padding: 24px; text-align: center;">
              <h1 style="margin: 0; font-size: 22px;">ॐ Kailash Mahadev Mandir, Agra</h1>
              <p style="margin: 6px 0 0; font-size: 13px; color: #fde68a;">Sikandra, Yamuna Bank · Uttar Pradesh</p>
            </div>
            <div style="padding: 24px; color: #1f2937; line-height: 1.6;">
              <p>Har Har Mahadev 🙏,</p>
              <p><strong>You have subscribed</strong> to official <strong>Temple Updates, Notices &amp; Festival Alerts</strong> from Shri Kailash Mahadev Mandir, Agra.</p>
              <p>Whenever our temple administration publishes festival schedules, darshan timing updates, or important temple announcements, you will receive an email alert directly in your inbox.</p>
              <p style="margin-top: 20px;">
                <a href="https://kailashmahadev.in/notice-board" style="background: #C2410C; color: #fff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: bold;">View Latest Temple Updates</a>
              </p>
            </div>
          </div>
        `,
      });

      return new Response(JSON.stringify({ ok: !sendRes.error, sent: !sendRes.error }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (action === "contact_confirmation") {
      const email = String(body?.email || "").trim().toLowerCase();
      const name = String(body?.name || "Devotee").trim();
      const inquiryType = String(body?.inquiryType || "General Darshan").trim();
      const subjectLine = String(body?.subject || "").trim();
      if (!email) {
        return new Response(JSON.stringify({ error: "Email required" }), {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const sendRes = await resend.emails.send({
        from: fromAddress,
        to: [email],
        subject: "🙏 Inquiry Received — Kailash Mahadev Mandir, Agra",
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5d5b5; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #4A0E0E, #C2410C); color: #fff; padding: 20px; text-align: center;">
              <h2 style="margin: 0;">ॐ Shri Kailash Mahadev Mandir, Agra</h2>
            </div>
            <div style="padding: 22px; color: #1f2937; line-height: 1.6;">
              <p>Har Har Mahadev ${name} Ji 🙏,</p>
              <p>Thank you for contacting Shri Kailash Mahadev Mandir Trust (${inquiryType}${subjectLine ? ` — ${subjectLine}` : ""}). Our temple office has received your message and will respond shortly.</p>
              <p>Temple Helpline: <strong>+91 88596-92841</strong></p>
            </div>
          </div>
        `,
      });

      return new Response(JSON.stringify({ ok: !sendRes.error, sent: !sendRes.error }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (action === "notice_broadcast") {
      // Verify Admin JWT before broadcasting to subscribers
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "Admin auth required" }), {
          status: 401,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }
      const anonKey = (globalThis as any).Deno?.env?.get("SUPABASE_ANON_KEY")!;
      const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
      const { data: { user } } = await userClient.auth.getUser();
      if (!user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const [{ data: isAdmin }, { data: isSuperAdmin }] = await Promise.all([
        supabaseAdmin.rpc("has_role", { _user_id: user.id, _role: "admin" }),
        supabaseAdmin.rpc("has_role", { _user_id: user.id, _role: "super_admin" }),
      ]);
      if (!isAdmin && !isSuperAdmin) {
        return new Response(JSON.stringify({ error: "Admin role required" }), {
          status: 403,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        });
      }

      const notice = body?.notice || {};
      const title = String(notice.title || "Temple Notice Update");
      const description = String(notice.description || "");
      const priority = String(notice.priority || "normal").toUpperCase();

      const emails = new Set<string>();
      const { data: subRows } = await supabaseAdmin
        .from("newsletter_subscribers")
        .select("email")
        .eq("is_active", true);
      (subRows || []).forEach((r: any) => r?.email && emails.add(String(r.email).toLowerCase()));

      const { data: campSubs } = await supabaseAdmin
        .from("campaigns")
        .select("content")
        .eq("type", "newsletter_subscriber")
        .eq("is_active", true);
      (campSubs || []).forEach((r: any) => r?.content?.email && emails.add(String(r.content.email).toLowerCase()));

      const recipientList = Array.from(emails);
      let sentCount = 0;

      for (const recipient of recipientList) {
        const res = await resend.emails.send({
          from: fromAddress,
          to: [recipient],
          subject: `[${priority}] Temple Notice: ${title}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5d5b5; border-radius: 12px; overflow: hidden;">
              <div style="background: #4A0E0E; color: #fff; padding: 20px;">
                <span style="background: #D4AF37; color: #2A0808; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: bold;">${priority} NOTICE</span>
                <h2 style="margin: 10px 0 0; font-size: 20px;">${title}</h2>
              </div>
              <div style="padding: 22px; color: #1f2937; line-height: 1.6;">
                <p style="white-space: pre-wrap;">${description}</p>
                <p style="margin-top: 20px;">
                  <a href="https://kailashmahadev.in/notice-board" style="background: #C2410C; color: #fff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: bold;">Read on Notice Board</a>
                </p>
              </div>
            </div>
          `,
        });
        if (!res.error) sentCount++;
      }

      return new Response(JSON.stringify({ ok: true, sentCount }), {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err: any) {
    console.error("send-newsletter-email error:", err);
    return new Response(JSON.stringify({ error: err?.message || "Email dispatch failed" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
