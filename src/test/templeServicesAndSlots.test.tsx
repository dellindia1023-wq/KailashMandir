import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { computeSlotAvailability } from "@/lib/pujaSlots";
import { AdminSlotManagement } from "@/components/admin/AdminSlotManagement";
import { submitServiceRequest } from "@/lib/templeServices";

const { saveSlotConfigMock, fromMock, rpcMock } = vi.hoisted(() => ({
  saveSlotConfigMock: vi.fn(async () => {}),
  fromMock: vi.fn(),
  rpcMock: vi.fn(async () => ({ data: null, error: { code: "PGRST202" } })),
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: { id: "admin-1", email: "admin@kailashmahadev.in" } }),
}));

vi.mock("@/lib/pujaSlots", async () => {
  const actual = await vi.importActual<typeof import("@/lib/pujaSlots")>("@/lib/pujaSlots");
  return {
    ...actual,
    fetchAllSlotConfigs: vi.fn(async () => ({ configs: [], source: "campaigns" as const })),
    fetchSlotReservations: vi.fn(async () => []),
    fetchPujaSlotAvailability: vi.fn(async () => []),
    saveSlotConfig: saveSlotConfigMock,
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: fromMock,
    rpc: rpcMock,
  },
}));

describe("Dynamic Slots (Custom Slot Add + Offline Overlap) & Database-Wired Services", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("blocks overlapping slots for multi-hour offline bookings cleanly", () => {
    const slots = computeSlotAvailability({
      pujaId: "laghu-rudra",
      bookingDate: "2026-12-10",
      pujaDurationMinutes: 180,
      config: { available_slots: ["08:00", "09:00", "11:00"], max_bookings_per_slot: 1 },
      reservations: [
        {
          puja_id: "laghu-rudra",
          booking_date: "2026-12-10",
          slot_time: "08:00",
          reservation_type: "offline_booking",
          slots_taken: 1,
          notes: "Offline desk",
        },
      ],
    });

    const byTime = Object.fromEntries(slots.map((s) => [s.slotTime, s]));
    expect(byTime["08:00"].status).toBe("offline_booked");
    expect(byTime["09:00"].status).toBe("offline_booked");
    expect(byTime["11:00"].status).toBe("available");
  });

  it("renders newly added custom slots in AdminSlotManagement and saves them to DB", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({
        data: [{ id: "p-1", name: "Rudrabhishek", price: 2100, duration_minutes: 90 }],
        error: null,
      })),
    };
    // pujas query finishes on .order("name"), onlineBookings finishes on .limit(100)
    chain.order = vi.fn().mockImplementation((col: string) => {
      if (col === "name") {
        return Promise.resolve({
          data: [{ id: "p-1", name: "Rudrabhishek", price: 2100, duration_minutes: 90 }],
          error: null,
        });
      }
      return chain;
    });
    fromMock.mockReturnValue(chain);

    const { container } = render(<AdminSlotManagement />);

    const configTab = await screen.findByRole("tab", { name: /Slot Timings/i });
    fireEvent.mouseDown(configTab);
    fireEvent.click(configTab);

    const timeInput = await waitFor(() => {
      const el = container.querySelector('input[type="time"]') as HTMLInputElement | null;
      if (!el) throw new Error("time input not yet mounted");
      return el;
    });

    fireEvent.change(timeInput, { target: { value: "13:30" } });
    fireEvent.click(screen.getByRole("button", { name: /Add Custom Slot/i }));

    // Custom slot must immediately appear in the grid with star marker
    expect(await screen.findByRole("button", { name: /1:30 PM ★/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Save Slot Configuration/i }));
    await waitFor(() => {
      expect(saveSlotConfigMock).toHaveBeenCalledTimes(1);
      const savedConfig = saveSlotConfigMock.mock.calls[0][0];
      expect(savedConfig.available_slots).toContain("13:30");
    });
  });

  it("submits Volunteer Registration service request directly to temple_service_requests", async () => {
    const singleMock = vi.fn(async () => ({ data: { id: "req-vol-1" }, error: null }));
    const selectMock = vi.fn(() => ({ single: singleMock }));
    const insertMock = vi.fn(() => ({ select: selectMock }));
    fromMock.mockReturnValue({ insert: insertMock });

    const res = await submitServiceRequest({
      service_type: "volunteer",
      user_id: "user-1",
      offering_title: "Darshan & Queue Seva",
      full_name: "Rohan Sharma",
      phone: "9876543210",
      email: "rohan@example.com",
      preferred_date: "2026-12-12",
      details: { availability: "Weekends & Mondays" },
    });

    expect(fromMock).toHaveBeenCalledWith("temple_service_requests");
    expect(res).toEqual({ id: "req-vol-1", source: "temple_service_requests" });
  });
});
