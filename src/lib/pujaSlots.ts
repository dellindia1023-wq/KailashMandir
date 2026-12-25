import { supabase } from "@/integrations/supabase/client";
import { isMissingRelationError } from "@/lib/coupons";

export const DEFAULT_PUJA_SLOTS = [
  "06:00",
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
];

export type PujaSlotStatus = "available" | "booked" | "offline_booked" | "blocked";

export interface SlotAvailabilityItem {
  slotTime: string;
  label: string;
  status: PujaSlotStatus;
  bookedCount: number;
  maxCapacity: number;
  availableSeats: number;
  isDayBlocked: boolean;
  reason?: string | null;
}

export interface PujaSlotConfig {
  id?: string;
  puja_id: string | null;
  available_slots: string[];
  max_bookings_per_slot: number;
  slot_duration_minutes?: number | null;
  blocked_weekdays: number[];
  is_active: boolean;
  storage_source?: "puja_slot_configs" | "campaigns";
}

export interface PujaSlotReservation {
  id: string;
  puja_id: string | null;
  booking_date: string;
  slot_time: string | null;
  reservation_type: "offline_booking" | "blocked";
  slots_taken: number;
  devotee_name?: string | null;
  devotee_phone?: string | null;
  devotee_gotra?: string | null;
  amount_paid?: number | null;
  payment_mode?: string | null;
  notes?: string | null;
  source_reservation_id?: string | null;
  source_booking_id?: string | null;
  online_booking?: boolean;
  created_at?: string | null;
  storage_source?: "puja_slot_reservations" | "campaigns";
}

export function normalizeSlotTime(value: string): string {
  const trimmed = String(value || "").trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return trimmed;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

export function formatSlotTime12h(slot24: string): string {
  const normalized = normalizeSlotTime(slot24);
  const [hStr, mStr] = normalized.split(":");
  const h = parseInt(hStr || "0", 10);
  const m = parseInt(mStr || "0", 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return slot24;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function slotToMinutes(slot24: string): number {
  const normalized = normalizeSlotTime(slot24);
  const [hStr, mStr] = normalized.split(":");
  return (parseInt(hStr || "0", 10) * 60) + parseInt(mStr || "0", 10);
}

export function computeSlotAvailability(params: {
  pujaId: string;
  bookingDate: string;
  pujaDurationMinutes?: number;
  config?: Partial<PujaSlotConfig> | null;
  paidBookings?: Array<{
    puja_id?: string | null;
    booking_date: string;
    booking_time: string;
    payment_status?: string;
    booking_status?: string | null;
    payment_id?: string | null;
  }>;
  reservations?: Array<Pick<PujaSlotReservation, "puja_id" | "booking_date" | "slot_time" | "reservation_type" | "slots_taken" | "notes">>;
}): SlotAvailabilityItem[] {
  const { pujaId, bookingDate, config, paidBookings = [], reservations = [] } = params;

  const slots = Array.isArray(config?.available_slots) && config.available_slots.length > 0
    ? [...new Set(config.available_slots.map(normalizeSlotTime))].sort()
    : DEFAULT_PUJA_SLOTS;

  const maxCap = Math.max(1, Number(config?.max_bookings_per_slot ?? 1));
  const blockedWeekdays = Array.isArray(config?.blocked_weekdays) ? config.blocked_weekdays : [];

  const parsedDate = new Date(`${bookingDate}T00:00:00`);
  const dow = Number.isNaN(parsedDate.getTime()) ? -1 : parsedDate.getDay();
  const isWeekdayBlocked = dow >= 0 && blockedWeekdays.includes(dow);

  // Any block matching this puja OR temple-wide (`puja_id === null`), plus ALL actual offline bookings on this date
  const matchingReservations = reservations.filter((r) => {
    if (r.booking_date !== bookingDate) return false;
    if (r.reservation_type === "offline_booking") return true;
    return r.puja_id === null || r.puja_id === pujaId;
  });
  const fullDayBlock = matchingReservations.find(
    (r) => r.reservation_type === "blocked" && (!r.slot_time || r.slot_time.trim() === "")
  );

  const isDayBlocked = isWeekdayBlocked || Boolean(fullDayBlock);
  const dayReason = fullDayBlock?.notes || (isWeekdayBlocked ? "Closed on this weekday" : null);

  // Deduplicate offline-synced puja_bookings (`OFFLINE-*`) since authoritative offline locks live in reservations.
  // Any confirmed online paid booking on `bookingDate` locks that exact slot across all users/pujas.
  const activePaidBookings = paidBookings.filter(
    (b) =>
      b.booking_date === bookingDate &&
      String(b.payment_status || "").toLowerCase() === "paid" &&
      String(b.booking_status || "confirmed").toLowerCase() !== "cancelled" &&
      !String(b.payment_id || "").startsWith("OFFLINE-")
  );

  return slots.map((slotTime) => {
    // Match exact selected slot only so booking 1 slot never locks 5-6 neighboring slots
    const onlineCount = activePaidBookings.filter((b) => {
      const bTime = normalizeSlotTime(b.booking_time);
      return bTime === slotTime;
    }).length;

    const slotOfflineReservations = matchingReservations.filter((r) => {
      if (r.reservation_type !== "offline_booking" || !r.slot_time) return false;
      const rTime = normalizeSlotTime(r.slot_time);
      return rTime === slotTime;
    });
    const offlineOnlyReservations = slotOfflineReservations.filter((r) => !r.online_booking);
    const onlineMirrorCount = slotOfflineReservations
      .filter((r) => Boolean(r.online_booking))
      .reduce((sum, r) => sum + Math.max(1, Number(r.slots_taken || 1)), 0);
    const offlineCount = offlineOnlyReservations.reduce((sum, r) => sum + Math.max(1, Number(r.slots_taken || 1)), 0);

    const slotBlock = matchingReservations.find(
      (r) => r.reservation_type === "blocked" && r.slot_time && normalizeSlotTime(r.slot_time) === slotTime
    );

    const totalOnline = Math.max(onlineCount, onlineMirrorCount);
    const bookedCount = totalOnline + offlineCount;

    if (isDayBlocked || slotBlock) {
      return {
        slotTime,
        label: formatSlotTime12h(slotTime),
        status: "blocked",
        bookedCount,
        maxCapacity: maxCap,
        availableSeats: 0,
        isDayBlocked,
        reason: slotBlock?.notes || dayReason || "Blocked by temple administration",
      };
    }

    if (bookedCount >= maxCap) {
      const offlineOnly = offlineCount > 0 && totalOnline === 0;
      return {
        slotTime,
        label: formatSlotTime12h(slotTime),
        status: offlineOnly ? "offline_booked" : "booked",
        bookedCount,
        maxCapacity: maxCap,
        availableSeats: 0,
        isDayBlocked: false,
        reason: offlineOnly ? "Reserved via offline booking" : "Slot already booked",
      };
    }

    return {
      slotTime,
      label: formatSlotTime12h(slotTime),
      status: "available",
      bookedCount,
      maxCapacity: maxCap,
      availableSeats: Math.max(0, maxCap - bookedCount),
      isDayBlocked: false,
      reason: null,
    };
  });
}

function hydrateConfigFromCampaign(row: any): PujaSlotConfig {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    puja_id: c.puja_id ?? null,
    available_slots: Array.isArray(c.available_slots) ? c.available_slots.map(normalizeSlotTime) : DEFAULT_PUJA_SLOTS,
    max_bookings_per_slot: Math.max(1, Number(c.max_bookings_per_slot ?? 1)),
    slot_duration_minutes: c.slot_duration_minutes ? Number(c.slot_duration_minutes) : null,
    blocked_weekdays: Array.isArray(c.blocked_weekdays) ? c.blocked_weekdays.map(Number) : [],
    is_active: Boolean(row.is_active),
    storage_source: "campaigns",
  };
}

function hydrateReservationFromCampaign(row: any): PujaSlotReservation {
  const c = (row.content || {}) as Record<string, any>;
  return {
    id: row.id,
    puja_id: c.puja_id ?? null,
    booking_date: String(c.booking_date || ""),
    slot_time: c.slot_time ? normalizeSlotTime(c.slot_time) : null,
    reservation_type: c.reservation_type === "blocked" ? "blocked" : "offline_booking",
    slots_taken: Math.max(1, Number(c.slots_taken ?? 1)),
    devotee_name: c.devotee_name ?? null,
    devotee_phone: c.devotee_phone ?? null,
    devotee_gotra: c.devotee_gotra ?? null,
    amount_paid: c.amount_paid != null ? Number(c.amount_paid) : null,
    payment_mode: c.payment_mode ?? null,
    notes: c.notes ?? row.description ?? null,
    source_reservation_id: c.source_reservation_id ?? null,
    source_booking_id: c.source_booking_id ?? null,
    online_booking: Boolean(c.online_booking ?? false),
    created_at: row.created_at ?? null,
    storage_source: "campaigns",
  };
}

function mergeDeduplicatedLocks(
  tableLocks: PujaSlotReservation[],
  campLocks: PujaSlotReservation[]
): PujaSlotReservation[] {
  const seenTableIds = new Set(tableLocks.map((t) => t.id));
  const merged = [...tableLocks];
  for (const camp of campLocks) {
    if (camp.source_reservation_id && seenTableIds.has(camp.source_reservation_id)) {
      continue;
    }
    merged.push(camp);
  }
  return merged;
}

function overlayLocksOnRpcSlots(
  rpcSlots: SlotAvailabilityItem[],
  pujaId: string,
  bookingDate: string,
  locks: PujaSlotReservation[]
): SlotAvailabilityItem[] {
  const relevant = locks.filter((r) => {
    if (r.booking_date !== bookingDate) return false;
    if (r.reservation_type === "offline_booking") return true;
    return r.puja_id === null || r.puja_id === pujaId;
  });
  if (relevant.length === 0) return rpcSlots;

  const fullDay = relevant.find((r) => r.reservation_type === "blocked" && (!r.slot_time || !r.slot_time.trim()));
  return rpcSlots.map((slot) => {
    if (fullDay) {
      return {
        ...slot,
        status: "blocked",
        availableSeats: 0,
        isDayBlocked: true,
        reason: fullDay.notes || slot.reason || "Blocked by temple administration",
      };
    }
    const blockMatch = relevant.find(
      (r) => r.reservation_type === "blocked" && r.slot_time && normalizeSlotTime(r.slot_time) === slot.slotTime
    );
    if (blockMatch) {
      return {
        ...slot,
        status: "blocked",
        availableSeats: 0,
        reason: blockMatch.notes || slot.reason || "Blocked by temple administration",
      };
    }
    const offlineMatch = relevant.filter(
      (r) => r.reservation_type === "offline_booking" && r.slot_time && normalizeSlotTime(r.slot_time) === slot.slotTime
    );
    if (offlineMatch.length > 0 && slot.status === "available") {
      const taken = offlineMatch.reduce((sum, r) => sum + Math.max(1, Number(r.slots_taken || 1)), 0);
      const nextBooked = Math.max(slot.bookedCount, taken);
      const isOnlineOnly = offlineMatch.every((r) => r.online_booking);
      if (nextBooked >= slot.maxCapacity) {
        return {
          ...slot,
          status: isOnlineOnly ? "booked" : "offline_booked",
          bookedCount: nextBooked,
          availableSeats: 0,
          reason: isOnlineOnly ? "Slot already booked" : "Reserved via offline booking",
        };
      }
    }
    return slot;
  });
}

export async function fetchPujaSlotAvailability(
  pujaId: string,
  bookingDate: string,
  pujaDurationMinutes = 60
): Promise<SlotAvailabilityItem[]> {
  try {
    // Always load public `campaigns` slot locks (`campaigns_public_read` = true for everyone!)
    // so non-admin users & old RPC deployments still honor every offline/online lock cleanly.
    const [campRes, resTableRes] = await Promise.all([
      supabase.from("campaigns").select("*").in("type", ["puja_slot_config", "puja_slot_lock"]),
      (supabase.from("puja_slot_reservations" as any) as any).select("*").eq("booking_date", bookingDate),
    ]);

    const campRows = (campRes.data || []) as any[];
    const tableLocks: PujaSlotReservation[] =
      !resTableRes.error && Array.isArray(resTableRes.data) ? (resTableRes.data as PujaSlotReservation[]) : [];
    const campLocks = campRows
      .filter((r) => r.type === "puja_slot_lock" && r.is_active)
      .map(hydrateReservationFromCampaign);
    const mergedLocks = mergeDeduplicatedLocks(tableLocks, campLocks);

    // 1. Primary: Call PostgreSQL SECURITY DEFINER RPC when migration is applied
    if (typeof (supabase as any).rpc === "function") {
      const { data: rpcData, error: rpcError } = await (supabase.rpc as any)("get_puja_slot_availability", {
        p_puja_id: pujaId,
        p_date: bookingDate,
      });

      if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
        const mapped: SlotAvailabilityItem[] = rpcData.map((row: any) => ({
          slotTime: normalizeSlotTime(row.slot_time),
          label: formatSlotTime12h(row.slot_time),
          status: (row.status as PujaSlotStatus) || "available",
          bookedCount: Number(row.booked_count ?? 0),
          maxCapacity: Number(row.max_capacity ?? 1),
          availableSeats: Number(row.available_seats ?? 0),
          isDayBlocked: Boolean(row.is_day_blocked),
          reason: row.reason || null,
        }));
        return overlayLocksOnRpcSlots(mapped, pujaId, bookingDate, mergedLocks);
      }
    }

    // 2. Secondary: Vercel server endpoint using Service Role so ALL users' online bookings & reservations are checked safely without PII
    if (
      typeof fetch !== "undefined" &&
      typeof window !== "undefined" &&
      !window.location.hostname.includes("vitest")
    ) {
      try {
        const resp = await fetch(
          `/api/slot-availability?pujaId=${encodeURIComponent(pujaId)}&date=${encodeURIComponent(bookingDate)}`
        );
        const ct = resp.headers.get("content-type") || "";
        if (resp.ok && ct.includes("application/json")) {
          const json = await resp.json();
          if (Array.isArray(json?.slots) && json.slots.length > 0) {
            return overlayLocksOnRpcSlots(json.slots as SlotAvailabilityItem[], pujaId, bookingDate, mergedLocks);
          }
        }
      } catch {
        // Fall through cleanly on localhost Vite dev
      }
    }

    // 3. Fallback: Compute dynamically using merged locks + visible `puja_bookings` on this date
    const [bookingsRes, cfgTableRes] = await Promise.all([
      supabase
        .from("puja_bookings")
        .select("puja_id, booking_date, booking_time, payment_status, booking_status, payment_id")
        .eq("booking_date", bookingDate),
      (supabase.from("puja_slot_configs" as any) as any).select("*").eq("is_active", true),
    ]);

    const tableConfigs: PujaSlotConfig[] =
      !cfgTableRes.error && Array.isArray(cfgTableRes.data)
        ? cfgTableRes.data.map((r: any) => ({
            ...r,
            available_slots: Array.isArray(r.available_slots)
              ? r.available_slots.map(normalizeSlotTime)
              : DEFAULT_PUJA_SLOTS,
            blocked_weekdays: Array.isArray(r.blocked_weekdays) ? r.blocked_weekdays : [],
          }))
        : [];
    const campConfigs = campRows
      .filter((r) => r.type === "puja_slot_config" && r.is_active)
      .map(hydrateConfigFromCampaign);

    const configs = tableConfigs.length > 0 ? tableConfigs : campConfigs;

    const activeConfig =
      configs.find((c) => c.puja_id === pujaId) ||
      configs.find((c) => c.puja_id === null) ||
      null;

    return computeSlotAvailability({
      pujaId,
      bookingDate,
      pujaDurationMinutes,
      config: activeConfig,
      paidBookings: (bookingsRes.data || []) as any[],
      reservations: mergedLocks,
    });
  } catch (err) {
    console.warn("Fallback slot availability computation used:", err);
    return computeSlotAvailability({
      pujaId,
      bookingDate,
      pujaDurationMinutes,
    });
  }
}

export async function fetchAllSlotConfigs(): Promise<{ configs: PujaSlotConfig[]; source: "puja_slot_configs" | "campaigns" }> {
  const { data, error } = await (supabase.from("puja_slot_configs" as any) as any).select("*");
  if (!error) {
    return {
      configs: ((data || []) as any[]).map((r) => ({
        ...r,
        available_slots: Array.isArray(r.available_slots) ? r.available_slots.map(normalizeSlotTime) : DEFAULT_PUJA_SLOTS,
        blocked_weekdays: Array.isArray(r.blocked_weekdays) ? r.blocked_weekdays : [],
        storage_source: "puja_slot_configs" as const,
      })),
      source: "puja_slot_configs",
    };
  }

  if (!isMissingRelationError(error)) throw error;

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "puja_slot_config");
  if (campErr) throw campErr;

  return {
    configs: ((campData || []) as any[]).map(hydrateConfigFromCampaign),
    source: "campaigns",
  };
}

export async function saveSlotConfig(
  config: PujaSlotConfig,
  userId?: string | null
): Promise<void> {
  const cleanSlots = [...new Set(config.available_slots.map(normalizeSlotTime).filter(Boolean))].sort();

  const { error: probeError } = await (supabase.from("puja_slot_configs" as any) as any)
    .select("id")
    .limit(1);

  if (!probeError) {
    const existingQuery = (supabase.from("puja_slot_configs" as any) as any).select("id");
    const { data: existingRow } = config.puja_id
      ? await existingQuery.eq("puja_id", config.puja_id).maybeSingle()
      : await existingQuery.is("puja_id", null).maybeSingle();

    const payload = {
      puja_id: config.puja_id,
      available_slots: cleanSlots,
      max_bookings_per_slot: Math.max(1, Number(config.max_bookings_per_slot || 1)),
      slot_duration_minutes: config.slot_duration_minutes || null,
      blocked_weekdays: config.blocked_weekdays || [],
      is_active: config.is_active ?? true,
      updated_by: userId || null,
      updated_at: new Date().toISOString(),
    };

    if (existingRow?.id) {
      const { error } = await (supabase.from("puja_slot_configs" as any) as any)
        .update(payload)
        .eq("id", existingRow.id);
      if (error) throw error;
    } else {
      const { error } = await (supabase.from("puja_slot_configs" as any) as any).insert(payload);
      if (error) throw error;
    }
    return;
  }

  if (!isMissingRelationError(probeError)) throw probeError;

  const slug = config.puja_id ? `slot-config-${config.puja_id}` : "slot-config-global";
  const campaignPayload = {
    name: config.puja_id ? `Slot Config (${config.puja_id.slice(0, 8)})` : "Global Puja Slot Config",
    slug,
    type: "puja_slot_config",
    status: "running",
    priority: 999,
    is_active: config.is_active ?? true,
    locations: [],
    targeting_rules: { internal_slot_store: true },
    content: {
      puja_id: config.puja_id,
      available_slots: cleanSlots,
      max_bookings_per_slot: Math.max(1, Number(config.max_bookings_per_slot || 1)),
      slot_duration_minutes: config.slot_duration_minutes || null,
      blocked_weekdays: config.blocked_weekdays || [],
    },
    ctas: [],
    updated_by: userId || null,
    updated_at: new Date().toISOString(),
  };

  const { data: existingCamp } = await supabase
    .from("campaigns")
    .select("id")
    .eq("type", "puja_slot_config")
    .eq("slug", slug)
    .maybeSingle();

  if (existingCamp?.id) {
    const { error } = await supabase.from("campaigns").update(campaignPayload as any).eq("id", existingCamp.id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("campaigns")
      .insert({ ...campaignPayload, created_by: userId || null } as any);
    if (error) throw error;
  }
}

export async function fetchSlotReservations(): Promise<PujaSlotReservation[]> {
  const { data, error } = await (supabase.from("puja_slot_reservations" as any) as any)
    .select("*")
    .order("booking_date", { ascending: true });

  if (!error) {
    return ((data || []) as any[]).map((r) => ({ ...r, storage_source: "puja_slot_reservations" as const }));
  }

  if (!isMissingRelationError(error)) throw error;

  const { data: campData, error: campErr } = await supabase
    .from("campaigns")
    .select("*")
    .eq("type", "puja_slot_lock")
    .order("created_at", { ascending: false });

  if (campErr) throw campErr;
  return ((campData || []) as any[])
    .map(hydrateReservationFromCampaign)
    .filter((r) => !r.online_booking);
}

export async function createOfflineBookingOrBlock(
  input: Omit<PujaSlotReservation, "id" | "created_at" | "storage_source"> & { syncToBookingsTable?: boolean },
  adminUserId?: string | null
): Promise<void> {
  const cleanSlotTime = input.slot_time ? normalizeSlotTime(input.slot_time) : null;

  // 1. Always sync offline bookings with puja_bookings when requested & specific puja/slot given so it shows in Admin Bookings & Priest Assignment
  if (
    input.reservation_type === "offline_booking" &&
    input.syncToBookingsTable !== false &&
    input.puja_id &&
    cleanSlotTime &&
    adminUserId
  ) {
    const noteParts = [
      "[OFFLINE DESK BOOKING]",
      input.devotee_phone ? `Phone: ${input.devotee_phone}` : null,
      input.payment_mode ? `Mode: ${input.payment_mode.toUpperCase()}` : null,
      input.notes || null,
    ].filter(Boolean);

    const { error: bkErr } = await supabase.from("puja_bookings").insert({
      user_id: adminUserId,
      puja_id: input.puja_id,
      booking_date: input.booking_date,
      booking_time: cleanSlotTime,
      devotee_name: input.devotee_name?.trim() || "Offline Temple Devotee",
      devotee_gotra: input.devotee_gotra?.trim() || null,
      special_instructions: noteParts.join(" · "),
      amount: Math.max(0, Number(input.amount_paid || 0)),
      payment_status: "paid",
      booking_status: "confirmed",
      payment_id: `OFFLINE-${Date.now()}`,
    });

    if (bkErr) {
      console.warn("Could not mirror offline booking into puja_bookings:", bkErr);
    }
  }

  // 2. Store slot reservation/block in dedicated `puja_slot_reservations` table if available
  const { error: probeError } = await (supabase.from("puja_slot_reservations" as any) as any)
    .select("id")
    .limit(1);

  let insertedReservationId: string | null = null;
  if (!probeError) {
    const { data: resData, error } = await (supabase.from("puja_slot_reservations" as any) as any)
      .insert({
        puja_id: input.puja_id,
        booking_date: input.booking_date,
        slot_time: cleanSlotTime,
        reservation_type: input.reservation_type,
        slots_taken: Math.max(1, Number(input.slots_taken || 1)),
        devotee_name: input.devotee_name || null,
        devotee_phone: input.devotee_phone || null,
        devotee_gotra: input.devotee_gotra || null,
        amount_paid: input.amount_paid ?? 0,
        payment_mode: input.payment_mode || null,
        notes: input.notes || null,
        created_by: adminUserId || null,
      })
      .select("id")
      .single();
    if (error) throw error;
    insertedReservationId = resData?.id || null;
  } else if (!isMissingRelationError(probeError)) {
    throw probeError;
  }

  // 3. ALWAYS store/mirror an anonymized public slot lock in `campaigns` (`type = 'puja_slot_lock'`) with NO PII
  //    so all devotees/guests immediately see locked slots even across strict RLS on `puja_slot_reservations`.
  const slug = `slot-lock-${input.booking_date}-${cleanSlotTime || "all-day"}-${Date.now()}`;
  const { error: lockErr } = await supabase.from("campaigns").insert({
    name: `${input.reservation_type === "blocked" ? "Blocked Slot" : "Offline Slot"} ${input.booking_date} ${cleanSlotTime || "Full Day"}`,
    slug,
    description: input.notes || null,
    type: "puja_slot_lock",
    status: "running",
    priority: 999,
    is_active: true,
    locations: [],
    targeting_rules: { internal_slot_store: true },
    content: {
      source_reservation_id: insertedReservationId,
      puja_id: input.puja_id,
      booking_date: input.booking_date,
      slot_time: cleanSlotTime,
      reservation_type: input.reservation_type,
      slots_taken: Math.max(1, Number(input.slots_taken || 1)),
      notes: input.notes || null,
    },
    ctas: [],
    created_by: adminUserId || null,
  } as any);
  if (lockErr && !insertedReservationId) throw lockErr;
}

export async function deleteSlotReservation(reservation: PujaSlotReservation): Promise<void> {
  if (reservation.storage_source === "campaigns") {
    const { error } = await supabase.from("campaigns").delete().eq("id", reservation.id);
    if (error) throw error;
    if (reservation.source_reservation_id) {
      await (supabase.from("puja_slot_reservations" as any) as any)
        .delete()
        .eq("id", reservation.source_reservation_id);
    }
    return;
  }

  const { error } = await (supabase.from("puja_slot_reservations" as any) as any)
    .delete()
    .eq("id", reservation.id);
  if (error) throw error;

  // Also clean up any mirrored anonymized public lock in campaigns
  const { data: mirrors } = await supabase
    .from("campaigns")
    .select("id, content")
    .eq("type", "puja_slot_lock");

  const matchingMirrorIds = ((mirrors || []) as any[])
    .filter(
      (m) =>
        m.content?.source_reservation_id === reservation.id ||
        (m.content?.booking_date === reservation.booking_date &&
          normalizeSlotTime(String(m.content?.slot_time || "")) === normalizeSlotTime(String(reservation.slot_time || "")) &&
          m.content?.reservation_type === reservation.reservation_type)
    )
    .map((m) => m.id);

  if (matchingMirrorIds.length > 0) {
    await supabase.from("campaigns").delete().in("id", matchingMirrorIds);
  }
}

export async function releaseOnlineBookingSlot(bookingId: string): Promise<void> {
  const { data: row } = await supabase
    .from("puja_bookings")
    .select("id, booking_date, booking_time")
    .eq("id", bookingId)
    .maybeSingle();

  const { error } = await supabase
    .from("puja_bookings")
    .update({ booking_status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", bookingId);
  if (error) throw error;

  if (row) {
    const { data: mirrors } = await supabase
      .from("campaigns")
      .select("id, content")
      .eq("type", "puja_slot_lock");

    const matchingIds = ((mirrors || []) as any[])
      .filter(
        (m) =>
          m.content?.source_booking_id === bookingId ||
          (m.content?.booking_date === row.booking_date &&
            normalizeSlotTime(String(m.content?.slot_time || "")) === normalizeSlotTime(String(row.booking_time || "")) &&
            m.content?.online_booking === true)
      )
      .map((m) => m.id);

    if (matchingIds.length > 0) {
      await supabase.from("campaigns").delete().in("id", matchingIds);
    }
  }
}

export async function reschedulePujaBookingAsAdmin(input: {
  bookingId: string;
  newDate: string;
  newTime: string;
  reason?: string;
  adminUserId?: string | null;
}): Promise<{ oldDate: string; oldTime: string; devoteeUserId: string | null; priestId: string | null; pujaName: string }> {
  const cleanTime = normalizeSlotTime(input.newTime);
  if (!input.bookingId || !input.newDate || !cleanTime) {
    throw new Error("Booking ID, new date, and new slot time are required");
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("puja_bookings")
    .select("id, user_id, puja_id, booking_date, booking_time, devotee_name, assigned_priest_id, special_instructions, payment_status, pujas(name)")
    .eq("id", input.bookingId)
    .single();

  if (fetchErr || !existing) {
    throw fetchErr || new Error("Puja booking not found");
  }

  const oldDate = existing.booking_date;
  const oldTime = normalizeSlotTime(existing.booking_time);
  const pujaName = (existing as any).pujas?.name || "Puja";
  const nowIso = new Date().toISOString();

  const noteLine = `[RESCHEDULED BY ADMIN: ${oldDate} ${oldTime} -> ${input.newDate} ${cleanTime}${
    input.reason?.trim() ? ` | Reason: ${input.reason.trim()}` : ""
  }]`;
  const mergedInstructions = existing.special_instructions
    ? `${existing.special_instructions}\n${noteLine}`
    : noteLine;

  const { error: updErr } = await supabase
    .from("puja_bookings")
    .update({
      booking_date: input.newDate,
      booking_time: cleanTime,
      special_instructions: mergedInstructions,
      updated_at: nowIso,
    })
    .eq("id", input.bookingId);

  if (updErr) throw updErr;

  // Release old slot lock mirrors & insert new lock if paid
  try {
    const { data: mirrors } = await supabase
      .from("campaigns")
      .select("id, content")
      .eq("type", "puja_slot_lock");

    const oldMirrorIds = ((mirrors || []) as any[])
      .filter(
        (m) =>
          m.content?.source_booking_id === input.bookingId ||
          (m.content?.booking_date === oldDate &&
            normalizeSlotTime(String(m.content?.slot_time || "")) === oldTime &&
            m.content?.online_booking === true)
      )
      .map((m) => m.id);

    if (oldMirrorIds.length > 0) {
      await supabase.from("campaigns").delete().in("id", oldMirrorIds);
    }

    if (String(existing.payment_status || "").toLowerCase() === "paid") {
      await supabase.from("campaigns").insert({
        name: `Booked Slot ${input.newDate} ${cleanTime}`,
        slug: `slot-lock-resched-${input.bookingId.slice(0, 8)}-${Date.now()}`,
        description: `Rescheduled booking ${input.bookingId.slice(0, 8)}`,
        type: "puja_slot_lock",
        status: "running",
        priority: 999,
        is_active: true,
        locations: [],
        targeting_rules: { internal_slot_store: true },
        content: {
          source_booking_id: input.bookingId,
          puja_id: existing.puja_id || null,
          booking_date: input.newDate,
          slot_time: cleanTime,
          reservation_type: "offline_booking",
          online_booking: true,
          slots_taken: 1,
          notes: `Rescheduled (${pujaName})`,
        },
        ctas: [],
        created_by: input.adminUserId || null,
      } as any);
    }

    // Approve any pending devotee reschedule request for this booking
    await supabase
      .from("reschedule_requests")
      .update({ status: "approved", updated_at: nowIso })
      .eq("booking_id", input.bookingId)
      .eq("status", "pending");

    // Notify Devotee & Assigned Priest
    const notifRows: any[] = [];
    if (existing.user_id) {
      notifRows.push({
        user_id: existing.user_id,
        title: `Puja Rescheduled: ${pujaName}`,
        message: `Your ${pujaName} has been rescheduled to ${input.newDate} at ${formatSlotTime12h(cleanTime)}.${
          input.reason?.trim() ? ` Note: ${input.reason.trim()}` : ""
        }`,
        type: "booking_rescheduled",
        is_read: false,
      });
    }
    if (existing.assigned_priest_id && existing.assigned_priest_id !== existing.user_id) {
      notifRows.push({
        user_id: existing.assigned_priest_id,
        title: `Assigned Puja Rescheduled: ${pujaName}`,
        message: `${existing.devotee_name}'s ${pujaName} was rescheduled by temple admin to ${input.newDate} at ${formatSlotTime12h(cleanTime)}.`,
        type: "priest_assignment",
        is_read: false,
      });
    }
    if (notifRows.length > 0) {
      await supabase.from("notifications").insert(notifRows);
    }

    await supabase.from("audit_log").insert({
      action: "admin_reschedule_booking",
      module_name: "bookings",
      details: {
        booking_id: input.bookingId,
        puja_name: pujaName,
        old_date: oldDate,
        old_time: oldTime,
        new_date: input.newDate,
        new_time: cleanTime,
        reason: input.reason?.trim() || null,
      },
    });
  } catch (err) {
    console.warn("Secondary reschedule sync warning:", err);
  }

  return {
    oldDate,
    oldTime,
    devoteeUserId: existing.user_id || null,
    priestId: existing.assigned_priest_id || null,
    pujaName,
  };
}
