import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { UserSidebar } from "@/components/layouts/UserSidebar";
import UserDashboardHome from "@/pages/user/UserDashboardHome";
import UserFavorites from "@/pages/user/UserFavorites";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import DonationQRCode from "@/components/DonationQRCode";
import PriestDashboard from "@/pages/priest/PriestDashboard";
import {
  __resetProfilesSchemaModeForTests,
  extractAuthProfileDefaults,
  extractProfileRowDetails,
  mergeProfileWithAuthDefaults,
  upsertDevoteeProfile,
} from "@/lib/devoteeProfile";

const { fromMock, updateUserMock, rpcMock, removeChannelMock, fetchUserVolunteerApplicationsMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  updateUserMock: vi.fn(async () => ({ data: {}, error: null })),
  rpcMock: vi.fn(async () => ({ data: null, error: null })),
  removeChannelMock: vi.fn(async () => "ok"),
  fetchUserVolunteerApplicationsMock: vi.fn(),
}));

vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => false,
}));

const mockUser = {
  id: "devotee-1",
  email: "priya.sharma@gmail.com",
  user_metadata: {},
};

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: fromMock,
    auth: {
      updateUser: updateUserMock,
    },
    rpc: rpcMock,
    channel: () => {
      const ch = {
        on: () => ch,
        subscribe: () => ch,
      };
      return ch;
    },
    removeChannel: removeChannelMock,
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
        remove: async () => ({ error: null }),
        getPublicUrl: () => ({ data: { publicUrl: "https://example.supabase.co/storage/v1/object/public/avatars/a.jpg" } }),
      }),
    },
  },
}));

vi.mock("@/lib/templeServices", async () => {
  const actual = await vi.importActual<typeof import("@/lib/templeServices")>("@/lib/templeServices");
  return {
    ...actual,
    fetchUserVolunteerApplications: fetchUserVolunteerApplicationsMock,
  };
});

describe("Devotee Panel UI Redesign, Embedded Navigation & Profile Saving", () => {
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === "undefined") {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    __resetProfilesSchemaModeForTests();
  });

  it("renders updated UserSidebar navigation inside /dashboard with zero Kundli links", () => {
    render(
      <MemoryRouter>
        <SidebarProvider>
          <UserSidebar />
        </SidebarProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: /^Dashboard$/i }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByRole("link", { name: /^Online Puja & Abhishek$/i }).getAttribute("href")).toBe(
      "/dashboard/online-puja"
    );
    expect(screen.getByRole("link", { name: /^Book a Puja$/i }).getAttribute("href")).toBe("/dashboard/pujas");
    expect(screen.getByRole("link", { name: /^Temple Tours$/i }).getAttribute("href")).toBe("/dashboard/services/temple-tours");
    expect(screen.getByRole("link", { name: /^Prasad Delivery$/i }).getAttribute("href")).toBe("/dashboard/services/prasad-delivery");
    expect(screen.getByRole("link", { name: /^Volunteer Seva$/i }).getAttribute("href")).toBe("/dashboard/services/volunteer-registration");
    expect(screen.getByRole("link", { name: /^Offer Donation$/i }).getAttribute("href")).toBe("/dashboard/donate");
    expect(
      screen.getByRole("img", { name: /Kailash Mahadev Mandir Agra Official Logo/i }).getAttribute("src")
    ).toBe("/icons/icon-192x192.png?v=4");

    expect(screen.queryByText(/Kundli/i)).toBeNull();
    expect(document.querySelector('a[href="/dashboard/kundlis"]')).toBeNull();
  });

  it("renders sacred hero, live ceremony, bookings, seva card & notices without Kundli UI", async () => {
    fetchUserVolunteerApplicationsMock.mockResolvedValue([
      {
        id: "vol-1",
        service_type: "volunteer",
        full_name: "Raghav Sharma",
        phone: "9999999999",
        status: "approved",
        details: {},
        card_enabled: true,
        card_number: "KMT-SEVA-2026-0042",
        assigned_seva_role: "Prasad Seva Coordinator",
      },
    ]);

    fromMock.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "prof-1",
                  full_name: "Raghav Sharma",
                  phone: "+91 9876543210",
                  avatar_url: null,
                  official_socials_followed: { facebook: true, instagram: true, youtube: true, x: true },
                },
              }),
            }),
          }),
        };
      }
      if (table === "puja_bookings") {
        return {
          select: (_cols: string, opts?: { count?: string; head?: boolean }) => ({
            eq: () => {
              if (opts?.head) {
                return Promise.resolve({ count: 2 });
              }
              return {
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "bk-1",
                        booking_date: "2026-12-20",
                        booking_time: "07:30",
                        amount: 1100,
                        payment_status: "paid",
                        pujas: { id: "pj-1", name: "Mahamrityunjaya Anushthan", category: "Rudra" },
                      },
                    ],
                  }),
                }),
              };
            },
          }),
        };
      }
      if (table === "favorite_pujas") {
        return {
          select: () => ({
            eq: async () => ({ count: 3 }),
          }),
        };
      }
      if (table === "donations") {
        return {
          select: () => ({
            eq: async () => ({
              data: [
                { amount: 501, status: "completed" },
                { amount: 1100, status: "completed" },
                { amount: 2500, status: "pending" },
                { amount: 5000, status: "failed" },
              ],
            }),
          }),
        };
      }
      if (table === "aarti_schedule") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: "aa-1",
                    name: "Sandhya Aarti",
                    start_time: "19:00",
                    end_time: "19:30",
                    description: "Evening Ganga-Yamuna Aarti",
                    is_special: false,
                    order: 1,
                    is_active: true,
                  },
                ],
              }),
            }),
          }),
        };
      }
      if (table === "notices") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: "nt-1",
                      title: "Pradosh Vrat Mahapuja Registration Open",
                      description: "Join evening Rudrabhishek at 6:00 PM.",
                      priority: "important",
                      publish_date: "2026-12-08",
                      expiry_date: null,
                    },
                  ],
                }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({ eq: async () => ({ data: [] }) }),
      };
    });

    render(
      <MemoryRouter>
        <UserDashboardHome />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Namaste, Raghav Sharma/i)).toBeTruthy();
    });

    expect(screen.getByText("Sandhya Aarti")).toBeTruthy();
    expect(screen.getByText("Mahamrityunjaya Anushthan")).toBeTruthy();
    expect(screen.getByText("KMT-SEVA-2026-0042")).toBeTruthy();
    expect(screen.getByText("Pradosh Vrat Mahapuja Registration Open")).toBeTruthy();
    expect(screen.getByText("₹1,601")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Online Puja Karein/i }).getAttribute("href")).toBe(
      "/dashboard/online-puja"
    );

    expect(fromMock).not.toHaveBeenCalledWith("saved_kundlis");
    expect(screen.queryByText(/Kundli/i)).toBeNull();
    expect(document.querySelector('a[href="/kundli"]')).toBeNull();
  });

  it("links Favorite Pujas Book Now directly inside /dashboard/pujas/:slug", async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === "favorite_pujas") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: "fav-1",
                    puja_id: "pj-1",
                    created_at: "2026-12-01T10:00:00Z",
                    pujas: {
                      id: "pj-1",
                      name: "Laghu Rudra Abhishek",
                      description: "Sacred Rudra chanting",
                      price: 5100,
                      duration_minutes: 120,
                      category: "Abhishek",
                      puja_seo: { slug: "laghu-rudra-abhishek" },
                    },
                  },
                ],
              }),
            }),
          }),
        };
      }
      return { select: () => ({ eq: async () => ({ data: [] }) }) };
    });

    render(
      <MemoryRouter>
        <UserFavorites />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Laghu Rudra Abhishek")).toBeTruthy();
    });

    const bookLink = screen.getByRole("link", { name: /Book Now/i });
    expect(bookLink.getAttribute("href")).toBe("/dashboard/pujas/laghu-rudra-abhishek");
  });

  it("prefills devotee details from email/OAuth and saves EditProfileDialog reliably even with schema fallback", async () => {
    const defaults = extractAuthProfileDefaults(mockUser as any);
    expect(defaults.full_name).toBe("Priya Sharma");

    const mergedRawEmail = mergeProfileWithAuthDefaults(
      { full_name: "priya.sharma@gmail.com", phone: null, avatar_url: null },
      mockUser as any
    );
    expect(mergedRawEmail.full_name).toBe("Priya Sharma");

    const upsertCalls: Array<Record<string, unknown>> = [];
    fromMock.mockImplementation(() => ({
      upsert: (payload: Record<string, unknown>) => {
        upsertCalls.push(payload);
        return {
          select: () => ({
            maybeSingle: async () => {
              if ("gotra" in payload) {
                return {
                  data: null,
                  error: { code: "42703", message: 'column "gotra" does not exist' },
                };
              }
              return { data: { id: "prof-1", ...payload }, error: null };
            },
          }),
        };
      },
    }));

    const onProfileUpdate = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <EditProfileDialog
        open={true}
        onOpenChange={onOpenChange}
        profile={null}
        userId="devotee-1"
        onProfileUpdate={onProfileUpdate}
      />
    );

    const nameInput = screen.getByPlaceholderText(/Enter your full name/i) as HTMLInputElement;
    expect(nameInput.value).toBe("Priya Sharma");

    fireEvent.change(screen.getByPlaceholderText(/\+91 9876543210/i), {
      target: { value: "+91 9897012345" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Bharadwaj" }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Agra/i), {
      target: { value: "Agra" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));

    await waitFor(() => {
      expect(onProfileUpdate).toHaveBeenCalled();
    });

    expect(updateUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          full_name: "Priya Sharma",
          phone: "+91 9897012345",
          gotra: "Bharadwaj",
          city: "Agra",
        }),
      })
    );
    expect(upsertCalls.length).toBe(2);
    expect(upsertCalls[1]).toEqual(
      expect.objectContaining({
        user_id: "devotee-1",
        full_name: "Priya Sharma",
        phone: "+91 9897012345",
        official_socials_followed: expect.objectContaining({
          _details: expect.objectContaining({
            gotra: "Bharadwaj",
            city: "Agra",
          }),
        }),
      })
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);

    // Verify extractProfileRowDetails hydrates pre-migration _details cleanly for Super Admin & reloads
    const hydrated = extractProfileRowDetails(upsertCalls[1]);
    expect(hydrated.gotra).toBe("Bharadwaj");
    expect(hydrated.city).toBe("Agra");
  });

  it("renders upgraded PriestDashboard with Acharya hero, profile completion, push alerts & assigned pujas", async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === "puja_bookings") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: async () => ({
                  data: [
                    {
                      id: "bk-99",
                      devotee_name: "Akash Singh",
                      devotee_gotra: "Bharadwaj",
                      booking_date: "2026-12-10",
                      booking_time: "08:00",
                      amount: 5100,
                      booking_status: "pending",
                      special_instructions: "Family Sankalp",
                      pujas: { name: "Laghu Rudra", category: "Rudra" },
                    },
                  ],
                }),
              }),
            }),
          }),
        };
      }
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "pr-1",
                  user_id: "devotee-1",
                  full_name: "Acharya Devendra Shastri",
                  phone: "+91 9876543210",
                  official_socials_followed: {
                    facebook: true,
                    _details: {
                      specialization: "Rudrabhishek & Laghu Rudra",
                      is_available: true,
                    },
                  },
                },
              }),
            }),
          }),
        };
      }
      if (table === "aarti_schedule") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: "a-1",
                    name: "Mangla Aarti",
                    start_time: "05:30",
                    end_time: "06:15",
                    description: "Morning Aarti",
                    is_special: false,
                    order: 1,
                    is_active: true,
                  },
                ],
              }),
            }),
          }),
        };
      }
      if (table === "notifications") {
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({ count: 2 }),
            }),
          }),
        };
      }
      return { select: () => ({ eq: async () => ({ data: [] }) }) };
    });

    render(
      <MemoryRouter>
        <PriestDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Namaste, Acharya Devendra Shastri/i)).toBeTruthy();
    });

    expect(screen.getByText("Rudrabhishek & Laghu Rudra")).toBeTruthy();
    expect(screen.getByText(/Complete Your Priest Profile/i)).toBeTruthy();
    expect(screen.getAllByText("Laghu Rudra").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Akash Singh").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Gotra: Bharadwaj/i).length).toBeGreaterThan(0);
    expect(screen.getByText("Mangla Aarti")).toBeTruthy();
  });

  it("falls back cleanly to base profiles columns when official_socials_followed is absent and updates QR code UPI ID to kailashmahadeva@nyes", async () => {
    const baseUpserts: Array<Record<string, unknown>> = [];
    fromMock.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { id: "p-1", user_id: "devotee-1" }, error: null }),
        }),
      }),
      upsert: (payload: Record<string, unknown>) => {
        baseUpserts.push(payload);
        return {
          select: () => ({
            maybeSingle: async () => {
              if ("gotra" in payload || "official_socials_followed" in payload) {
                return {
                  data: null,
                  error: {
                    code: "PGRST204",
                    message: "Could not find the 'official_socials_followed' column of 'profiles' in the schema cache",
                  },
                };
              }
              return { data: { id: "p-1", ...payload }, error: null };
            },
          }),
        };
      },
    }));

    const result = await upsertDevoteeProfile("devotee-1", {
      full_name: "Akash Singh",
      phone: "8006966820",
      gotra: "Bahaniya",
      city: "New Delhi",
      state: "Delhi NCR",
      pincode: "110009",
    });

    expect(result.full_name).toBe("Akash Singh");
    expect(result.gotra).toBe("Bahaniya");
    expect(baseUpserts[baseUpserts.length - 1]).not.toHaveProperty("official_socials_followed");
    expect(updateUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          gotra: "Bahaniya",
          city: "New Delhi",
          pincode: "110009",
        }),
      })
    );

    render(<DonationQRCode />);
    expect(screen.getByText(/UPI: kailashmahadeva@nyes/i)).toBeTruthy();
  });
});
