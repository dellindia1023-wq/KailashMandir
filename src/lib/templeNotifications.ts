import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type NotificationTargetRole = "all" | "devotee" | "priest" | "admin";

export interface TempleNotificationRule {
  id?: string;
  rule_key: string;
  title_template: string;
  body_template: string;
  target_role: NotificationTargetRole;
  target_url: string;
  schedule_time_ist?: string | null;
  is_enabled: boolean;
  send_phone_push: boolean;
  updated_at?: string;
}

const RULES_SWR_KEY = "km_notification_rules_v1";
const RULES_CAMPAIGN_SLUG = "temple-notification-rules-cms";
const supabaseAny = supabase as any;

export const DEFAULT_NOTIFICATION_RULES: TempleNotificationRule[] = [
  {
    rule_key: "daily_online_puja",
    title_template: "🪔 Aaj Ki Online Puja & Jal Abhishek Karein",
    body_template:
      "Har Har Mahadev! Baba Kailash Mahadev par rozana Jal Snan aur 14-Step Vedic Puja arpit karein.",
    target_role: "devotee",
    target_url: "/online-puja",
    schedule_time_ist: "07:00",
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "darshan_live_started",
    title_template: "📺 Baba Kailash Mahadev Live Darshan Shuru Ho Gaya Hai!",
    body_template:
      "Garbhagriha se 24x7 Live Darshan aur Aarti ab shuru ho chuki hai. Abhi darshan karein.",
    target_role: "all",
    target_url: "/live-darshan",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "puja_booked_devotee",
    title_template: "✅ Aapki Puja Book Ho Gayi Hai",
    body_template:
      "Aapki {{puja_name}} booking confirm ho gayi hai. Sankalp {{booking_date}} ko hoga.",
    target_role: "devotee",
    target_url: "/dashboard/bookings",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "puja_booked_admin",
    title_template: "🔔 Nayi Puja Booking Prapt Hui",
    body_template: "{{devotee_name}} ne {{booking_date}} ke liye {{puja_name}} book ki hai.",
    target_role: "admin",
    target_url: "/admin/bookings",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "priest_assigned_priest",
    title_template: "🙏 Nayi Puja Aapko Assign Hui Hai",
    body_template:
      "{{puja_name}} ({{booking_date}}) ke liye aapko Pandit Ji niyukt kiya gaya hai. Sankalp parchee dekhein.",
    target_role: "priest",
    target_url: "/priest",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "priest_assigned_devotee",
    title_template: "🔱 Pandit Ji Niyukt Ho Gaye Hain",
    body_template: "Aapki {{puja_name}} ke liye {{priest_name}} ko niyukt kar diya gaya hai.",
    target_role: "devotee",
    target_url: "/dashboard/bookings",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "puja_completed_devotee",
    title_template: "✨ Aapki Puja & Sankalp Sampann Hua",
    body_template:
      "{{puja_name}} ka Vedic Sankalp poorn ho chuka hai. Dashboard par darshan aur aashirwad dekhein.",
    target_role: "devotee",
    target_url: "/dashboard/bookings",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
  {
    rule_key: "donation_confirmed",
    title_template: "🙏 Seva Daan Sweekar Kiya Gaya",
    body_template:
      "Shri Kailash Mahadev Mandir Seva mein ₹{{amount}} sahyog ke liye dhanyavaad. Digital Receipt dekhein.",
    target_role: "devotee",
    target_url: "/dashboard/donations",
    schedule_time_ist: null,
    is_enabled: true,
    send_phone_push: true,
  },
];

async function readRulesCampaignStore(): Promise<TempleNotificationRule[] | null> {
  try {
    const { data, error } = await supabase
      .from("campaigns")
      .select("content")
      .eq("slug", RULES_CAMPAIGN_SLUG)
      .maybeSingle();
    if (error) return null;
    const rows = (data as any)?.content?.data;
    return Array.isArray(rows) ? (rows as TempleNotificationRule[]) : null;
  } catch {
    return null;
  }
}

async function writeRulesCampaignStore(rules: TempleNotificationRule[], userId?: string | null) {
  const nowIso = new Date().toISOString();
  const { data: existing } = await supabase
    .from("campaigns")
    .select("id")
    .eq("slug", RULES_CAMPAIGN_SLUG)
    .maybeSingle();

  const payload = {
    name: "Temple Notification Rules CMS",
    slug: RULES_CAMPAIGN_SLUG,
    type: "sanctum_cms_config",
    status: "paused",
    priority: 1,
    is_active: false,
    locations: [],
    targeting_rules: { internal_notification_cms: true },
    content: { data: rules },
    ctas: [],
    updated_by: userId || null,
    updated_at: nowIso,
  };

  if (existing?.id) {
    await supabaseAny.from("campaigns").update(payload).eq("id", existing.id);
    return;
  }

  await supabaseAny.from("campaigns").insert({
    ...payload,
    created_by: userId || null,
    created_at: nowIso,
  });
}

export function renderNotificationTemplate(
  template: string,
  vars: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = vars[key];
    return val === null || val === undefined ? "" : String(val);
  });
}

export function formatRuleKeyLabel(ruleKey: string): string {
  const labels: Record<string, string> = {
    daily_online_puja: "Daily Online Puja Reminder",
    darshan_live_started: "Live Darshan Started Alert",
    puja_booked_devotee: "Puja Booked (Devotee)",
    puja_booked_admin: "New Booking (Admin)",
    priest_assigned_priest: "Puja Assigned (Priest Phone Alert)",
    priest_assigned_devotee: "Pandit Assigned (Devotee)",
    puja_completed_devotee: "Puja / Sankalp Completed (Devotee)",
    donation_confirmed: "Donation Seva Receipt Alert",
  };
  return labels[ruleKey] || ruleKey;
}

function mergeWithDefaultRules(rows: TempleNotificationRule[]): TempleNotificationRule[] {
  const byKey = new Map(rows.map((r) => [r.rule_key, r]));
  return DEFAULT_NOTIFICATION_RULES.map((def) => {
    const dbRow = byKey.get(def.rule_key);
    return dbRow ? { ...def, ...dbRow } : def;
  });
}

export async function fetchNotificationRules(): Promise<TempleNotificationRule[]> {
  const cached = readSwrCache<TempleNotificationRule[]>(RULES_SWR_KEY);
  try {
    if (!isOptionalEndpointMissing("table:temple_notification_rules")) {
      const { data, error } = await supabaseAny
        .from("temple_notification_rules")
        .select("*")
        .order("rule_key", { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        const merged = mergeWithDefaultRules(data as TempleNotificationRule[]);
        writeSwrCache(RULES_SWR_KEY, merged);
        return merged;
      } else if (error) {
        markOptionalEndpointMissingIf404("table:temple_notification_rules", error);
      }
    }
  } catch {
    // Fallback below
  }

  const campRules = await readRulesCampaignStore();
  if (campRules && campRules.length > 0) {
    const merged = mergeWithDefaultRules(campRules);
    writeSwrCache(RULES_SWR_KEY, merged);
    return merged;
  }

  return cached && cached.length > 0 ? cached : DEFAULT_NOTIFICATION_RULES;
}

export async function saveNotificationRule(
  rule: TempleNotificationRule,
  userId?: string | null
): Promise<TempleNotificationRule[]> {
  const cleanRule: TempleNotificationRule = {
    rule_key: rule.rule_key,
    title_template: rule.title_template.trim(),
    body_template: rule.body_template.trim(),
    target_role: rule.target_role,
    target_url: rule.target_url.trim() || "/dashboard",
    schedule_time_ist: rule.schedule_time_ist?.trim() || null,
    is_enabled: rule.is_enabled,
    send_phone_push: rule.send_phone_push,
    updated_at: new Date().toISOString(),
  };

  let primaryOk = false;
  try {
    const { error } = await supabaseAny
      .from("temple_notification_rules")
      .upsert(
        {
          ...cleanRule,
          updated_by: userId || null,
        },
        { onConflict: "rule_key" }
      );
    if (!error) {
      primaryOk = true;
    } else if (!isMissingRelationError(error)) {
      throw error;
    }
  } catch (err) {
    if (!isMissingRelationError(err)) {
      throw err;
    }
  }

  const current = await fetchNotificationRules();
  const nextList = current.map((item) =>
    item.rule_key === cleanRule.rule_key ? { ...item, ...cleanRule } : item
  );

  if (!primaryOk) {
    await writeRulesCampaignStore(nextList, userId);
  } else {
    try {
      await writeRulesCampaignStore(nextList, userId);
    } catch {
      // non-fatal mirror
    }
  }

  writeSwrCache(RULES_SWR_KEY, nextList);
  return nextList;
}

/**
 * Dispatches a genuine OS/Phone notification via active ServiceWorker registration
 * (required on Android Chrome & installed PWAs), falling back to window.Notification on desktop.
 */
export async function dispatchPhoneNotification(options: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (window.Notification.permission !== "granted") return false;

  const icon = "/icons/icon-192x192.png?v=7";
  const badge = "/icons/icon-192x192.png?v=7";
  const targetUrl = options.url || "/";
  const tag = options.tag || `kailash-${Date.now()}`;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await Promise.race<ServiceWorkerRegistration | null>([
        navigator.serviceWorker.ready,
        new Promise((resolve) => window.setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(options.title, {
          body: options.body,
          icon,
          badge,
          tag,
          vibrate: [160, 80, 160],
          data: { url: targetUrl },
        } as NotificationOptions);
        return true;
      }
    }
  } catch {
    // Fallback below
  }

  try {
    const n = new window.Notification(options.title, {
      body: options.body,
      icon,
      badge,
      tag,
    });
    n.onclick = () => {
      window.focus();
      if (targetUrl && targetUrl !== window.location.pathname) {
        window.location.assign(targetUrl);
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestPhoneNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (window.Notification.permission === "granted") {
    return "granted";
  }
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

export async function sendRoleScopedAppNotification(params: {
  userId: string;
  role: NotificationTargetRole;
  title: string;
  message: string;
  type: "booking" | "payment" | "reminder" | "system";
  targetUrl?: string;
  metadata?: Record<string, unknown>;
  sendPhonePush?: boolean;
}) {
  const { error } = await supabase.from("notifications").insert({
    user_id: params.userId,
    role: params.role === "all" ? "user" : params.role === "devotee" ? "user" : params.role,
    title: params.title,
    message: params.message,
    type: params.type,
    metadata: {
      ...(params.metadata || {}),
      target_url: params.targetUrl || "/dashboard",
      send_phone_push: params.sendPhonePush !== false,
    },
  });

  if (error) {
    console.warn("Could not insert in-app notification:", error.message);
  }

  if (params.sendPhonePush !== false) {
    try {
      await supabase.functions.invoke("send-push-notification", {
        body: {
          user_ids: [params.userId],
          title: params.title,
          body: params.message,
          type: params.type,
          data: { url: params.targetUrl || "/dashboard", ...(params.metadata || {}) },
        },
      });
    } catch {
      // Edge push optional when client is listening via Realtime
    }
  }
}

/**
 * Triggers rule-based notifications (checking DB toggle & customizable text templates).
 */
export async function triggerRuleNotification(params: {
  ruleKey: string;
  userIds: string[];
  vars?: Record<string, string | number | null | undefined>;
  type?: "booking" | "payment" | "reminder" | "system";
  metadata?: Record<string, unknown>;
}) {
  const rules = await fetchNotificationRules();
  const rule = rules.find((r) => r.rule_key === params.ruleKey);
  if (!rule || !rule.is_enabled) return;

  const title = renderNotificationTemplate(rule.title_template, params.vars || {});
  const message = renderNotificationTemplate(rule.body_template, params.vars || {});

  const uniqueUserIds = Array.from(new Set(params.userIds.filter(Boolean)));
  await Promise.all(
    uniqueUserIds.map((uid) =>
      sendRoleScopedAppNotification({
        userId: uid,
        role: rule.target_role,
        title,
        message,
        type: params.type || "booking",
        targetUrl: rule.target_url,
        metadata: { ...(params.metadata || {}), rule_key: rule.rule_key },
        sendPhonePush: rule.send_phone_push,
      })
    )
  );
}

/**
 * Admin instant broadcast across all users or a specific role ('devotee' | 'priest' | 'admin' | 'all')
 */
export async function broadcastAdminNotification(params: {
  targetRole: NotificationTargetRole;
  title: string;
  message: string;
  targetUrl?: string;
  sendPhonePush?: boolean;
}): Promise<{ recipientCount: number }> {
  let targetUserIds: string[] = [];

  if (params.targetRole === "all" || params.targetRole === "devotee") {
    const { data: profiles } = await supabase.from("profiles").select("user_id").limit(500);
    if (profiles) {
      targetUserIds.push(...profiles.map((p) => p.user_id).filter(Boolean));
    }
  }

  if (params.targetRole !== "all" && params.targetRole !== "devotee") {
    const dbRoles =
      params.targetRole === "admin" ? ["admin", "super_admin"] : [params.targetRole];
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("user_id")
      .in("role", dbRoles as any);
    if (roleRows) {
      targetUserIds = roleRows.map((r) => r.user_id).filter(Boolean);
    }
  }

  const uniqueIds = Array.from(new Set(targetUserIds));
  if (uniqueIds.length === 0) {
    return { recipientCount: 0 };
  }

  const roleValue =
    params.targetRole === "devotee" || params.targetRole === "all"
      ? "user"
      : params.targetRole;

  const rows = uniqueIds.map((uid) => ({
    user_id: uid,
    role: roleValue,
    title: params.title,
    message: params.message,
    type: "system",
    metadata: {
      target_url: params.targetUrl || "/dashboard",
      broadcast: true,
      send_phone_push: params.sendPhonePush !== false,
    },
  }));

  for (let i = 0; i < rows.length; i += 100) {
    await supabase.from("notifications").insert(rows.slice(i, i + 100));
  }

  if (params.sendPhonePush !== false && uniqueIds.length > 0) {
    try {
      await supabase.functions.invoke("send-push-notification", {
        body: {
          user_ids: uniqueIds.slice(0, 200),
          title: params.title,
          body: params.message,
          type: "system",
          data: { url: params.targetUrl || "/dashboard", broadcast: true },
        },
      });
    } catch {
      // Fallback handled cleanly by Realtime OS bridge for logged-in devices
    }
  }

  return { recipientCount: uniqueIds.length };
}

export function getCurrentIstDateTime(): { dateIso: string; hhmm: string } {
  const now = new Date();
  const istString = now.toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" });
  const [dateIso, timePart = "00:00:00"] = istString.split(" ");
  return { dateIso, hhmm: timePart.slice(0, 5) };
}
