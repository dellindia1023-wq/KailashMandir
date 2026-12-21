import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  dispatchPhoneNotification,
  fetchNotificationRules,
  getCurrentIstDateTime,
} from "@/lib/templeNotifications";

const DAILY_PUJA_NOTIF_KEY = "km_daily_puja_notif_ist_date";
const LIVE_STREAM_NOTIF_KEY = "km_live_darshan_notif_ts";

/**
 * Global Realtime + Schedule Phone Notification Bridge.
 * Delivers genuine OS / Phone notifications via Service Worker showNotification()
 * for Priests, Devotees, and Admins according to DB notification rules.
 */
export function GlobalPhoneNotificationBridge() {
  const { user } = useAuth();
  const [userRole, setUserRole] = useState<string>("devotee");
  const lastLiveStateRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setUserRole("devotee");
      return;
    }
    let active = true;
    void supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (!active || !data || data.length === 0) return;
        const roles = data.map((r) => String(r.role));
        if (roles.includes("super_admin") || roles.includes("admin")) {
          setUserRole("admin");
        } else if (roles.includes("priest")) {
          setUserRole("priest");
        } else {
          setUserRole("devotee");
        }
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  // 1. User-specific Realtime DB notification -> Phone OS Push
  useEffect(() => {
    if (!user?.id) return;

    let channel: any | null = null;
    try {
      channel = supabase
        .channel(`global-phone-notifs-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              title?: string;
              message?: string;
              metadata?: { target_url?: string; send_phone_push?: boolean };
            };
            if (!row?.title) return;
            if (row.metadata?.send_phone_push === false) return;

            const defaultUrl =
              userRole === "priest"
                ? "/priest"
                : userRole === "admin"
                ? "/admin"
                : "/dashboard/notifications";

            void dispatchPhoneNotification({
              title: row.title,
              body: row.message || "",
              url: row.metadata?.target_url || defaultUrl,
              tag: row.id ? `notif-${row.id}` : undefined,
            });
          }
        );

      channel.subscribe();
    } catch {
      channel = null;
    }

    return () => {
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user?.id, userRole]);

  // 2. Live Darshan Started Global Broadcast Alert
  useEffect(() => {
    let channel: any | null = null;
    try {
      channel = supabase
        .channel("global-live-darshan-alerts")
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "live_stream_settings",
          },
          async (payload) => {
            const next = payload.new as {
              is_live?: boolean;
              manual_live?: boolean;
              manual_override?: boolean;
            };
            const nowLive = Boolean(next?.is_live || (next?.manual_override && next?.manual_live));
            const prevLive = lastLiveStateRef.current;
            lastLiveStateRef.current = nowLive;

            if (!nowLive || prevLive === true) return;

            try {
              const lastSent = Number(localStorage.getItem(LIVE_STREAM_NOTIF_KEY) || 0);
              if (Date.now() - lastSent < 10 * 60 * 1000) return;

              const rules = await fetchNotificationRules();
              const rule = rules.find((r) => r.rule_key === "darshan_live_started");
              if (!rule || !rule.is_enabled || !rule.send_phone_push) return;

              const sent = await dispatchPhoneNotification({
                title: rule.title_template,
                body: rule.body_template,
                url: rule.target_url || "/live-darshan",
                tag: `live-darshan-${new Date().toISOString().slice(0, 13)}`,
              });
              if (sent) {
                localStorage.setItem(LIVE_STREAM_NOTIF_KEY, String(Date.now()));
              }
            } catch {
              // ignore storage errors
            }
          }
        );

      channel.subscribe();
    } catch {
      channel = null;
    }

    return () => {
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  // 3. Daily Online Puja Reminder Rule (IST Scheduled Time)
  useEffect(() => {
    const checkDailyRule = async () => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (window.Notification.permission !== "granted") return;

      try {
        const { dateIso, hhmm } = getCurrentIstDateTime();
        if (localStorage.getItem(DAILY_PUJA_NOTIF_KEY) === dateIso) return;

        const rules = await fetchNotificationRules();
        const rule = rules.find((r) => r.rule_key === "daily_online_puja");
        if (!rule || !rule.is_enabled || !rule.send_phone_push) return;

        if (rule.target_role === "priest" && userRole !== "priest") return;
        if (rule.target_role === "admin" && userRole !== "admin") return;

        const sched = rule.schedule_time_ist || "07:00";
        if (hhmm >= sched) {
          const sent = await dispatchPhoneNotification({
            title: rule.title_template,
            body: rule.body_template,
            url: rule.target_url || "/online-puja",
            tag: `daily-online-puja-${dateIso}`,
          });
          if (sent) {
            localStorage.setItem(DAILY_PUJA_NOTIF_KEY, dateIso);
          }
        }
      } catch {
        // non-fatal
      }
    };

    void checkDailyRule();
    const timer = window.setInterval(() => {
      void checkDailyRule();
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [userRole]);

  return null;
}

export default GlobalPhoneNotificationBridge;
