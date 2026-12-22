import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";

export interface NewsletterSubscriber {
  id: string;
  email: string;
  name?: string | null;
  is_active: boolean;
  subscribed_at?: string | null;
  storage_source?: "newsletter_subscribers" | "campaigns";
}

export async function subscribeTempleUpdates(
  rawEmail: string,
  name?: string
): Promise<{ alreadySubscribed?: boolean; emailSent: boolean; source: string }> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid email address");
  }

  let savedSource = "newsletter_subscribers";
  let alreadySubscribed = false;

  // 1. Primary: Store subscriber cleanly in Supabase `newsletter_subscribers`
  const { error } = await (supabase.from("newsletter_subscribers" as any) as any).insert({
    email,
    name: name?.trim() || null,
    is_active: true,
  });

  if (error) {
    if (error.code === "23505" || String(error.message || "").toLowerCase().includes("duplicate")) {
      alreadySubscribed = true;
    } else if (!isMissingRelationError(error)) {
      throw error;
    } else {
      // Fallback: Call /api/subscribe (handles DB insert + welcome email via service role + Resend/SMTP)
      savedSource = "api";
    }
  }

  // 1b. If newsletter_subscribers table is missing in current DB, mirror directly into campaigns store too
  if (savedSource === "api") {
    try {
      const slug = `subscriber-${email.replace(/[^a-z0-9]/g, "-").slice(0, 40)}-${email.length}`;
      const { data: existingCamp } = await supabase
        .from("campaigns")
        .select("id")
        .eq("type", "newsletter_subscriber")
        .eq("slug", slug)
        .maybeSingle();

      if ((existingCamp as any)?.id) {
        alreadySubscribed = true;
        savedSource = "campaigns";
      } else {
        const { error: campInsErr } = await supabase.from("campaigns").insert({
          name: email,
          slug,
          type: "newsletter_subscriber",
          status: "running",
          priority: 999,
          is_active: true,
          locations: [],
          targeting_rules: { internal_subscriber_store: true },
          content: { email, name: name?.trim() || null },
          ctas: [],
        } as any);
        if (!campInsErr) savedSource = "campaigns";
      }
    } catch {
      // Ignore if /api/subscribe handles persistence next
    }
  }

  // 2. Dispatch Welcome Email ("You have subscribed") via Edge Function -> /api/subscribe fallback
  let emailSent = false;
  try {
    const { data: fnData, error: fnErr } = await supabase.functions.invoke("send-newsletter-email", {
      body: {
        action: "welcome",
        email,
        name: name?.trim() || null,
      },
    });
    if (!fnErr && (fnData?.sent || fnData?.ok)) {
      emailSent = true;
    }
  } catch {
    // Fallback to Vercel API route below
  }

  if (
    !emailSent &&
    typeof fetch !== "undefined" &&
    typeof window !== "undefined" &&
    !window.location.hostname.includes("vitest")
  ) {
    try {
      const resp = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name: name?.trim() || null }),
      });
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const json = await resp.json();
          emailSent = Boolean(json?.emailSent);
          alreadySubscribed = alreadySubscribed || Boolean(json?.alreadySubscribed);
          if (json?.source) savedSource = json.source;
        }
      }
    } catch {
      // Ignore network errors in pure offline Vite dev
    }
  }

  return { alreadySubscribed, emailSent, source: savedSource };
}

export async function fetchSubscribersAdmin(): Promise<NewsletterSubscriber[]> {
  const { data, error } = await (supabase.from("newsletter_subscribers" as any) as any)
    .select("*")
    .eq("is_active", true)
    .order("subscribed_at", { ascending: false });

  if (!error) {
    return ((data || []) as any[]).map((r) => ({ ...r, storage_source: "newsletter_subscribers" as const }));
  }

  if (!isMissingRelationError(error)) throw error;

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "newsletter_subscriber")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (campErr) throw campErr;

  return ((campData || []) as any[]).map((r) => ({
    id: r.id,
    email: String(r.content?.email || r.name || ""),
    name: r.content?.name ?? null,
    is_active: Boolean(r.is_active),
    subscribed_at: r.created_at ?? null,
    storage_source: "campaigns",
  }));
}

export async function removeSubscriberAdmin(
  sub: NewsletterSubscriber
): Promise<void> {
  if (sub.storage_source === "campaigns") {
    const { error } = await supabase
      .from("campaigns")
      .update({ is_active: false } as any)
      .eq("id", sub.id);
    if (error) throw error;
    return;
  }
  const { error } = await (supabase.from("newsletter_subscribers" as any) as any)
    .update({ is_active: false })
    .eq("id", sub.id);
  if (error) throw error;
}

export async function broadcastNoticeToSubscribers(notice: {
  id?: string;
  title: string;
  description: string;
  priority: "normal" | "important" | "urgent";
}): Promise<{ emailed: number; pushSent: boolean }> {
  let emailed = 0;
  let pushSent = false;

  // 1. Trigger Web Push Notification to subscribed devices (non-blocking)
  try {
    const { error: pushErr } = await supabase.functions.invoke("send-push-notification", {
      body: {
        title: `📢 ${notice.priority === "urgent" ? "URGENT: " : ""}${notice.title}`,
        body: notice.description.slice(0, 180),
        url: "/notice-board",
      },
    });
    if (!pushErr) pushSent = true;
  } catch {
    // Non-blocking
  }

  // 2. Dispatch Email Broadcast via Edge Function (`send-newsletter-email`) -> `/api/notify-subscribers` fallback
  try {
    const { data, error } = await supabase.functions.invoke("send-newsletter-email", {
      body: {
        action: "notice_broadcast",
        notice,
      },
    });
    if (!error && typeof data?.sentCount === "number") {
      emailed = data.sentCount;
      return { emailed, pushSent };
    }
  } catch {
    // Fall through to Vercel API route
  }

  if (typeof fetch !== "undefined" && typeof window !== "undefined" && !window.location.hostname.includes("vitest")) {
    try {
      const resp = await fetch("/api/notify-subscribers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notice }),
      });
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const json = await resp.json();
          emailed = Number(json?.sentCount ?? 0);
        }
      }
    } catch {
      // Ignore if /api is unavailable locally
    }
  }

  return { emailed, pushSent };
}
