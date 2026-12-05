import { describe, expect, it } from "vitest";
import { computeSlotAvailability, formatSlotTime12h } from "@/lib/pujaSlots";

describe("puja slot availability engine", () => {
  it("marks online paid bookings, duration overlaps, offline bookings, and blocked slots accurately", () => {
    const slots = computeSlotAvailability({
      pujaId: "laghu-rudra-1",
      bookingDate: "2026-12-10",
      pujaDurationMinutes: 180, // 3 hours
      config: {
        available_slots: ["06:00", "08:00", "09:00", "10:00", "16:00", "18:00"],
        max_bookings_per_slot: 1,
        blocked_weekdays: [],
      },
      paidBookings: [
        {
          puja_id: "laghu-rudra-1",
          booking_date: "2026-12-10",
          booking_time: "08:00:00",
          payment_status: "paid",
          booking_status: "confirmed",
        },
      ],
      reservations: [
        {
          puja_id: "laghu-rudra-1",
          booking_date: "2026-12-10",
          slot_time: "16:00",
          reservation_type: "offline_booking",
          slots_taken: 1,
          notes: "Offline desk",
        },
        {
          puja_id: null,
          booking_date: "2026-12-10",
          slot_time: "18:00",
          reservation_type: "blocked",
          slots_taken: 1,
          notes: "Evening Maha Aarti",
        },
      ],
    });

    const byTime = Object.fromEntries(slots.map((s) => [s.slotTime, s]));
    // 06:00 + 180m = 09:00, which strictly overlaps 08:00..11:00
    expect(byTime["06:00"].status).toBe("booked");
    expect(byTime["08:00"].status).toBe("booked");
    expect(byTime["09:00"].status).toBe("booked");
    expect(byTime["10:00"].status).toBe("booked");
    expect(byTime["16:00"].status).toBe("offline_booked");
    expect(byTime["18:00"].status).toBe("blocked");
    expect(byTime["18:00"].reason).toBe("Evening Maha Aarti");
  });

  it("handles multi-seat capacity and full-day closures", () => {
    const partial = computeSlotAvailability({
      pujaId: "rudrabhishek-1",
      bookingDate: "2026-12-12",
      pujaDurationMinutes: 60,
      config: {
        available_slots: ["07:00", "08:00"],
        max_bookings_per_slot: 3,
      },
      paidBookings: [
        { puja_id: "rudrabhishek-1", booking_date: "2026-12-12", booking_time: "07:00", payment_status: "paid" },
      ],
      reservations: [
        { puja_id: "rudrabhishek-1", booking_date: "2026-12-12", slot_time: "07:00", reservation_type: "offline_booking", slots_taken: 1 },
      ],
    });

    expect(partial[0].status).toBe("available");
    expect(partial[0].bookedCount).toBe(2);
    expect(partial[0].availableSeats).toBe(1);
    expect(partial[1].availableSeats).toBe(3);

    const closedDay = computeSlotAvailability({
      pujaId: "rudrabhishek-1",
      bookingDate: "2026-12-12",
      config: { available_slots: ["07:00", "08:00"], max_bookings_per_slot: 3 },
      reservations: [
        { puja_id: null, booking_date: "2026-12-12", slot_time: null, reservation_type: "blocked", slots_taken: 1, notes: "Grahan Closure" },
      ],
    });
    expect(closedDay.every((s) => s.status === "blocked" && s.isDayBlocked)).toBe(true);
    expect(formatSlotTime12h("16:30")).toBe("4:30 PM");
  });
});
