import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";
import {
  isLocalViteOrigin,
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type LeaderboardScope = "agra" | "up" | "india" | "world";

export interface SadhanaGeoLocation {
  city: string;
  state: string;
  country: string;
}

export interface LeaderboardEntry {
  id: string;
  guest_id: string;
  name: string;
  city: string;
  state: string;
  country: string;
  malas_completed: number;
  total_chants: number;
  streak_days: number;
  last_chant_at: string;
}

export interface LeaderboardProfile {
  guestId: string;
  name: string;
  city: string;
  state: string;
  country: string;
}

const GUEST_ID_KEY = "km_sadhana_guest_id_v1";
const PROFILE_KEY = "km_sadhana_profile_v1";
const GEO_CACHE_KEY = "km_sadhana_geo_v1";
const CAMPAIGN_LB_SLUG = "sadhana-mandal-leaderboard-store";
const supabaseAny = supabase as any;

export const SEED_LEADERBOARD_ENTRIES: LeaderboardEntry[] = [
  {
    id: "seed-agra-1",
    guest_id: "seed-agra-1",
    name: "Pt. Raghavendra Sharma",
    city: "Agra",
    state: "Uttar Pradesh",
    country: "India",
    malas_completed: 21,
    total_chants: 2268,
    streak_days: 28,
    last_chant_at: "2026-12-22T06:00:00Z",
  },
  {
    id: "seed-agra-2",
    guest_id: "seed-agra-2",
    name: "Meera Upadhyay",
    city: "Agra",
    state: "Uttar Pradesh",
    country: "India",
    malas_completed: 14,
    total_chants: 1512,
    streak_days: 16,
    last_chant_at: "2026-12-22T05:30:00Z",
  },
  {
    id: "seed-agra-3",
    guest_id: "seed-agra-3",
    name: "Satyendra Chauhan",
    city: "Agra",
    state: "Uttar Pradesh",
    country: "India",
    malas_completed: 9,
    total_chants: 972,
    streak_days: 11,
    last_chant_at: "2026-12-21T19:00:00Z",
  },
  {
    id: "seed-up-1",
    guest_id: "seed-up-1",
    name: "Ananya Tiwari",
    city: "Varanasi",
    state: "Uttar Pradesh",
    country: "India",
    malas_completed: 18,
    total_chants: 1944,
    streak_days: 22,
    last_chant_at: "2026-12-22T04:45:00Z",
  },
  {
    id: "seed-up-2",
    guest_id: "seed-up-2",
    name: "Gaurav Dixit",
    city: "Mathura",
    state: "Uttar Pradesh",
    country: "India",
    malas_completed: 12,
    total_chants: 1296,
    streak_days: 14,
    last_chant_at: "2026-12-21T20:15:00Z",
  },
  {
    id: "seed-in-1",
    guest_id: "seed-in-1",
    name: "Siddharth Kulkarni",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    malas_completed: 25,
    total_chants: 2700,
    streak_days: 31,
    last_chant_at: "2026-12-22T07:10:00Z",
  },
  {
    id: "seed-in-2",
    guest_id: "seed-in-2",
    name: "Kavita Joshi",
    city: "Haridwar",
    state: "Uttarakhand",
    country: "India",
    malas_completed: 16,
    total_chants: 1728,
    streak_days: 19,
    last_chant_at: "2026-12-22T05:10:00Z",
  },
  {
    id: "seed-gl-1",
    guest_id: "seed-gl-1",
    name: "Rohan Malhotra",
    city: "London",
    state: "England",
    country: "United Kingdom",
    malas_completed: 11,
    total_chants: 1188,
    streak_days: 13,
    last_chant_at: "2026-12-21T21:00:00Z",
  },
  {
    id: "seed-gl-2",
    guest_id: "seed-gl-2",
    name: "Priya Patel",
    city: "Edison",
    state: "New Jersey",
    country: "United States",
    malas_completed: 15,
    total_chants: 1620,
    streak_days: 17,
    last_chant_at: "2026-12-21T18:30:00Z",
  },
];

export function getOrCreateSadhanaGuestId(): string {
  if (typeof window === "undefined" || !window.localStorage) {
    return "guest-local";
  }
  const existing = window.localStorage.getItem(GUEST_ID_KEY);
  if (existing) return existing;
  const fresh =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? `sadhak-${crypto.randomUUID()}`
      : `sadhak-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem(GUEST_ID_KEY, fresh);
  return fresh;
}

export function getSavedLeaderboardProfile(): LeaderboardProfile | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LeaderboardProfile>;
    if (!parsed.name?.trim()) return null;
    return {
      guestId: parsed.guestId || getOrCreateSadhanaGuestId(),
      name: parsed.name.trim(),
      city: parsed.city?.trim() || "Agra",
      state: parsed.state?.trim() || "Uttar Pradesh",
      country: parsed.country?.trim() || "India",
    };
  } catch {
    return null;
  }
}

export function saveLocalLeaderboardProfile(profile: LeaderboardProfile): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

/**
 * Silently detects user city/state/country using serverless headers (/api/leaderboard?detect=1)
 * with graceful fallback to Agra, UP, India (zero intrusive prompts).
 */
export async function detectSilentGeoLocation(): Promise<SadhanaGeoLocation> {
  const fallback: SadhanaGeoLocation = {
    city: "Agra",
    state: "Uttar Pradesh",
    country: "India",
  };
  if (typeof window === "undefined") return fallback;

  try {
    const cached = window.sessionStorage?.getItem(GEO_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Partial<SadhanaGeoLocation>;
      if (parsed.city && parsed.country) {
        return {
          city: parsed.city,
          state: parsed.state || fallback.state,
          country: parsed.country,
        };
      }
    }
  } catch {
    // ignore
  }

  if (
    typeof fetch !== "undefined" &&
    !window.location.hostname.includes("vitest") &&
    !isLocalViteOrigin()
  ) {
    try {
      const resp = await fetch("/api/leaderboard?detect=1");
      if (resp.ok) {
        const ct = resp.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          const j = await resp.json();
          if (j?.geo?.city) {
            window.sessionStorage?.setItem(GEO_CACHE_KEY, JSON.stringify(j.geo));
            return j.geo;
          }
        }
      }
    } catch {
      // Fall through below
    }
  }

  if (
    typeof fetch !== "undefined" &&
    !window.location.hostname.includes("vitest")
  ) {
    try {
      const ctrl = new AbortController();
      const t = window.setTimeout(() => ctrl.abort(), 2200);
      const r = await fetch("https://ipapi.co/json/", { signal: ctrl.signal });
      window.clearTimeout(t);
      if (r.ok) {
        const j = await r.json();
        if (j?.city && j?.country_name) {
          const detected: SadhanaGeoLocation = {
            city: String(j.city),
            state: String(j.region || j.region_code || "Uttar Pradesh"),
            country: String(j.country_name),
          };
          window.sessionStorage?.setItem(GEO_CACHE_KEY, JSON.stringify(detected));
          return detected;
        }
      }
    } catch {
      // Graceful silent fallback
    }
  }

  return fallback;
}

export function filterEntriesByScope(
  entries: LeaderboardEntry[],
  scope: LeaderboardScope,
  userGeo: SadhanaGeoLocation
): LeaderboardEntry[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const sorted = [...entries].sort(
    (a, b) => b.total_chants - a.total_chants || b.malas_completed - a.malas_completed
  );
  if (scope === "world") return sorted;
  if (scope === "agra") {
    return sorted.filter(
      (e) => norm(e.city) === norm(userGeo.city) || norm(e.city) === "agra"
    );
  }
  if (scope === "up") {
    return sorted.filter(
      (e) =>
        norm(e.state) === norm(userGeo.state) ||
        norm(e.state) === "uttar pradesh" ||
        norm(e.state) === "up"
    );
  }
  return sorted.filter(
    (e) => norm(e.country) === norm(userGeo.country) || norm(e.country) === "india"
  );
}

export async function fetchSadhanaLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!isOptionalEndpointMissing("table:sadhana_leaderboard")) {
    const { data, error } = await supabaseAny
      .from("sadhana_leaderboard")
      .select("*")
      .order("total_chants", { ascending: false })
      .limit(100);
    if (!error && Array.isArray(data) && data.length > 0) {
      return data as LeaderboardEntry[];
    }
    if (error) {
      markOptionalEndpointMissingIf404("table:sadhana_leaderboard", error);
    }
  }

  // Fallback to campaigns store or serverless API
  try {
    const { data: camp } = await supabase
      .from("campaigns")
      .select("content")
      .eq("slug", CAMPAIGN_LB_SLUG)
      .maybeSingle();
    const list = (camp as any)?.content?.entries;
    if (Array.isArray(list) && list.length > 0) {
      return list as LeaderboardEntry[];
    }
  } catch {
    // ignore
  }

  return SEED_LEADERBOARD_ENTRIES;
}

export async function syncLeaderboardScore(input: {
  guestId: string;
  userId?: string | null;
  name: string;
  city: string;
  state: string;
  country: string;
  malasCompleted: number;
  totalChants: number;
  streakDays: number;
}): Promise<LeaderboardEntry[]> {
  const row = {
    guest_id: input.guestId,
    user_id: input.userId || null,
    name: input.name.trim() || "Shiva Bhakt",
    city: input.city.trim() || "Agra",
    state: input.state.trim() || "Uttar Pradesh",
    country: input.country.trim() || "India",
    malas_completed: Math.max(0, Math.floor(input.malasCompleted)),
    total_chants: Math.max(0, Math.floor(input.totalChants)),
    streak_days: Math.max(0, Math.floor(input.streakDays)),
    last_chant_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  let persisted = false;
  if (!isOptionalEndpointMissing("table:sadhana_leaderboard")) {
    const { error } = await supabaseAny
      .from("sadhana_leaderboard")
      .upsert(row, { onConflict: "guest_id" });
    if (!error) {
      persisted = true;
    } else if (!isMissingRelationError(error)) {
      markOptionalEndpointMissingIf404("table:sadhana_leaderboard", error);
    }
  }

  if (
    !persisted &&
    typeof fetch !== "undefined" &&
    typeof window !== "undefined" &&
    !window.location.hostname.includes("vitest") &&
    !isLocalViteOrigin()
  ) {
    try {
      const resp = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row),
      });
      if (resp.ok) {
        const json = await resp.json();
        if (Array.isArray(json?.entries)) return json.entries as LeaderboardEntry[];
      }
    } catch {
      // ignore
    }
  }

  const all = await fetchSadhanaLeaderboard();
  const idx = all.findIndex((e) => e.guest_id === row.guest_id);
  const localEntry: LeaderboardEntry = { id: row.guest_id, ...row };
  if (idx >= 0) {
    return all.map((e, i) => (i === idx ? localEntry : e));
  }
  return [localEntry, ...all];
}
