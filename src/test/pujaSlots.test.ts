import { describe, expect, it } from "vitest";
import { computeSlotAvailability, formatSlotTime12h } from "@/lib/pujaSlots";

describe("puja slot availability engine", () => {
  it("locks ONLY the exact booked slot (not 5-6 neighboring slots) and excludes OFFLINE-* duplicates", () => {
    const slots = computeSlotAvailability({
      pujaId: "laghu-rudra-1",
      bookingDate: "2026-12-10",
      pujaDurationMinutes: 180,
      config: {
        available_slots: ["06:00", "08:00", "08:30", "09:00", "10:00", "16:00", "18:00"],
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
          payment_id: "pay_live_123",
        },
        {
          // Offline mirror row in puja_bookings must NOT double-count against capacity
          puja_id: "laghu-rudra-1",
          booking_date: "2026-12-10",
          booking_time: "16:00:00",
          payment_status: "paid",
          booking_status: "confirmed",
          payment_id: "OFFLINE-999",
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
    expect(byTime["06:00"].status).toBe("available");
    expect(byTime["08:00"].status).toBe("booked");
    expect(byTime["08:30"].status).toBe("available");
    expect(byTime["09:00"].status).toBe("available");
    expect(byTime["10:00"].status).toBe("available");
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

  it("locks booked slots across ALL pujas (offline OR online) so no user can book an already-occupied slot on another puja", () => {
    const slots = computeSlotAvailability({
      pujaId: "kaalsarp-yog-pujan", // Different puja selected by online devotee
      bookingDate: "2026-12-08",
      config: {
        available_slots: ["04:00", "04:30", "05:00", "06:00"],
        max_bookings_per_slot: 1,
      },
      paidBookings: [
        {
          // Online booking recorded for Baglamukhi at 06:00
          puja_id: "baglamukhi-anushthan",
          booking_date: "2026-12-08",
          booking_time: "06:00:00",
          payment_status: "paid",
          booking_status: "confirmed",
          payment_id: "pay_xyz",
        },
      ],
      reservations: [
        {
          // Offline booking recorded under Baglamukhi at 04:00
          puja_id: "baglamukhi-anushthan",
          booking_date: "2026-12-08",
          slot_time: "04:00",
          reservation_type: "offline_booking",
          slots_taken: 1,
          notes: "Offline desk",
        },
      ],
    });

    const byTime = Object.fromEntries(slots.map((s) => [s.slotTime, s]));
    expect(byTime["04:00"].status).toBe("offline_booked");
    expect(byTime["04:00"].availableSeats).toBe(0);
    expect(byTime["04:30"].status).toBe("available");
    expect(byTime["06:00"].status).toBe("booked");
    expect(byTime["06:00"].availableSeats).toBe(0);
  });
});
