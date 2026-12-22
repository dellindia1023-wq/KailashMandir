import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  isLocalViteOrigin,
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export interface VisitorStats {
  totalVisitors: number;
  realVisits: number;
  todayVisits: number;
  baseOffset: number;
  lastVisitDate: string;
  geometricTerm?: number;
  nextGeometricTerm?: number;
}

export const GEOMETRIC_BASE_START = 100;
export const GEOMETRIC_EPOCH_MS = Date.UTC(2026, 11, 1, 0, 0, 0);
export const GEOMETRIC_STAGE_INTERVAL_DAYS = 7;

export function computeGeometricProgressionOffset(nowMs = Date.now()): {
  stage: number;
  currentTerm: number;
  nextTerm: number;
  automaticTotal: number;
} {
  const daysElapsed = Math.max(0, (nowMs - GEOMETRIC_EPOCH_MS) / (1000 * 60 * 60 * 24));
  const stage = Math.min(10, Math.floor(daysElapsed / GEOMETRIC_STAGE_INTERVAL_DAYS));
  const stageFraction =
    (daysElapsed % GEOMETRIC_STAGE_INTERVAL_DAYS) / GEOMETRIC_STAGE_INTERVAL_DAYS;
  const currentTerm = GEOMETRIC_BASE_START * Math.pow(2, stage); // 100, 200, 400, 800...
  const nextTerm = currentTerm * 2;
  const automaticTotal = Math.round(currentTerm + (nextTerm - currentTerm) * stageFraction);
  return { stage, currentTerm, nextTerm, automaticTotal };
}

function withGeometricProgress(raw: Omit<VisitorStats, "geometricTerm" | "nextGeometricTerm">): VisitorStats {
  const gp = computeGeometricProgressionOffset();
  return {
    ...raw,
    totalVisitors: raw.baseOffset + gp.automaticTotal + raw.realVisits,
    geometricTerm: gp.currentTerm,
    nextGeometricTerm: gp.nextTerm,
  };
}

const DEFAULT_BASE_OFFSET = 912;
const LAST_VISIT_AT_KEY = "km_visit_last_at_v2";
const LOCAL_STATS_KEY = "km_visitor_local_stats_v2";
const CAMPAIGN_COUNTER_SLUG = "site-visitor-counter-global";
const VISIT_COOLDOWN_MS = 5000;
const LIVE_REFRESH_INTERVAL_MS = 30000;

export function getIstDateIso(): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utcMs + 5.5 * 3600 * 1000);
  return ist.toISOString().split("T")[0];
}

export function getIstFormattedDate(dateStr?: string): string {
  const d = dateStr ? new Date(`${dateStr}T00:00:00+05:30`) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  }
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

let cachedStats: VisitorStats | null = null;
let inflightPromise: Promise<VisitorStats> | null = null;
const listeners = new Set<(stats: VisitorStats) => void>();

function notifyListeners(next: VisitorStats) {
  cachedStats = next;
  listeners.forEach((cb) => cb(next));
}

function readLocalStats(istToday: string): VisitorStats | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(LOCAL_STATS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VisitorStats>;
    if (typeof parsed.realVisits !== "number") return null;
    const baseOffset = Number(parsed.baseOffset ?? DEFAULT_BASE_OFFSET);
    const realVisits = Math.max(0, Number(parsed.realVisits ?? 0));
    const todayVisits = parsed.lastVisitDate === istToday ? Math.max(0, Number(parsed.todayVisits ?? 0)) : 0;
    return {
      totalVisitors: baseOffset + realVisits,
      realVisits,
      todayVisits,
      baseOffset,
      lastVisitDate: istToday,
    };
  } catch {
    return null;
  }
}

function writeLocalStats(stats: VisitorStats): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(stats));
    }
  } catch {
    // Ignore storage quota / restricted context errors
  }
}

function shouldCountThisMount(): boolean {
  try {
    if (typeof window === "undefined" || !window.sessionStorage) return true;
    const last = Number(window.sessionStorage.getItem(LAST_VISIT_AT_KEY) || "0");
    return Date.now() - last > VISIT_COOLDOWN_MS;
  } catch {
    return true;
  }
}

function markVisitCounted(): void {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(LAST_VISIT_AT_KEY, String(Date.now()));
    }
  } catch {
    // Ignore storage errors
  }
}

async function fetchFromFallbackCampaignRow(istToday: string, shouldIncrement: boolean): Promise<VisitorStats | null> {
  try {
    const { data: campRow, error } = await supabase
      .from("campaigns")
      .select("id, content, analytics")
      .eq("slug", CAMPAIGN_COUNTER_SLUG)
      .maybeSingle();

    if (error) return null;

    const content = ((campRow as any)?.content || {}) as Record<string, any>;
    const analytics = ((campRow as any)?.analytics || {}) as Record<string, any>;

    const baseOffset = Number(content.base_offset ?? DEFAULT_BASE_OFFSET);
    const dbRealVisits = Number(analytics.impressions ?? content.real_visits ?? 0);
    const prevDate = String(content.last_visit_date || istToday);
    const dbTodayVisits = prevDate === istToday ? Number(content.today_visits ?? 0) : 0;

    if (shouldIncrement) {
      // Only try persisting directly when authenticated as admin; anon falls through to /api/visitors or local tracker
      const nextReal = dbRealVisits + 1;
      const nextToday = dbTodayVisits + 1;
      const payload = {
        name: "Site Visitor Counter",
        slug: CAMPAIGN_COUNTER_SLUG,
        type: "site_visitor_counter",
        status: "running",
        priority: 999,
        is_active: true,
        locations: [],
        targeting_rules: { internal_stats_store: true },
        content: {
          base_offset: baseOffset,
          real_visits: nextReal,
          today_visits: nextToday,
          last_visit_date: istToday,
        },
        analytics: {
          impressions: nextReal,
          clicks: nextToday,
          conversions: 0,
          donation_amount: 0,
          booking_count: 0,
        },
        updated_at: new Date().toISOString(),
      };

      let writeSucceeded = false;
      if ((campRow as any)?.id) {
        const { error: upErr } = await supabase.from("campaigns").update(payload as any).eq("id", (campRow as any).id);
        writeSucceeded = !upErr;
      } else {
        const { error: insErr } = await supabase.from("campaigns").insert(payload as any);
        writeSucceeded = !insErr;
      }

      if (writeSucceeded) {
        const persisted: VisitorStats = {
          totalVisitors: baseOffset + nextReal,
          realVisits: nextReal,
          todayVisits: nextToday,
          baseOffset,
          lastVisitDate: istToday,
        };
        writeLocalStats(persisted);
        return persisted;
      }
    }

    if (campRow) {
      return {
        totalVisitors: baseOffset + dbRealVisits,
        realVisits: dbRealVisits,
        todayVisits: dbTodayVisits,
        baseOffset,
        lastVisitDate: istToday,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function syncVisitorStats(options?: { readOnly?: boolean }): Promise<VisitorStats> {
  if (!options?.readOnly && cachedStats) return cachedStats;
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    const istToday = getIstDateIso();
    const isNewVisit = !options?.readOnly && shouldCountThisMount();

    try {
      // 1. Primary: Supabase SECURITY DEFINER RPC (works for both anon & authenticated once SQL migration runs)
      const rpcName = isNewVisit ? "record_site_visit" : "get_site_visitor_stats";
      const rpcArgs = isNewVisit ? { p_is_new_visit: true } : undefined;

      if (!isOptionalEndpointMissing(`rpc:${rpcName}`)) {
        const { data, error } = await (supabase.rpc as any)(rpcName, rpcArgs);
        if (!error && data) {
          const row = Array.isArray(data) ? data[0] : data;
          if (row) {
            if (isNewVisit) markVisitCounted();
            const baseOffset = Number(row.base_offset ?? DEFAULT_BASE_OFFSET);
            const realVisits = Number(row.real_visits ?? 0);
            const resolved = withGeometricProgress({
              totalVisitors: baseOffset + realVisits,
              realVisits,
              todayVisits: Number(row.today_visits ?? 0),
              baseOffset,
              lastVisitDate: String(row.last_visit_date || istToday),
            });
            writeLocalStats(resolved);
            cachedStats = resolved;
            return resolved;
          }
        } else if (error) {
          markOptionalEndpointMissingIf404(`rpc:${rpcName}`, error);
        }
      }

      // 2. Direct table read check in case get_site_visitor_stats RPC is absent
      if (!isOptionalEndpointMissing("table:site_visitor_stats")) {
        const { data: tableData, error: tableError } = await (supabase.from("site_visitor_stats" as any) as any)
          .select("*")
          .eq("id", "global")
          .maybeSingle();

        if (!tableError && tableData) {
          const baseOffset = Number(tableData.base_offset ?? DEFAULT_BASE_OFFSET);
          const realVisits = Number(tableData.real_visits ?? 0);
          const resolved = withGeometricProgress({
            totalVisitors: baseOffset + realVisits,
            realVisits,
            todayVisits: tableData.last_visit_date === istToday ? Number(tableData.today_visits ?? 0) : 0,
            baseOffset,
            lastVisitDate: String(tableData.last_visit_date || istToday),
          });
          writeLocalStats(resolved);
          cachedStats = resolved;
          return resolved;
        } else if (tableError) {
          markOptionalEndpointMissingIf404("table:site_visitor_stats", tableError);
        }
      }

      // 3. Serverless Vercel API fallback (/api/visitors) — skip on localhost Vite dev (no /api serverless proxy)
      if (
        typeof fetch !== "undefined" &&
        typeof window !== "undefined" &&
        !window.location.hostname.includes("vitest") &&
        !isLocalViteOrigin() &&
        !isOptionalEndpointMissing("api:visitors")
      ) {
        try {
          const resp = await fetch("/api/visitors", {
            method: isNewVisit ? "POST" : "GET",
            headers: { "Content-Type": "application/json" },
          });
          if (resp.status === 404) {
            markOptionalEndpointMissingIf404("api:visitors", { status: 404 });
          } else if (resp.ok) {
            const ct = resp.headers.get("content-type") || "";
            if (ct.includes("application/json")) {
              const apiData = await resp.json();
              if (typeof apiData?.totalVisitors === "number") {
                if (isNewVisit) markVisitCounted();
                const baseOffset = Number(apiData.baseOffset ?? DEFAULT_BASE_OFFSET);
                const realVisits = Number(apiData.realVisits ?? 0);
                const resolved = withGeometricProgress({
                  totalVisitors: Number(apiData.totalVisitors),
                  realVisits,
                  todayVisits: Number(apiData.todayVisits ?? 0),
                  baseOffset,
                  lastVisitDate: String(apiData.lastVisitDate || istToday),
                });
                writeLocalStats(resolved);
                cachedStats = resolved;
                return resolved;
              }
            }
          }
        } catch {
          // Ignore in pure Vite dev without /api proxy
        }
      }

      // 4. Existing Supabase `campaigns` counter fallback (persists directly when authenticated admin visits, or reads DB baseline)
      const campStats = await fetchFromFallbackCampaignRow(istToday, isNewVisit);
      if (campStats && (!isNewVisit || campStats.realVisits > 0)) {
        // Merge un-synced local delta only if local tracker has newer visits when anonymous write failed
        const local = readLocalStats(istToday);
        const baseOffset = campStats.baseOffset;
        const localReal = local?.realVisits ?? 0;
        const effectiveReal = isNewVisit
          ? Math.max(campStats.realVisits, localReal + 1)
          : Math.max(campStats.realVisits, localReal);
        const effectiveToday = isNewVisit
          ? Math.max(campStats.todayVisits, (local?.todayVisits ?? 0) + 1)
          : Math.max(campStats.todayVisits, local?.todayVisits ?? 0);

        if (isNewVisit) markVisitCounted();
        const merged = withGeometricProgress({
          totalVisitors: baseOffset + effectiveReal,
          realVisits: effectiveReal,
          todayVisits: effectiveToday,
          baseOffset,
          lastVisitDate: istToday,
        });
        writeLocalStats(merged);
        cachedStats = merged;
        return merged;
      }
    } catch {
      // Safe fallback handled below
    }

    // 5. Persistent cumulative tracker across visits when DB endpoints are unreachable in local dev
    const existingLocal = readLocalStats(istToday);
    const nextReal = (existingLocal?.realVisits ?? 0) + (isNewVisit ? 1 : 0);
    const nextToday = (existingLocal?.todayVisits ?? 0) + (isNewVisit ? 1 : 0);
    if (isNewVisit) markVisitCounted();
    const resolvedFallback = withGeometricProgress({
      totalVisitors: DEFAULT_BASE_OFFSET + nextReal,
      realVisits: nextReal,
      todayVisits: nextToday,
      baseOffset: DEFAULT_BASE_OFFSET,
      lastVisitDate: istToday,
    });
    writeLocalStats(resolvedFallback);
    cachedStats = resolvedFallback;
    return resolvedFallback;
  })();

  const result = await inflightPromise;
  inflightPromise = null;
  notifyListeners(result);
  return result;
}

export function useVisitorCounter() {
  const [stats, setStats] = useState<VisitorStats>(
    () =>
      cachedStats ??
      withGeometricProgress(
        readLocalStats(getIstDateIso()) ?? {
          totalVisitors: DEFAULT_BASE_OFFSET,
          realVisits: 0,
          todayVisits: 0,
          baseOffset: DEFAULT_BASE_OFFSET,
          lastVisitDate: getIstDateIso(),
        }
      )
  );
  const [loading, setLoading] = useState(!cachedStats);

  useEffect(() => {
    let active = true;
    const listener = (next: VisitorStats) => {
      if (active) {
        setStats(next);
        setLoading(false);
      }
    };
    listeners.add(listener);

    void syncVisitorStats().then((next) => {
      if (active) {
        setStats(next);
        setLoading(false);
      }
    });

    // Periodically refresh live count from database so ongoing visits appear without page reload
    const interval = setInterval(() => {
      void syncVisitorStats({ readOnly: true });
    }, LIVE_REFRESH_INTERVAL_MS);

    // Sync across open tabs in the same browser automatically
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_STATS_KEY && e.newValue && active) {
        try {
          const parsed = JSON.parse(e.newValue) as VisitorStats;
          if (typeof parsed.totalVisitors === "number") {
            cachedStats = parsed;
            setStats(parsed);
          }
        } catch {
          // Ignore malformed JSON
        }
      }
    };
    window.addEventListener("storage", onStorage);

    return () => {
      active = false;
      listeners.delete(listener);
      clearInterval(interval);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return { stats, loading };
}
