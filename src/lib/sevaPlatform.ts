import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";
import {
  isOptionalEndpointMissing,
  markOptionalEndpointMissingIf404,
} from "@/lib/supabaseTableAvailability";

export type VirtualSevaType = "jal_abhishek" | "belpatra" | "deepdan" | "ghanti";

export interface VirtualSevaRecord {
  id: string;
  user_id?: string | null;
  devotee_name: string;
  devotee_city?: string | null;
  seva_type: VirtualSevaType;
  sankalp_note?: string | null;
  created_at: string;
}

export interface FestivalDarshanPass {
  id: string;
  pass_code: string;
  user_id: string;
  booking_id?: string | null;
  devotee_name: string;
  phone?: string | null;
  festival_name: string;
  visit_date: string;
  time_slot: string;
  devotee_count: number;
  status: "active" | "checked_in" | "cancelled";
  checked_in_at?: string | null;
  created_at: string;
}

export function getTodayIstDateString(): string {
  const istNow = new Date(Date.now() + new Date().getTimezoneOffset() * 60000 + 5.5 * 3600000);
  return istNow.toISOString().split("T")[0];
}

export function isDarshanPassExpired(visitDate?: string | null): boolean {
  if (!visitDate) return true;
  const normalized = visitDate.trim().slice(0, 10);
  return normalized < getTodayIstDateString();
}

export const SEVA_LABELS: Record<VirtualSevaType, { title: string; tickerVerb: string; icon: string }> = {
  jal_abhishek: { title: "Jal / Panchamrit Abhishek", tickerVerb: "ne abhi Jal Abhishek kiya", icon: "💧" },
  belpatra: { title: "Belpatra & Pushp Arpan", tickerVerb: "ne abhi Belpatra arpit kiya", icon: "🍃" },
  deepdan: { title: "Akhand Deepdan", tickerVerb: "ne abhi Akhand Deepdan kiya", icon: "🪔" },
  ghanti: { title: "Ghanti & Shankhnaad", tickerVerb: "ne abhi Ghanti & Shankhnaad kiya", icon: "🔔" },
};

const SEVA_CACHE_KEY = "kailash_virtual_seva_cache";
const USER_SEVA_HISTORY_KEY = "kailash_user_bhakti_history";
const PASSES_OFFLINE_KEY = "kailash_offline_darshan_passes";

const FALLBACK_SEVA_TICKER: VirtualSevaRecord[] = [
  {
    id: "seed-1",
    devotee_name: "Priyanshu ji",
    devotee_city: "Agra",
    seva_type: "belpatra",
    created_at: new Date().toISOString(),
  },
  {
    id: "seed-2",
    devotee_name: "Ananya Sharma",
    devotee_city: "Mathura",
    seva_type: "deepdan",
    created_at: new Date().toISOString(),
  },
  {
    id: "seed-3",
    devotee_name: "Rajesh Verma",
    devotee_city: "Sikandra",
    seva_type: "jal_abhishek",
    created_at: new Date().toISOString(),
  },
];

const supabaseAny = supabase as any;

export async function fetchVirtualSevaSummary(): Promise<{
  recentOfferings: VirtualSevaRecord[];
  todayCount: number;
}> {
  const cached = readSwrCache<{ recentOfferings: VirtualSevaRecord[]; todayCount: number }>(SEVA_CACHE_KEY);

  try {
    if (!isOptionalEndpointMissing("table:virtual_seva_offerings")) {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const [recentRes, countRes] = await Promise.all([
        supabaseAny
          .from("virtual_seva_offerings")
          .select("id, user_id, devotee_name, devotee_city, seva_type, sankalp_note, created_at")
          .order("created_at", { ascending: false })
          .limit(12),
        supabaseAny
          .from("virtual_seva_offerings")
          .select("id", { count: "exact", head: true })
          .gte("created_at", startOfToday.toISOString()),
      ]);

      if (!recentRes.error && Array.isArray(recentRes.data)) {
        const dbCount = Number(countRes.count) || 0;
        const payload = {
          recentOfferings:
            recentRes.data.length > 0 ? (recentRes.data as VirtualSevaRecord[]) : FALLBACK_SEVA_TICKER,
          todayCount: 108 + dbCount,
        };
        writeSwrCache(SEVA_CACHE_KEY, payload);
        return payload;
      } else if (recentRes.error) {
        markOptionalEndpointMissingIf404("table:virtual_seva_offerings", recentRes.error);
      }
    }
  } catch {
    // Graceful fallback when migration hasn't run yet or device is offline
  }

  return cached || { recentOfferings: FALLBACK_SEVA_TICKER, todayCount: 108 };
}

export async function recordVirtualSevaOffering(input: {
  sevaType: VirtualSevaType;
  userId?: string | null;
  devoteeName?: string | null;
  devoteeCity?: string | null;
  sankalpNote?: string | null;
}): Promise<VirtualSevaRecord> {
  const entry: VirtualSevaRecord = {
    id: crypto.randomUUID ? crypto.randomUUID() : `local-${Date.now()}`,
    user_id: input.userId || null,
    devotee_name: input.devoteeName?.trim() || "Shiva Bhakt",
    devotee_city: input.devoteeCity?.trim() || "Agra",
    seva_type: input.sevaType,
    sankalp_note: input.sankalpNote?.trim() || null,
    created_at: new Date().toISOString(),
  };

  // Persist user's personal Bhakti & Seva History locally for instant dashboard display
  if (input.userId) {
    const historyKey = `${USER_SEVA_HISTORY_KEY}_${input.userId}`;
    const existing = readSwrCache<VirtualSevaRecord[]>(historyKey) || [];
    writeSwrCache(historyKey, [entry, ...existing].slice(0, 30));
  }

  try {
    if (!isOptionalEndpointMissing("table:virtual_seva_offerings")) {
      const { data, error } = await supabaseAny
        .from("virtual_seva_offerings")
        .insert({
          user_id: entry.user_id,
          devotee_name: entry.devotee_name,
          devotee_city: entry.devotee_city,
          seva_type: entry.seva_type,
          sankalp_note: entry.sankalp_note,
        })
        .select()
        .single();

      if (!error && data) {
        return data as VirtualSevaRecord;
      } else if (error) {
        markOptionalEndpointMissingIf404("table:virtual_seva_offerings", error);
      }
    }
  } catch {
    // Fallback gracefully to local entry if offline or migration pending
  }

  const cached = readSwrCache<{ recentOfferings: VirtualSevaRecord[]; todayCount: number }>(SEVA_CACHE_KEY);
  writeSwrCache(SEVA_CACHE_KEY, {
    recentOfferings: [entry, ...(cached?.recentOfferings || FALLBACK_SEVA_TICKER)].slice(0, 12),
    todayCount: (cached?.todayCount || 108) + 1,
  });

  return entry;
}

export async function fetchUserBhaktiHistory(userId: string): Promise<VirtualSevaRecord[]> {
  const historyKey = `${USER_SEVA_HISTORY_KEY}_${userId}`;
  const cached = readSwrCache<VirtualSevaRecord[]>(historyKey) || [];

  try {
    if (!isOptionalEndpointMissing("table:virtual_seva_offerings")) {
      const { data, error } = await supabaseAny
        .from("virtual_seva_offerings")
        .select("id, user_id, devotee_name, devotee_city, seva_type, sankalp_note, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!error && Array.isArray(data)) {
        const merged = data.length > 0 ? (data as VirtualSevaRecord[]) : cached;
        writeSwrCache(historyKey, merged);
        return merged;
      } else if (error) {
        markOptionalEndpointMissingIf404("table:virtual_seva_offerings", error);
      }
    }
  } catch {
    // offline fallback
  }

  return cached;
}

export async function fetchUserDarshanPasses(userId: string): Promise<FestivalDarshanPass[]> {
  const cacheKey = `${PASSES_OFFLINE_KEY}_${userId}`;
  const cached = readSwrCache<FestivalDarshanPass[]>(cacheKey) || [];

  try {
    if (!isOptionalEndpointMissing("table:festival_darshan_passes")) {
      const { data, error } = await supabaseAny
        .from("festival_darshan_passes")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        const remote = data as FestivalDarshanPass[];
        const merged = remote.length > 0 ? remote : cached;
        writeSwrCache(cacheKey, merged);
        return merged;
      } else if (error) {
        markOptionalEndpointMissingIf404("table:festival_darshan_passes", error);
      }
    }
  } catch {
    // offline fallback
  }

  return cached;
}

export async function createFestivalDarshanPass(input: {
  userId: string;
  bookingId: string;
  devoteeName: string;
  phone?: string | null;
  festivalName: string;
  visitDate: string;
  timeSlot: string;
  devoteeCount: number;
}): Promise<FestivalDarshanPass> {
  if (!input.bookingId || !input.bookingId.trim()) {
    throw new Error("A confirmed Puja booking is required to generate a QR Darshan Pass.");
  }
  if (isDarshanPassExpired(input.visitDate)) {
    throw new Error("QR Darshan Pass is valid only for the scheduled Puja date and cannot be issued for a past date.");
  }

  const code = `KM-${new Date().getFullYear().toString().slice(-2)}-${Math.random()
    .toString(36)
    .substring(2, 7)
    .toUpperCase()}`;

  const fallbackPass: FestivalDarshanPass = {
    id: crypto.randomUUID ? crypto.randomUUID() : `pass-${Date.now()}`,
    pass_code: code,
    user_id: input.userId,
    booking_id: input.bookingId.trim(),
    devotee_name: input.devoteeName.trim(),
    phone: input.phone?.trim() || null,
    festival_name: input.festivalName,
    visit_date: input.visitDate,
    time_slot: input.timeSlot,
    devotee_count: Math.max(1, Math.min(10, Number(input.devoteeCount) || 1)),
    status: "active",
    created_at: new Date().toISOString(),
  };

  let created = fallbackPass;
  try {
    const baseInsert = {
      pass_code: fallbackPass.pass_code,
      user_id: fallbackPass.user_id,
      devotee_name: fallbackPass.devotee_name,
      phone: fallbackPass.phone,
      festival_name: fallbackPass.festival_name,
      visit_date: fallbackPass.visit_date,
      time_slot: fallbackPass.time_slot,
      devotee_count: fallbackPass.devotee_count,
      status: "active",
    };

    let res = await supabaseAny
      .from("festival_darshan_passes")
      .insert({ ...baseInsert, booking_id: fallbackPass.booking_id })
      .select()
      .single();

    if (res.error) {
      res = await supabaseAny
        .from("festival_darshan_passes")
        .insert(baseInsert)
        .select()
        .single();
    }

    if (!res.error && res.data) {
      created = { booking_id: fallbackPass.booking_id, ...(res.data as FestivalDarshanPass) };
    }
  } catch {
    // fallback cache
  }

  const cacheKey = `${PASSES_OFFLINE_KEY}_${input.userId}`;
  const existing = readSwrCache<FestivalDarshanPass[]>(cacheKey) || [];
  writeSwrCache(cacheKey, [created, ...existing.filter((p) => p.pass_code !== created.pass_code)]);
  return created;
}

export async function verifyDarshanPassByCode(passCode: string): Promise<FestivalDarshanPass | null> {
  const normalized = passCode.trim().toUpperCase();
  if (!normalized) return null;

  const { data, error } = await supabaseAny
    .from("festival_darshan_passes")
    .select("*")
    .eq("pass_code", normalized)
    .maybeSingle();

  if (error || !data) return null;
  return data as FestivalDarshanPass;
}

export async function checkInDarshanPass(passId: string, adminUserId: string): Promise<FestivalDarshanPass | null> {
  const { data, error } = await supabaseAny
    .from("festival_darshan_passes")
    .update({
      status: "checked_in",
      checked_in_at: new Date().toISOString(),
      verified_by: adminUserId,
    })
    .eq("id", passId)
    .select()
    .single();

  if (error) throw error;
  return data as FestivalDarshanPass;
}
