import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendEmail, PriestAssignedEmail } from "../shared/email/index.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function sendOptionalSms(toPhone: string, messageBody: string) {
  const sid = (globalThis as any).Deno?.env?.get("TWILIO_ACCOUNT_SID");
  const token = (globalThis as any).Deno?.env?.get("TWILIO_AUTH_TOKEN");
  const from = (globalThis as any).Deno?.env?.get("TWILIO_FROM_NUMBER");
  if (!sid || !token || !from || !toPhone) return { sent: false, skipped: true };

  const cleanedPhone = toPhone.replace(/[^\d+]/g, "");
  const normalizedPhone = cleanedPhone.startsWith("+")
    ? cleanedPhone
    : cleanedPhone.length === 10
      ? `+91${cleanedPhone}`
      : `+${cleanedPhone}`;

  const body = new URLSearchParams({
    To: normalizedPhone,
    From: from,
    Body: messageBody,
  });

  const resp = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    }
  );
  return { sent: resp.ok, status: resp.status };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const body = await req.json().catch(() => null);
    const bookingId = body?.bookingId;
    const priestUserId = body?.priestUserId || null;

    if (!bookingId || typeof bookingId !== "string") {
      return new Response(JSON.stringify({ error: "Missing bookingId" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const supabaseUrl = (globalThis as any).Deno?.env?.get("SUPABASE_URL")!;
    const serviceRoleKey = (globalThis as any).Deno?.env?.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = (globalThis as any).Deno?.env?.get("SUPABASE_ANON_KEY")!;

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userError,
    } = await callerClient.auth.getUser();
    if (userError || !user) {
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
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { error: updateError } = await supabaseAdmin
      .from("puja_bookings")
      .update({ assigned_priest_id: priestUserId || null, updated_at: new Date().toISOString() })
      .eq("id", bookingId);

    if (updateError) {
      console.error("[assign-priest] update error", updateError);
      return new Response(JSON.stringify({ error: "Failed to update booking" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    if (priestUserId) {
      const [{ data: priestProfile }, { data: authUserRes }, { data: booking }] = await Promise.all([
        supabaseAdmin.from("profiles").select("full_name, phone, official_socials_followed").eq("user_id", priestUserId).maybeSingle(),
        supabaseAdmin.auth.admin.getUserById(priestUserId).catch(() => ({ data: { user: null } })),
        supabaseAdmin
          .from("puja_bookings")
          .select("id, user_id, devotee_name, devotee_gotra, booking_date, booking_time, pujas(name)")
          .eq("id", bookingId)
          .maybeSingle(),
      ]);

      const priestName = priestProfile?.full_name || "Acharya";
      const priestEmail =
        (priestProfile as any)?.email ||
        (priestProfile?.official_socials_followed as any)?._details?.email ||
        authUserRes?.user?.email ||
        null;
      const priestPhone = priestProfile?.phone || authUserRes?.user?.phone || null;

      const pujaTitle = (booking as any)?.pujas?.name || "Sacred Puja";
      const devoteeName = booking?.devotee_name || "Devotee";
      const gotraSuffix = booking?.devotee_gotra ? ` (Gotra: ${booking.devotee_gotra})` : "";
      const bookingWhen = `${booking?.booking_date || ""} at ${booking?.booking_time || ""}`.trim();
      const notifBody = `${pujaTitle} for ${devoteeName}${gotraSuffix} on ${bookingWhen}.`;

      // 1. In-App Notification for Priest + Devotee
      const notificationRows: any[] = [
        {
          user_id: priestUserId,
          role: "priest",
          title: "New Puja Assignment 🙏",
          message: notifBody,
          type: "booking",
          metadata: { booking_id: bookingId, url: "/priest" },
        },
      ];
      if (booking?.user_id) {
        notificationRows.push({
          user_id: booking.user_id,
          role: "user",
          title: "Acharya Assigned to Your Puja",
          message: `${priestName} has been assigned for your ${pujaTitle} on ${bookingWhen}.`,
          type: "booking",
          metadata: { booking_id: bookingId, url: "/dashboard/bookings" },
        });
      }
      await supabaseAdmin.from("notifications").insert(notificationRows).catch((nErr) => {
        console.warn("[assign-priest] in-app notification insert warning:", nErr);
      });

      // 2. Web Push Notification to Priest's & Devotee's Phones/Browsers
      const pushTargets = [priestUserId];
      try {
        await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceRoleKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_ids: pushTargets,
            title: "New Puja Assignment 🙏",
            body: notifBody,
            type: "booking",
            data: { url: "/priest", booking_id: bookingId },
          }),
        });
      } catch (pushErr) {
        console.warn("[assign-priest] phone push notification failed:", pushErr);
      }

      // 3. Optional SMS notification to Priest's Phone (if Twilio env is configured)
      if (priestPhone) {
        try {
          await sendOptionalSms(
            priestPhone,
            `Kailash Mahadev Temple: New Puja Assigned — ${notifBody} Check /priest portal.`
          );
        } catch (smsErr) {
          console.warn("[assign-priest] SMS warning:", smsErr);
        }
      }

      // 4. Email Notification to Priest
      if (priestEmail) {
        try {
          const subject = `New Puja Assignment — ${bookingId.slice(0, 8).toUpperCase()}`;
          const react = PriestAssignedEmail({
            recipientName: priestName,
            priestName,
            pujaName: pujaTitle,
          });
          await sendEmail({
            to: priestEmail,
            subject,
            react,
            previewText: notifBody,
            templateName: "priest_assigned",
            supabaseClient: supabaseAdmin,
          });
        } catch (emailErr) {
          console.error("[assign-priest] failed to send email", emailErr);
        }
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err: any) {
    console.error("[assign-priest] error", err);
    return new Response(JSON.stringify({ error: "Server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
