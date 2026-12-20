import { supabase } from "@/integrations/supabase/client";
import { readSwrCache, writeSwrCache } from "@/lib/sanctumDefaults";

export type VirtualSevaType =
  | "jal_abhishek"
  | "doodh_abhishek"
  | "bhasma"
  | "pushp"
  | "abhishek_full"
  | "belpatra"
  | "deepdan"
  | "aarti"
  | "ghanti";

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

export const SEVA_LABELS: Record<VirtualSevaType, { title: string; tickerVerb: string; icon: string }> = {
  jal_abhishek: { title: "Twin-Shivling Jal Abhishek", tickerVerb: "ne Twin Shivling par Jal Abhishek kiya", icon: "💧" },
  doodh_abhishek: { title: "Doodh & Panchamrit Abhishek", tickerVerb: "ne Doodh Abhishek arpit kiya", icon: "🥛" },
  bhasma: { title: "Belpatra & Bhasma Arpan", tickerVerb: "ne Belpatra aur Bhasma arpit kiya", icon: "🍃" },
  pushp: { title: "Pushp & Deep Seva", tickerVerb: "ne Pushp & Akhand Deepdan kiya", icon: "🌺" },
  abhishek_full: { title: "Sampoorna Twin-Shivling Abhishek", tickerVerb: "ne Sampoorna 4-Step Twin Abhishek sampann kiya", icon: "🔱" },
  belpatra: { title: "Belpatra & Pushp Arpan", tickerVerb: "ne Twin Shivling par Belpatra arpit kiya", icon: "🍃" },
  deepdan: { title: "Akhand Deepdan", tickerVerb: "ne Akhand Deepdan kiya", icon: "🪔" },
  aarti: { title: "Sacred Brass Thali Aarti", tickerVerb: "ne Twin Shivling ki Aarti ki", icon: "🔥" },
  ghanti: { title: "Ghanti & Shankhnaad", tickerVerb: "ne Ghanti & Shankhnaad kiya", icon: "🔔" },
};

const SEVA_CACHE_KEY = "kailash_virtual_seva_cache";
const USER_SEVA_HISTORY_KEY = "kailash_user_bhakti_history";
const PASSES_OFFLINE_KEY = "kailash_offline_darshan_passes";

const FALLBACK_SEVA_TICKER: VirtualSevaRecord[] = [
  {
    id: "seed-1",
    devotee_name: "Priyanshu ji",
    devotee_city: "Agra",
    seva_type: "jal_abhishek",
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
    seva_type: "belpatra",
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
        todayCount: 52 + dbCount,
      };
      writeSwrCache(SEVA_CACHE_KEY, payload);
      return payload;
    }
  } catch {
    // Graceful fallback when offline
  }

  return cached || { recentOfferings: FALLBACK_SEVA_TICKER, todayCount: 52 };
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

  if (input.userId) {
    const historyKey = `${USER_SEVA_HISTORY_KEY}_${input.userId}`;
    const existing = readSwrCache<VirtualSevaRecord[]>(historyKey) || [];
    writeSwrCache(historyKey, [entry, ...existing].slice(0, 40));
  }

  const cached = readSwrCache<{ recentOfferings: VirtualSevaRecord[]; todayCount: number }>(SEVA_CACHE_KEY);
  writeSwrCache(SEVA_CACHE_KEY, {
    recentOfferings: [entry, ...(cached?.recentOfferings || FALLBACK_SEVA_TICKER)].slice(0, 12),
    todayCount: (cached?.todayCount || 52) + 1,
  });

  try {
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
    }
  } catch {
    // Offline/fallback handled above
  }

  return entry;
}

export async function fetchUserBhaktiHistory(userId: string): Promise<VirtualSevaRecord[]> {
  const historyKey = `${USER_SEVA_HISTORY_KEY}_${userId}`;
  const cached = readSwrCache<VirtualSevaRecord[]>(historyKey) || [];

  try {
    const { data, error } = await supabaseAny
      .from("virtual_seva_offerings")
      .select("id, user_id, devotee_name, devotee_city, seva_type, sankalp_note, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (!error && Array.isArray(data)) {
      const merged = data.length > 0 ? (data as VirtualSevaRecord[]) : cached;
      writeSwrCache(historyKey, merged);
      return merged;
    }
  } catch {
    // offline fallback
  }

  return cached;
}

export function isDarshanPassExpired(visitDate: string): boolean {
  const istNow = new Date(
    Date.now() + new Date().getTimezoneOffset() * 60000 + 5.5 * 3600000
  );
  const todayStr = istNow.toISOString().split("T")[0];
  return visitDate.slice(0, 10) < todayStr;
}

export async function fetchUserDarshanPasses(userId: string): Promise<FestivalDarshanPass[]> {
  const cacheKey = `${PASSES_OFFLINE_KEY}_${userId}`;
  const cached = readSwrCache<FestivalDarshanPass[]>(cacheKey) || [];

  try {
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
  if (!input.bookingId) {
    throw new Error("QR Darshan Pass can only be generated for a confirmed Puja booking.");
  }
  if (isDarshanPassExpired(input.visitDate)) {
    throw new Error("This Puja date has already passed; QR Pass is valid only for the Puja date.");
  }

  const code = `KM-${new Date().getFullYear().toString().slice(-2)}-${Math.random()
    .toString(36)
    .substring(2, 7)
    .toUpperCase()}`;

  const fallbackPass: FestivalDarshanPass = {
    id: crypto.randomUUID ? crypto.randomUUID() : `pass-${Date.now()}`,
    pass_code: code,
    user_id: input.userId,
    booking_id: input.bookingId,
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
    const { data, error } = await supabaseAny
      .from("festival_darshan_passes")
      .insert({
        pass_code: fallbackPass.pass_code,
        user_id: fallbackPass.user_id,
        booking_id: fallbackPass.booking_id,
        devotee_name: fallbackPass.devotee_name,
        phone: fallbackPass.phone,
        festival_name: fallbackPass.festival_name,
        visit_date: fallbackPass.visit_date,
        time_slot: fallbackPass.time_slot,
        devotee_count: fallbackPass.devotee_count,
        status: "active",
      })
      .select()
      .single();

    if (!error && data) {
      created = data as FestivalDarshanPass;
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
