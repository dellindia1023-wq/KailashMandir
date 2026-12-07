import { createClient } from "@supabase/supabase-js";

declare const process: { env: Record<string, string | undefined> };

const DEFAULT_SLOTS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "16:00", "17:00", "18:00", "19:00",
];

function normalizeSlot(value: string): string {
  const m = String(value || "").trim().match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : String(value || "").trim();
}

function format12h(slot24: string): string {
  const norm = normalizeSlot(slot24);
  const [hStr, mStr] = norm.split(":");
  const h = parseInt(hStr || "0", 10);
  const m = parseInt(mStr || "0", 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return slot24;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const pujaId = String(req.query?.pujaId || "").trim();
    const date = String(req.query?.date || "").trim();
    if (!pujaId || !date) {
      return res.status(400).json({ error: "pujaId and date are required" });
    }

    const supabaseUrl =
      process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

    if (!supabaseUrl || !serviceKey) {
      return res.status(503).json({ error: "Server slot availability key unavailable" });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    const [cfgRes, resRes, campRes, bookingsRes] = await Promise.all([
      supabaseAdmin.from("puja_slot_configs").select("*").eq("is_active", true),
      supabaseAdmin.from("puja_slot_reservations").select("*").eq("booking_date", date),
      supabaseAdmin.from("campaigns").select("*").in("type", ["puja_slot_config", "puja_slot_lock"]).eq("is_active", true),
      supabaseAdmin
        .from("puja_bookings")
        .select("puja_id, booking_date, booking_time, payment_status, booking_status, payment_id")
        .eq("booking_date", date)
        .eq("payment_status", "paid"),
    ]);

    const cfgRows = !cfgRes.error && Array.isArray(cfgRes.data) && cfgRes.data.length > 0
      ? cfgRes.data
      : ((campRes.data || [])
          .filter((r: any) => r.type === "puja_slot_config")
          .map((r: any) => r.content || {}));

    const activeCfg =
      cfgRows.find((c: any) => c.puja_id === pujaId) ||
      cfgRows.find((c: any) => !c.puja_id) ||
      null;

    const slotList: string[] =
      Array.isArray(activeCfg?.available_slots) && activeCfg.available_slots.length > 0
        ? ([...new Set(activeCfg.available_slots.map((s: any) => normalizeSlot(String(s))))].sort() as string[])
        : DEFAULT_SLOTS;

    const maxCap = Math.max(1, Number(activeCfg?.max_bookings_per_slot ?? 1));
    const blockedWeekdays: number[] = Array.isArray(activeCfg?.blocked_weekdays)
      ? activeCfg.blocked_weekdays.map(Number)
      : [];

    const parsedDate = new Date(`${date}T00:00:00`);
    const dow = Number.isNaN(parsedDate.getTime()) ? -1 : parsedDate.getDay();
    const isWeekdayBlocked = dow >= 0 && blockedWeekdays.includes(dow);

    const tableRes = !resRes.error && Array.isArray(resRes.data) ? resRes.data : [];
    const tableIds = new Set(tableRes.map((r: any) => r.id));
    const campResList = (campRes.data || [])
      .filter((r: any) => r.type === "puja_slot_lock" && r.content?.booking_date === date)
      .map((r: any) => r.content || {})
      .filter((c: any) => !c.source_reservation_id || !tableIds.has(c.source_reservation_id));
    const reservations = [...tableRes, ...campResList];

    const matchingRes = reservations.filter(
      (r: any) => r.reservation_type === "offline_booking" || !r.puja_id || r.puja_id === pujaId
    );
    const fullDayBlock = matchingRes.find(
      (r: any) => r.reservation_type === "blocked" && (!r.slot_time || String(r.slot_time).trim() === "")
    );
    const isDayBlocked = isWeekdayBlocked || Boolean(fullDayBlock);
    const dayReason = fullDayBlock?.notes || (isWeekdayBlocked ? "Closed on this weekday" : null);

    const activePaidBookings = (bookingsRes.data || []).filter(
      (b: any) =>
        String(b.booking_status || "confirmed").toLowerCase() !== "cancelled" &&
        !String(b.payment_id || "").startsWith("OFFLINE-")
    );

    const slots = slotList.map((slotTime) => {
      const onlineCount = activePaidBookings.filter(
        (b: any) => normalizeSlot(b.booking_time) === slotTime
      ).length;
      const offlineCount = matchingRes
        .filter(
          (r: any) =>
            r.reservation_type === "offline_booking" &&
            r.slot_time &&
            normalizeSlot(r.slot_time) === slotTime
        )
        .reduce((sum: number, r: any) => sum + Math.max(1, Number(r.slots_taken || 1)), 0);
      const slotBlock = matchingRes.find(
        (r: any) =>
          r.reservation_type === "blocked" &&
          r.slot_time &&
          normalizeSlot(r.slot_time) === slotTime
      );
      const used = onlineCount + offlineCount;

      if (isDayBlocked || slotBlock) {
        return {
          slotTime,
          label: format12h(slotTime),
          status: "blocked",
          bookedCount: used,
          maxCapacity: maxCap,
          availableSeats: 0,
          isDayBlocked,
          reason: slotBlock?.notes || dayReason || "Blocked by temple administration",
        };
      }
      if (used >= maxCap) {
        const offlineOnly = offlineCount > 0 && onlineCount === 0;
        return {
          slotTime,
          label: format12h(slotTime),
          status: offlineOnly ? "offline_booked" : "booked",
          bookedCount: used,
          maxCapacity: maxCap,
          availableSeats: 0,
          isDayBlocked: false,
          reason: offlineOnly ? "Reserved via offline booking" : "Slot already booked",
        };
      }
      return {
        slotTime,
        label: format12h(slotTime),
        status: "available",
        bookedCount: used,
        maxCapacity: maxCap,
        availableSeats: Math.max(0, maxCap - used),
        isDayBlocked: false,
        reason: null,
      };
    });

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ slots });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Failed to load slot availability" });
  }
}
